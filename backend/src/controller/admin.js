import { Router } from "express";
import { QueryTypes, Op } from "@sequelize/core";
import bcrypt from "bcrypt";
import sequelize, { User, Application, Installed, Logs } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { cached } from "../utils/redis.js";
import { handle, dateRange } from "../utils/http.js";

const getActivity = handle(async (req, res) => res.json(await cached("admin", 60, async () => {
    const [totalUsers, totalApps, totalDownloads, users] = await Promise.all([
        User.count(),
        Application.count(),
        Installed.count(),
        User.findAll({ attributes: { exclude: ["password"] } }),
    ]);
    logger.info(`User ${req.user.id} viewed the admin activity dashboard`);
    return { totalUsers, totalApps, totalDownloads, users };
})));

const getLogs = handle(async (req, res) => res.json(await Logs.findAll({ order: [["createdAt", "DESC"]], limit: Number(req.query.limit) || 100 })));

// GET /downloads-history?range=7d|30d (or ?from=&to=) - downloads per calendar day, zero-filled via generate_series.
const getDownloadsHistory = handle(async (req, res) => {
    const range = dateRange(req.query, "history", res);
    if (!range) return;
    const rows = await sequelize.query(
        `SELECT gs.day::date AS "date", COALESCE(COUNT(i.id), 0)::int AS "count"
        FROM generate_series(:from::date, :to::date, interval '1 day') AS gs(day)
        LEFT JOIN "Installeds" i ON date_trunc('day', i."createdAt") = gs.day
        GROUP BY gs.day ORDER BY gs.day ASC`,
        { replacements: { from: range.from, to: range.to }, type: QueryTypes.SELECT },
    );
    const data = rows.map((row) => ({
        date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10),
        count: Number(row.count),
    }));
    res.status(200).json({
        range: range.label,
        from: range.from.toISOString().slice(0, 10),
        to: range.to.toISOString().slice(0, 10),
        totalDownloads: data.reduce((sum, day) => sum + day.count, 0),
        data,
    });
});

// Quote a CSV field only when needed (commas, quotes, newlines), doubling inner quotes.
const csvField = (value) => {
    const str = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

// GET /logs/export?from=&to= (or ?range=7d|30d, default last 7 days) - Logs rows in the range as a CSV attachment.
const exportLogs = handle(async (req, res) => {
    const range = dateRange(req.query, "logs", res);
    if (!range) return;
    const logs = await Logs.findAll({ where: { createdAt: { [Op.between]: [range.from, range.to] } }, order: [["createdAt", "ASC"]] });
    const csv = ["id,createdAt,message", ...logs.map((log) => [log.id, log.createdAt.toISOString(), log.message].map(csvField).join(","))].join("\r\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="logs-${range.label}.csv"`);
    res.status(200).send(csv);
});

// Pie-chart data: count per category (categories with none included as 0) and its share, rounded to 1 decimal.
const byCategory = (totalKey, join) => handle(async (req, res) => {
    const rows = await sequelize.query(
        `SELECT c.id AS "categoryId", c.name AS "name", COUNT(${join ? "i" : "a"}.id)::int AS "count"
        FROM "Categories" c
        LEFT JOIN "Applications" a ON a."categoryId" = c.id${join ? `
        LEFT JOIN "Installeds" i ON i."applicationId" = a.id` : ""}
        GROUP BY c.id, c.name ORDER BY "count" DESC`,
        { type: QueryTypes.SELECT },
    );
    const total = rows.reduce((sum, row) => sum + Number(row.count), 0);
    const categories = rows.map(({ categoryId, name, count }) => ({
        categoryId,
        name,
        count: Number(count),
        percentage: total > 0 ? Math.round((Number(count) / total) * 1000) / 10 : 0,
    }));
    res.status(200).json({ [totalKey]: total, categories });
});

// Creates the first admin on boot if it is missing, only when ADMIN_EMAIL and ADMIN_PASSWORD are set: a password written
// in the code would be public on GitHub and valid on every fresh database. An existing account is never changed.
(async () => {
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
    if (!email || !password) return;
    try {
        if (await User.findOne({ where: { email } })) return;
        const user = await User.create({ username: email.split("@")[0], email, password: await bcrypt.hash(password, 10), role: "admin" });
        logger.info(`Created admin account ${user.id} from ADMIN_EMAIL`);
    } catch (error) {
        logger.error(error.stack || error.message);
    }
})();

export default Router()
    .get("/activity", getActivity)
    .get("/logs", getLogs)
    .get("/logs/export", exportLogs)
    .get("/downloads-history", getDownloadsHistory)
    .get("/apps-by-category", byCategory("totalApps"))
    .get("/downloads-by-category", byCategory("totalDownloads", true));
