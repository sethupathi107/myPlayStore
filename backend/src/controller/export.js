import { Router } from "express";
import fs from "fs";
import zlib from "node:zlib";
import { randomUUID } from "node:crypto";
import { Op } from "@sequelize/core";
import pg from "pg";
import { to as copyTo } from "pg-copy-streams";
import { ExportJob } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { redis, exportQueue } from "../utils/redis.js";
import { handle, dateRange } from "../utils/http.js";

// Export reads go to REPLICA_DATABASE_URL when set; no replica exists yet, so it falls back to the primary (loudly).
if (!process.env.REPLICA_DATABASE_URL) {
    logger.error("REPLICA_DATABASE_URL is not set - export reads are falling back to the primary database (DATABASE_URL) instead of a replica.");
}
export const pgReplicaPool = new pg.Pool({ connectionString: process.env.REPLICA_DATABASE_URL || process.env.DATABASE_URL });
pgReplicaPool.on("error", (err) => logger.error(`pg replica pool error: ${err.message}`));

// COPY can't bind parameters; the bounds are ISO strings of already-parsed Dates, never raw request text.
export const copyDownloads = (from, to) => copyTo(`COPY (
    SELECT i.id, i."createdAt" AS "downloadedAt", u.username, u.email AS "userEmail", a.name AS "appName", c.name AS "category"
    FROM "Installeds" i
    JOIN "Users" u ON u.id = i."userId"
    JOIN "Applications" a ON a.id = i."applicationId"
    LEFT JOIN "Categories" c ON c.id = a."categoryId"
    WHERE i."createdAt" BETWEEN '${from.toISOString()}' AND '${to.toISOString()}'
    ORDER BY i."createdAt" ASC
) TO STDOUT WITH (FORMAT csv, HEADER true)`);

