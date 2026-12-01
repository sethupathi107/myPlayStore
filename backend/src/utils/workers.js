import fs from "fs";
import path from "node:path";
import zlib from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Worker } from "bullmq";
import { Op } from "@sequelize/core";
import nodemailer from "nodemailer";
import { ExportJob, User } from "../sequelize/config/database.js";
import { logger } from "./logger.js";
import { redis, mailQueue, exportQueue } from "./redis.js";
import { ROOT } from "./http.js";
import { pgReplicaPool, copyDownloads } from "../controller/export.js";
import { opensearch, APPLICATIONS_INDEX } from "../opensearch/opensearch.js";

// ------------------------------------------------------------------ mail
const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});
logger.info(`Mail transporter configured for ${process.env.GMAIL_USER}`);

new Worker("mail", async ({ data: { to, subject, text } }) => {
    const info = await transporter.sendMail({ from: `"PlayStore Clone" <${process.env.GMAIL_USER}>`, to, subject, text });
    logger.info(`Email send to ${to}, messageId: ${info.messageId}`);
}, { connection: redis, concurrency: 5, limiter: { max: 10, duration: 1000 } })
    .on("failed", (job, err) => logger.error(`Mail job ${job.id} failed: ${err.message}`));

// ------------------------------------------------------------------ search index
new Worker("search-index", async ({ data: { action, applicationId, document } }) => {
    if (action === "upsert") {
        await opensearch.index({ index: APPLICATIONS_INDEX, id: applicationId, body: document, refresh: true });
    } else if (action === "delete") {
        await opensearch.delete({ index: APPLICATIONS_INDEX, id: applicationId }).catch((err) => {
            if (err.meta?.statusCode !== 404) throw err;
        });
    }
}, { connection: redis, concurrency: 5 })
    .on("failed", (job, err) => logger.error(`search-index job ${job.id} (${job.data.action}) failed: ${err.message}`));

// ------------------------------------------------------------------ exports
const EXPORT_DIR = path.join(ROOT, "exports");
fs.mkdirSync(EXPORT_DIR, { recursive: true });
const EXPORT_RETENTION_DAYS = Number(process.env.EXPORT_RETENTION_DAYS) || 7;
const APP_BASE_URL = process.env.APP_BASE_URL || "http://localhost:9000";

// One export: COPY (replica pool) -> gzip -> file, then email the download link. job.data carries only the ExportJob id.
async function runExport(job) {
    const { exportJobId } = job.data;
    const row = await ExportJob.findByPk(exportJobId);
    if (!row) throw new Error(`ExportJob row ${exportJobId} not found`);
    await row.update({ status: "processing" });
    if (row.type !== "downloads") {
        const message = `Unknown export type: ${row.type}`;
        await row.update({ status: "failed", errorMessage: message });
        throw new Error(message);
    }
    const fileName = `${row.type}-${row.id}.csv.gz`;
    const filePath = path.join(EXPORT_DIR, fileName);
    const pgClient = await pgReplicaPool.connect();
    try {
        const copyStream = pgClient.query(copyDownloads(row.fromDate, row.toDate));
        let rowCount = -1; // the CSV header line
        copyStream.on("data", (chunk) => {
            for (const byte of chunk) if (byte === 10) rowCount++;
        });
        await pipeline(copyStream, zlib.createGzip(), fs.createWriteStream(filePath));
        await row.update({ status: "done", filePath, fileName, rowCount: Math.max(rowCount, 0) });
        logger.info(`Export job ${job.id} (${row.type}) finished: ${rowCount} rows -> ${fileName}`);
        const user = await User.findByPk(row.userId);
        if (user?.email) {
            await mailQueue.add("export-ready-notification", {
                to: user.email,
                subject: "Your export is ready",
                text: `Your ${row.type} export (${rowCount} rows) is ready to download:\n\n${APP_BASE_URL}/v1/admin/export/jobs/${row.id}/download\n\nThis link will stop working after ${EXPORT_RETENTION_DAYS} days.`,
            }).catch((error) => logger.error(`Failed to enqueue export-ready email for job ${job.id}: ${error.message}`));
        }
    } catch (error) {
        await row.update({ status: "failed", errorMessage: error.message });
        fs.unlink(filePath, () => {});
        throw error;
    } finally {
        pgClient.release();
    }
}

// Daily: delete export files older than the retention window and mark their rows "expired".
async function cleanupExports() {
    const cutoff = new Date(Date.now() - EXPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const oldJobs = await ExportJob.findAll({ where: { status: "done", createdAt: { [Op.lt]: cutoff } } });
    for (const oldJob of oldJobs) {
        if (oldJob.filePath) {
            fs.unlink(oldJob.filePath, (err) => {
                if (err && err.code !== "ENOENT") logger.error(`Export cleanup: failed to delete ${oldJob.filePath}: ${err.message}`);
            });
        }
        await oldJob.update({ status: "expired", filePath: null });
    }
    logger.info(`Export cleanup: expired ${oldJobs.length} export file(s) older than ${EXPORT_RETENTION_DAYS} days`);
}

new Worker("export", (job) => (job.name === "cleanup-exports" ? cleanupExports() : runExport(job)), { connection: redis, concurrency: Number(process.env.EXPORT_MAX_CONCURRENCY) || 2 })
    .on("failed", (job, err) => logger.error(`Export worker job ${job.id} (${job.name}) failed: ${err.message}`));
// Idempotent: re-registering on every boot updates the schedule instead of duplicating it.
await exportQueue.upsertJobScheduler("cleanup-exports-daily", { pattern: "0 3 * * *" }, { name: "cleanup-exports", data: {} });
