import fs from "fs";
import path from "path";
import winston from "winston";

const LOG_DIR = "logs";
fs.mkdirSync(LOG_DIR, { recursive: true });

const { combine, timestamp, printf, colorize } = winston.format;
const stamp = timestamp({ format: "YYYY-MM-DD HH:mm:ss" });
const plain = printf(({ timestamp, level, message }) => `${timestamp} [${level.toUpperCase()}] ${message}`);

export const logger = winston.createLogger({
    level: "info",
    format: combine(stamp, plain),
    transports: [
        new winston.transports.Console({ format: combine(colorize(), stamp, plain) }),
        new winston.transports.File({ filename: path.join(LOG_DIR, "error.log"), level: "error" }),
        new winston.transports.File({ filename: path.join(LOG_DIR, "combined.log") }),
    ],
});

// Mirrors info+ log lines into the Logs table (served by the admin logs API). One write at a time:
// lines logged while a write is in flight (incl. that write's own SQL log) are dropped, not queued.
export function logToDb(Logs) {
    logger.add(new (class extends winston.Transport {
        log(info, callback) {
            if (!this.writing) {
                this.writing = true;
                Logs.create({ message: info.message })
                    .catch((err) => console.error("DbTransport failed to write log:", err.message))
                    .finally(() => (this.writing = false));
            }
            callback();
        }
    })({ level: "info" }));
}