// Sync-export slots: Redis sorted sets (global + per user) whose scores are expiry times, so a crashed export's slot
// frees itself. Prune + check + reserve runs as one Lua script so two requests can't take the last slot.
const ACQUIRE_SCRIPT = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[1])
if redis.call('ZCARD', KEYS[2]) > 0 then return 'USER_BUSY' end
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then return 'GLOBAL_BUSY' end
redis.call('ZADD', KEYS[1], ARGV[2], ARGV[4])
redis.call('ZADD', KEYS[2], ARGV[2], ARGV[4])
return 'OK'`;
const GLOBAL_KEY = "export:active:global";
const SYNC_MAX_GLOBAL_CONCURRENCY = Number(process.env.EXPORT_SYNC_MAX_CONCURRENCY) || 3;
const SYNC_SLOT_TTL_MS = 10 * 60 * 1000;

// GET /downloads-sync?range=7d (or ?from=&to=) - streams COPY -> gzip -> response right away, one per user and
// a few server-wide. For large ranges use the async job (POST /downloads) instead.
async function exportDownloadsSync(req, res) {
    const range = dateRange(req.query, "export", res);
    if (!range) return;
    const userKey = `export:active:user:${req.user.id}`;
    const slotId = randomUUID();
    const now = Date.now();
    const acquired = await redis.eval(ACQUIRE_SCRIPT, 2, GLOBAL_KEY, userKey, String(now), String(now + SYNC_SLOT_TTL_MS), String(SYNC_MAX_GLOBAL_CONCURRENCY), slotId);
    if (acquired === "USER_BUSY") {
        return res.status(429).json({ message: "You already have a sync export in progress. Wait for it to finish before starting another." });
    }
    if (acquired === "GLOBAL_BUSY") {
        // Retry hint: when the soonest running export's slot expires.
        let retryAfterSeconds = 5;
        try {
            const [, score] = await redis.zrange(GLOBAL_KEY, 0, 0, "WITHSCORES");
            if (score !== undefined) retryAfterSeconds = Math.max(1, Math.ceil((Number(score) - now) / 1000));
        } catch (error) {
            logger.error(`Failed to compute export retryAfterSeconds: ${error.message}`);
        }
        res.setHeader("Retry-After", String(retryAfterSeconds));
        return res.status(429).json({ message: `Server busy, retry in ${retryAfterSeconds}s`, retryAfterSeconds });
    }

    let released = false;
    let pgClient = null;
    const releaseSlot = async () => {
        if (released) return;
        released = true;
        try {
            await redis.zrem(GLOBAL_KEY, slotId);
            await redis.zrem(userKey, slotId);
        } catch (error) {
            logger.error(`Failed to release sync export slot ${slotId}: ${error.message}`);
        }
        pgClient?.release();
        pgClient = null;
    };
    const fail = () => (res.headersSent ? res.end() : res.status(500).json({ message: "Internal server error" }));
    try {
        pgClient = await pgReplicaPool.connect();
        const copyStream = pgClient.query(copyDownloads(range.from, range.to));
        const gzipStream = zlib.createGzip();
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Content-Disposition", `attachment; filename="downloads-${range.label}.csv.gz"`);
        req.on("close", () => copyStream.destroy());
        copyStream.on("error", (error) => {
            logger.error(`Sync export COPY stream error: ${error.stack || error.message}`);
            fail();
        });
        gzipStream.on("error", (error) => {
            logger.error(`Sync export gzip stream error: ${error.stack || error.message}`);
            res.end();
        });
        res.on("close", releaseSlot);
        copyStream.pipe(gzipStream).pipe(res);
    } catch (error) {
        logger.error(error.stack || error.message);
        await releaseSlot();
        fail();
    }
}

// POST /downloads { type?: "downloads", range?, from?, to? } - queues an ExportJob row (the single source of truth)
// and a BullMQ job carrying its id; the worker builds the file and emails a download link. 202 right away.
async function requestExport(req, res) {
    const type = req.body.type || "downloads";
    if (type !== "downloads") return res.status(400).json({ message: "type must be one of: downloads" });
    const range = dateRange(req.body, "export", res);
    if (!range) return;
    await handle(async () => {
        const active = await ExportJob.findOne({ where: { userId: req.user.id, status: { [Op.in]: ["queued", "processing"] } } });
        if (active) {
            return res.status(429).json({
                message: "You already have an export in progress. Wait for it to finish before starting another.",
                jobId: active.id,
                statusUrl: `/v1/admin/export/jobs/${active.id}`,
            });
        }
        const job = await ExportJob.create({ userId: req.user.id, type, status: "queued", rangeLabel: range.label, fromDate: range.from, toDate: range.to });
        await exportQueue.add("export", { exportJobId: job.id });
        res.status(202).json({ message: "Export job queued. We'll email you a download link once it's ready.", jobId: job.id, statusUrl: `/v1/admin/export/jobs/${job.id}` });
    })(req, res);
}

const findJob = async (req, res) => (await ExportJob.findByPk(req.params.id)) || void res.status(404).json({ message: "Export job not found" });

// GET /jobs/:id - optional status polling (the worker emails the link when done).
const getExportStatus = handle(async (req, res) => {
    const job = await findJob(req, res);
    if (!job) return;
    res.status(200).json({
        jobId: job.id,
        type: job.type,
        status: job.status,
        rangeLabel: job.rangeLabel,
        rowCount: job.rowCount,
        ...(job.status === "done" && { downloadUrl: `/v1/admin/export/jobs/${job.id}/download` }),
        ...(job.status === "failed" && { error: job.errorMessage }),
    });
});

// GET /jobs/:id/download - streams the finished file from the exports volume.
const downloadExportFile = handle(async (req, res) => {
    const job = await findJob(req, res);
    if (!job) return;
    if (job.status !== "done") return res.status(409).json({ message: `Export is not ready yet (status: ${job.status})` });
    if (!job.filePath || !fs.existsSync(job.filePath)) return res.status(410).json({ message: "This export's file has expired and is no longer available" });
    res.download(job.filePath, job.fileName);
});

export default Router()
    .get("/downloads-sync", exportDownloadsSync)
    .post("/downloads", requestExport)
    .get("/jobs/:id", getExportStatus)
    .get("/jobs/:id/download", downloadExportFile);
