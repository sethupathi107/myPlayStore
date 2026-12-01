import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import multer from "multer";
import { redis } from "./redis.js";
import { logger } from "./logger.js";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const UPLOAD_DIR = path.join(ROOT, "uploads");
export const IMAGE_UPLOAD_DIR = path.join(UPLOAD_DIR, "images");

// Runs an async handler; unexpected errors become a logged 500 unless `onError(error, res)` returns true.
export const handle = (fn, onError) => async (req, res) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (onError?.(error, res)) return;
        logger.error(error.stack || error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Sends the 403 and returns true unless the caller owns `resource` or is an admin.
export function forbid(req, res, resource, action, label = "app", verb = "modify") {
    if (resource.userId === req.user.id || req.user.role === "admin") return false;
    logger.warn(`User ${req.user.id} attempted to ${action} ${label} ${resource.id} owned by ${resource.userId}`);
    res.status(403).json({ message: `You do not have permission to ${verb} this ${label}` });
    return true;
}

export function auth(req, res, next) {
    const header = req.headers.authorization;
    if (!header) return res.status(401).json({ message: "Access token required" });
    const [type, token] = header.split(" ");
    if (type !== "Bearer" || !token) return res.status(401).json({ message: "Invalid Authorization header" });
    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
    next();
}

export const requireAdmin = (req, res, next) => (req.user?.role === "admin" ? next() : res.status(403).json({ message: "Admin access required" }));

// Browsers drop GET bodies, so routes that read req.body also accept the same fields as query params.
export function queryToBody(req, res, next) {
    req.body = { ...req.query, ...req.body };
    next();
}

const IMAGE_TYPES = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" };
const uploader = (destination, extension, fileFilter) => multer({
    storage: multer.diskStorage({ destination, filename: (req, file, cb) => cb(null, crypto.randomUUID() + extension(file)) }),
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 },
});
// Legacy APK uploads: .apk only, so the server never hosts other file types under an app's "Download" button.
export const upload = uploader(UPLOAD_DIR, () => ".apk", (req, file, cb) =>
    path.extname(file.originalname).toLowerCase() === ".apk" ? cb(null, true) : cb(Object.assign(new Error("Only .apk files can be uploaded"), { status: 400 })));
export const uploadImage = uploader(IMAGE_UPLOAD_DIR, (file) => IMAGE_TYPES[file.mimetype] || "", (req, file, cb) =>
    IMAGE_TYPES[file.mimetype] ? cb(null, true) : cb(new Error("Unsupported file type. Allowed: png, jpeg, webp")));

// req.ip honours app.set("trust proxy") in server.js, so a client can't pick its own IP by sending X-Forwarded-For.
export const getClientIp = (req) => req.ip || "unknown";

// INCR + first-hit EXPIRE in one atomic round trip, so a crash can't leave a counter without a TTL.
const INCR_AND_EXPIRE = `local current = redis.call("INCR", KEYS[1])
if current == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return current`;

// Fixed-window limiter keyed by IP unless `keyGenerator` says otherwise; fails open when Redis errors.
export const rateLimiter = ({ windowMs, maxRequests, keyPrefix, message, keyGenerator = getClientIp }) => async (req, res, next) => {
    try {
        const key = `${keyPrefix}${keyGenerator(req)}`;
        const count = await redis.eval(INCR_AND_EXPIRE, 1, key, String(Math.ceil(windowMs / 1000)));
        res.setHeader("X-RateLimit-Limit", maxRequests);
        res.setHeader("X-RateLimit-Remaining", Math.max(0, maxRequests - count));
        res.setHeader("X-RateLimit-Reset", new Date(Date.now() + windowMs).toISOString());
        if (count > maxRequests) {
            logger.warn(`Rate limit exceeded for ${key} (${count} requests)`);
            return res.status(429).json({ message, retryAfter: Math.ceil(windowMs / 1000) });
        }
        next();
    } catch (err) {
        logger.error(`Rate limiter error: ${err.message}`);
        next();
    }
};

// Manually banned IPs: a "blocked-ip:<ip>" key in Redis (set by hand, optional TTL).
export async function blockedIp(req, res, next) {
    try {
        const ip = getClientIp(req);
        const blocked = await redis.exists(`blocked-ip:${ip}`).catch((err) => logger.error(`Error checking blocked IP: ${err.message}`));
        if (blocked) {
            logger.warn(`Blocked IP attempted access: ${ip}`);
            return res.status(403).json({ message: "Your IP address has been blocked" });
        }
        next();
    } catch (err) {
        logger.error(`Blocked IP middleware error: ${err.message}`);
        next();
    }
}

const DAY_MS = 24 * 60 * 60 * 1000;
// range=7d (default) | 30d, or a custom from/to (both required). kind: "history" keeps `to` as given and labels
// it "custom"; "logs"/"export" extend `to` to end of day and label it from_to; "logs" also starts at midnight;
// "export" goes back a full N days and skips the from<=to check. Sends the 400 and returns undefined on bad input.
export function dateRange({ range, from, to }, kind, res) {
    const fail = (message) => void res.status(400).json({ message });
    const days = range === "30d" ? 30 : 7;
    if (from || to) {
        if (!from || !to) return fail("Both 'from' and 'to' are required for a custom range");
        const fromDate = new Date(from), toDate = new Date(to);
        if (isNaN(fromDate) || isNaN(toDate)) return fail("'from'/'to' must be valid dates (e.g. 2026-09-01)");
        if (kind !== "history") toDate.setHours(23, 59, 59, 999);
        if (kind !== "export" && fromDate > toDate) return fail("'from' must be on or before 'to'");
        return { from: fromDate, to: toDate, label: kind === "history" ? "custom" : `${from}_${to}` };
    }
    const toDate = new Date();
    const fromDate = new Date(toDate.getTime() - (kind === "export" ? days : days - 1) * DAY_MS);
    if (kind === "logs") fromDate.setHours(0, 0, 0, 0);
    return { from: fromDate, to: toDate, label: `${days}d` };
}
