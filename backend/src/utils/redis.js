import IORedis from "ioredis";
import { Queue } from "bullmq";
import { logger } from "./logger.js";

// One connection for the cache, rate limiters and BullMQ (workers open their own blocking connection from it).
export const redis = new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: null });
redis.on("error", (err) => logger.error(`Redis error: ${err.message}`));
redis.on("connect", () => logger.info("Connected to Redis"));

export const mailQueue = new Queue("mail", { connection: redis });
// "export" builds export files; "cleanup-exports" is the daily scheduled job (see workers.js).
export const exportQueue = new Queue("export", { connection: redis });
export const searchIndexQueue = new Queue("search-index", { connection: redis });

// Read-through JSON cache: Redis failures are logged and fall back to `load`.
export async function cacheGet(key) {
    try {
        const hit = await redis.get(key);
        if (hit) return JSON.parse(hit);
    } catch (error) {
        logger.error("Redis GET failed, falling back to DB: ", error.message);
    }
}

export async function cacheSet(key, value, ttl, trackIn) {
    try {
        await (ttl === undefined ? redis.set(key, JSON.stringify(value)) : redis.set(key, JSON.stringify(value), "EX", ttl));
        if (trackIn) await redis.sadd(trackIn, key);
    } catch (error) {
        logger.error("Redis SET failed: ", error.message);
    }
}

export async function cached(key, ttl, load, trackIn) {
    const hit = await cacheGet(key);
    if (hit) return hit;
    const value = await load();
    await cacheSet(key, value, ttl, trackIn);
    return value;
}

export async function cacheDel(key) {
    try {
        await redis.del(key);
    } catch (error) {
        logger.error("Redis DEL failed: ", error.message);
    }
}
