import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import multer from "multer";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import authRoutes from "./src/controller/auth.js";
import images from "./src/controller/image.js";
import apps from "./src/controller/app.js";
import categories from "./src/controller/category.js";
import reviews from "./src/controller/review.js";
import admin from "./src/controller/admin.js";
import exportRoutes from "./src/controller/export.js";
import { apiMetrics, metricsSnapshot } from "./src/middlewares/apiMetrics.js";
import { auth, requireAdmin, blockedIp, rateLimiter, getClientIp } from "./src/utils/http.js";
import { mailQueue } from "./src/utils/redis.js";
import { Logs } from "./src/sequelize/config/database.js";
import { logger, logToDb } from "./src/utils/logger.js";
import { ensureApplicationsIndex } from "./src/opensearch/opensearch.js";
import "./src/utils/workers.js";

await ensureApplicationsIndex();
logToDb(Logs);

const app = express();
// Behind Render's proxy the client is the last X-Forwarded-For hop; earlier hops are whatever the client sent.
// req.ip (used by every rate limit and IP block) then can't be faked. Set TRUST_PROXY_HOPS if more proxies sit in front.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));
app.disable("x-powered-by");

// Comma-separated frontend origins (CORS_ORIGIN); requests without an Origin (curl, apps, servers) pass.
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:4173").split(",").map((o) => o.trim()).filter(Boolean);
app.use(cors({
    origin: (origin, callback) => (!origin || allowedOrigins.includes(origin) ? callback(null, true) : callback(new Error(`CORS: origin "${origin}" is not allowed`))),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"], // the frontend reads download filenames from it
}));
app.use((req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" });
    next();
});
app.use(express.json());
app.use(apiMetrics); // every request below, incl. 401/429 rejections
app.use(blockedIp);
app.get("/healthz", (req, res) => res.status(200).json({ status: "ok" })); // unauthenticated: hosting health checks

const bullBoard = new ExpressAdapter();
bullBoard.setBasePath("/queues");
createBullBoard({ queues: [new BullMQAdapter(mailQueue)], serverAdapter: bullBoard });

app.use("/v1/sign", authRoutes);
// Job-queue dashboard: jobs carry emails and password-reset tokens, so it only exists when BULL_BOARD_PASSWORD is set,
// behind HTTP Basic auth (a browser page load can't send our Bearer token). Use a long random password.
if (process.env.BULL_BOARD_PASSWORD) {
    const expected = Buffer.from(`${process.env.BULL_BOARD_USER || "admin"}:${process.env.BULL_BOARD_PASSWORD}`);
    app.use("/queues", (req, res, next) => {
        const given = Buffer.from((req.headers.authorization || "").replace(/^Basic /, ""), "base64");
        if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) return next();
        res.set("WWW-Authenticate", 'Basic realm="queues"').status(401).end();
    }, bullBoard.getRouter());
}
// Public API monitor (no login), with its own per-IP bucket.
app.get("/v1/metrics", rateLimiter({
    windowMs: Number(process.env.RATE_LIMIT_METRICS_WINDOW_MS) || 60_000,
    maxRequests: Number(process.env.RATE_LIMIT_METRICS_MAX) || 90, // the page's fastest refresh (1 s) is 60 a minute
    keyPrefix: "rate-limit:metrics:",
    message: "Too many monitor requests. Please slow down.",
}), (req, res) => res.json(metricsSnapshot()));
app.use(auth);

// Signed-in traffic is throttled per user id (not per IP, which offices/carriers share). /v1/images has its own,
// larger bucket because a page loads dozens of icons at once.
const limiter = (name, fallback) => rateLimiter({
    windowMs: Number(process.env[`RATE_LIMIT_${name}_WINDOW_MS`]) || 1000,
    maxRequests: Number(process.env[`RATE_LIMIT_${name}_MAX`]) || fallback,
    keyPrefix: `rate-limit:${name.toLowerCase()}:`,
    keyGenerator: (req) => req.user?.id || getClientIp(req),
    message: "Too many requests. Please slow down.",
});
const userLimiter = limiter("USER", 5);
app.use((req, res, next) => (req.path.startsWith("/v1/images") ? next() : userLimiter(req, res, next)));
app.use("/v1/images", limiter("IMAGES", 60));

app.use("/v1/app", apps);
app.use("/v1/images", images);
app.use("/v1/category", categories);
app.use("/v1/reviews", reviews);
app.use("/v1/admin", requireAdmin, admin);
app.use("/v1/admin/export", requireAdmin, exportRoutes);

// Multer upload errors (too large, wrong field) as clean 4xx JSON instead of Express's bare 500.
app.use((err, req, res, next) => {
    if (!(err instanceof multer.MulterError)) return next(err);
    if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "File is too large. Maximum size is 5MB." });
    res.status(400).json({ message: err.message });
});

// Everything else (CORS rejections, malformed JSON, unexpected errors) as JSON, never with a stack trace.
app.use((err, req, res, next) => {
    const status = err.message?.startsWith("CORS:") ? 403 : err.status || err.statusCode || 500;
    if (status >= 500) logger.error(err.stack || err.message);
    res.status(status).json({ message: status < 500 ? err.message : "Internal server error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
    logger.info(`Rate limit: 5 requests/min per IP on sign-in/signup, 5 requests/sec per user token elsewhere`);
});
