import { Router } from "express";
import { QueryTypes, Op } from "@sequelize/core";
import path from "node:path";
import fs from "fs/promises";
import sequelize, { Application, Installed, Image, Category, User } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { redis, searchIndexQueue, cacheGet, cacheSet, cached, cacheDel } from "../utils/redis.js";
import { handle, forbid, queryToBody, upload, UPLOAD_DIR, IMAGE_UPLOAD_DIR } from "../utils/http.js";
import { fetchRepoListing, fetchRepoStoreListing, isRepoImageUrl, normalizeGithubRepo, syncedFields } from "../utils/githubRepo.js";
import { opensearch, APPLICATIONS_INDEX, indexDocument } from "../opensearch/opensearch.js";
import v from "../utils/validators.js";

// applicationURL markers: "external" = imported catalog app, "github" = developer-published app that
// links to its repo's latest release; anything else is the filename of an uploaded APK (older apps).
const LINKED = new Set(["external", "github"]);
const EXP = process.env.EXP;
const MAX_SCREENSHOTS = 8;
const repoNotFound = (repo) => ({
    message: `We couldn't find a public GitHub repository at ${repo.url}. Check the link and make sure the repository is public.`,
});

// GitHub homepages are often bare hosts ("newpipe.net"): keep only a valid http(s) link.
function websiteFrom(value) {
    if (!value) return null;
    try {
        const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
        return url.href.length <= 300 ? url.href : null;
    } catch {
        return null;
    }
}

// The app list is cached per page/limit; its keys are tracked in a set so writes can drop them all without KEYS.
const APP_LIST_CACHE_KEYS_SET = "app:all:keys";
async function invalidateAppListCache() {
    try {
        const keys = await redis.smembers(APP_LIST_CACHE_KEYS_SET);
        if (keys.length > 0) await redis.del(keys);
        await redis.del(APP_LIST_CACHE_KEYS_SET);
    } catch (error) {
        logger.error("Redis DEL (app list cache) failed: ", error.message);
    }
}

// Also used by the images controller: an icon change edits the Application row.
export async function invalidateAppCache(applicationId) {
    await invalidateAppListCache();
    await cacheDel("appid:" + applicationId);
}

async function enqueueIndexUpsert(app) {
    const [category, uploader] = await Promise.all([Category.findByPk(app.categoryId), User.findByPk(app.userId)]);
    await searchIndexQueue.add("upsert", { action: "upsert", applicationId: app.id, document: indexDocument(app, category?.name, uploader?.username) });
}
const indexAfterWrite = (app) => enqueueIndexUpsert(app).catch((err) => logger.error(`Failed to enqueue search index for app ${app.id}: ${err.message}`));

// Keep GitHub numbers fresh without a scheduler: an app viewed with data older than 6h re-reads its repo
// in the background (the next view shows the new stars / release).
const GITHUB_REFRESH_MS = 6 * 60 * 60 * 1000;
const refreshing = new Set();
function refreshFromGithubIfStale(app) {
    if (!app?.sourceUrl || !LINKED.has(app.applicationURL) || refreshing.has(app.id)) return;
    if (app.githubSyncedAt && Date.now() - new Date(app.githubSyncedAt).getTime() < GITHUB_REFRESH_MS) return;
    const repo = normalizeGithubRepo(app.sourceUrl);
    if (!repo) return;
    refreshing.add(app.id);
    (async () => {
        const listing = await fetchRepoListing(repo);
        if (listing.unavailable) return; // rate-limited or offline: try again on a later view
        // A deleted/private repo keeps its last data; still stamp it so we don't re-check every view.
        await Application.update(listing.found ? syncedFields(app.applicationURL, listing) : { githubSyncedAt: new Date() }, { where: { id: app.id } });
        await redis.del("appid:" + app.id).catch(() => {});
        await invalidateAppListCache();
        const fresh = await Application.findByPk(app.id);
        if (fresh) await enqueueIndexUpsert(fresh);
    })()
        .catch((error) => logger.warn(`GitHub refresh for app ${app.id} failed: ${error.message}`))
        .finally(() => refreshing.delete(app.id));
}

// Store-listing images picked in the publish wizard are stored as "remote:<raw.githubusercontent.com URL>"
// and proxied by the images API.
async function importRepoImages(app, repo, body) {
    const icon = isRepoImageUrl(body.importIcon, repo) ? body.importIcon : null;
    const wanted = [].concat(body.importScreenshots || []).filter((url) => isRepoImageUrl(url, repo));
    if (!icon && !wanted.length) return;
    const existing = await Image.count({ where: { applicationId: app.id } });
    const room = Math.max(0, MAX_SCREENSHOTS - Math.max(0, existing - (app.iconImageId ? 1 : 0)));
    for (const url of wanted.slice(0, room)) await Image.create({ applicationId: app.id, filename: `remote:${url}` });
    if (icon) {
        const image = await Image.create({ applicationId: app.id, filename: `remote:${icon}` });
        await app.update({ iconImageId: image.id });
    }
}

// GET /github-preview?url= - everything the publish wizard can prefill from a public repo.
const githubPreview = handle(async (req, res) => {
    const repo = normalizeGithubRepo(req.query.url);
    if (!repo) return res.status(400).json({ message: "Enter a GitHub repository link like https://github.com/owner/repo" });
    const listing = await fetchRepoListing(repo);
    if (!listing.found) return res.status(404).json(repoNotFound(repo));
    if (listing.unavailable) return res.status(503).json({ message: "GitHub isn't answering right now. You can still publish and fill in the listing yourself." });
    const store = await fetchRepoStoreListing(repo, listing.branch);
    res.json({
        repo: repo.url,
        owner: repo.owner,
        name: store?.title || repo.name,
        summary: store?.summary || listing.summary,
        description: store?.description || listing.summary,
        website: websiteFrom(listing.website),
        license: listing.license,
        githubStars: listing.githubStars,
        version: listing.version,
        releasedAt: listing.releasedAt,
        sizeBytes: listing.sizeBytes,
        icon: store?.icon || null,
        screenshots: store?.screenshots || [],
        hasStoreListing: Boolean(store),
    });
});

// GET /?page=&limit=&categoryId=&mine=&excludeId= -> { total, page, limit, results }; only the unfiltered list is cached.
const getAllApps = handle(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const { categoryId, excludeId } = req.query;
    const mine = req.query.mine === "true" || req.query.mine === "1";
    const where = {};
    if (categoryId) where.categoryId = categoryId;
    if (mine) where.userId = req.user.id;
    if (excludeId) where.id = { [Op.ne]: excludeId };
    const load = async () => {
        const { rows, count } = await Application.findAndCountAll({ where, limit, offset: (page - 1) * limit, order: [["createdAt", "DESC"]] });
        return { total: count, page, limit, results: rows };
    };
    const cacheKey = `app:all:${page}:${limit}:${categoryId || ""}:${mine ? req.user.id : ""}:${excludeId || ""}`;
    res.json(Object.keys(where).length ? await load() : await cached(cacheKey, 60, load, APP_LIST_CACHE_KEYS_SET));
});

const getAppById = handle(async (req, res) => {
    const { applicationId } = req.body;
    const cacheKey = "appid:" + applicationId;
    const hit = await cacheGet(cacheKey);
    if (hit) {
        refreshFromGithubIfStale(hit);
        return res.json(hit);
    }
    const app = await Application.findByPk(applicationId);
    if (!app) return res.status(404).json({ message: "App not found" });
    // Downloads are the Installed rows, not a column.
    const payload = { ...app.toJSON(), downloads: await Installed.count({ where: { applicationId } }) };
    await cacheSet(cacheKey, payload, EXP);
    res.json(payload);
    refreshFromGithubIfStale(payload);
});

// A still-valid token can outlive its user (or reference a deleted category): turn those FK failures and
// model validation failures into clean 4xx responses.
function appWriteError(error, res) {
    if (error.name === "SequelizeValidationError") {
        res.status(400).json({ message: error.errors.map((e) => e.message).join(", ") });
        return true;
    }
    if (error.name !== "SequelizeForeignKeyConstraintError") return false;
    const constraint = error.original?.constraint || error.parent?.constraint || "";
    if (constraint.includes("userId")) res.status(401).json({ message: "Your account no longer exists. Please log in again." });
    else if (constraint.includes("categoryId")) res.status(400).json({ message: "That category no longer exists. Please choose another." });
    else return false;
    return true;
}

const unlinkUpload = (filename, what = "old app file", dir = UPLOAD_DIR) =>
    fs.unlink(path.join(dir, filename)).catch((err) => logger.error(`Failed to remove ${what} ${filename}: ${err.message}`));

const createApp = handle(async (req, res) => {
    const { name, categoryId, description } = req.body;
    const repo = normalizeGithubRepo(req.body.sourceUrl);
    if (!repo && !req.file) return res.status(400).json({ message: "Add your app's GitHub repository link" });
    if (repo && req.file) fs.unlink(req.file.path).catch(() => {}); // the repo link wins over an uploaded APK
    const listing = repo ? await fetchRepoListing(repo) : null;
    if (listing && !listing.found) return res.status(400).json(repoNotFound(repo));
    const app = await Application.create({
        name,
        categoryId,
        description,
        userId: req.user.id, // uploader is always the authenticated user, never client-supplied
        applicationURL: repo ? "github" : req.file.filename,
        sourceUrl: repo?.url ?? null,
        developerName: repo?.owner ?? null,
        website: req.body.website || websiteFrom(listing?.website),
        summary: req.body.summary?.trim() || listing?.summary || null,
        ...syncedFields("github", listing),
    });
    if (repo) await importRepoImages(app, repo, req.body);
    await invalidateAppListCache();
    logger.info(`User ${req.user.id} created app ${app.id} (${app.name})`);
    await indexAfterWrite(app);
    res.status(201).json(app);
}, appWriteError);

const updateApp = handle(async (req, res) => {
    const { id, name, categoryId, description, website, summary } = req.body;
    const app = await Application.findByPk(id);
    if (!app) return res.status(404).json({ message: "App not found" });
    if (forbid(req, res, app, "update")) return;
    const oldFilename = app.applicationURL;
    if (name !== undefined) app.name = name;
    if (categoryId !== undefined) app.categoryId = categoryId;
    if (description !== undefined) app.description = description;
    if (website !== undefined) app.website = website || null;

    // Catalog apps mirror their upstream repo, so their source never changes here.
    const repo = req.body.sourceUrl ? normalizeGithubRepo(req.body.sourceUrl) : null;
    let replacedFile = null;
    if (repo && app.applicationURL !== "external") {
        // Re-read the repo on every save, so stars and the latest release stay current.
        const listing = await fetchRepoListing(repo);
        if (!listing.found) return res.status(400).json(repoNotFound(repo));
        if (!LINKED.has(oldFilename)) replacedFile = oldFilename; // switching an APK app to its repo
        app.applicationURL = "github";
        app.sourceUrl = repo.url;
        app.developerName = repo.owner;
        app.set(syncedFields("github", listing));
        if (!app.website) app.website = websiteFrom(listing.website);
        if (summary !== undefined) app.summary = summary.trim() || listing.summary || null;
    } else if (req.file) {
        app.applicationURL = req.file.filename;
        if (!LINKED.has(oldFilename)) replacedFile = oldFilename;
    }
    await app.save();
    if (replacedFile) unlinkUpload(replacedFile);
    if (repo && app.applicationURL === "github") await importRepoImages(app, repo, req.body);
    if (req.file && app.applicationURL !== req.file.filename) fs.unlink(req.file.path).catch(() => {}); // sent alongside a repo link: not used
    await invalidateAppCache(id);
    logger.info(`User ${req.user.id} updated app ${app.id} (${app.name})`);
    await indexAfterWrite(app);
    res.status(200).json(app);
}, appWriteError);

const deleteApp = handle(async (req, res) => {
    const { applicationId } = req.body;
    const app = await Application.findByPk(applicationId, { include: [{ model: Image, as: "images" }] });
    if (!app) return res.status(404).json({ message: "App not found" });
    if (forbid(req, res, app, "delete", "app", "delete")) return;
    await sequelize.transaction((transaction) => app.destroy({ transaction }));
    unlinkUpload(app.applicationURL);
    for (const { filename } of app.images || []) unlinkUpload(filename, "app image file", IMAGE_UPLOAD_DIR);
    await invalidateAppCache(applicationId);
    logger.info(`User ${req.user.id} deleted app ${app.id} (${app.applicationURL})`);
    await searchIndexQueue.add("delete", { action: "delete", applicationId: app.id })
        .catch((err) => logger.error(`Failed to enqueue search-index delete for app ${app.id}: ${err.message}`));
    res.status(200).json({ message: "App deleted", app });
});

// One install per user per app: repeat downloads don't count again, so one account can't pump up Popular/Trending.
const downloadApp = handle(async (req, res) => {
    const { applicationId } = req.body;
    const app = await Application.findByPk(applicationId);
    if (!app) return res.status(404).json({ message: "App not fount" });
    // Catalog/GitHub apps aren't hosted here: record the install, then send the client to the latest release.
    if (LINKED.has(app.applicationURL)) {
        await Installed.findOrCreate({ where: { userId: req.user.id, applicationId } });
        await invalidateAppCache(applicationId);
        return res.json({ external: true, url: app.sourceUrl ? `${app.sourceUrl}/releases/latest` : app.website });
    }
    res.download(path.join(UPLOAD_DIR, app.applicationURL), `${app.name}${path.extname(app.applicationURL)}`, (err) => {
        if (err) {
            logger.error(err.stack || err.message);
            if (!res.headersSent) res.status(404).json({ message: "File not found on server" });
            return;
        }
        Installed.findOrCreate({ where: { userId: req.user.id, applicationId } })
            .then(() => invalidateAppCache(applicationId))
            .catch((error) => logger.error("Failed to record install: ", error.message));
    });
});

const searchApps = handle(async (req, res) => {
    const { q, categoryId } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    if (!q || !q.trim()) return res.status(400).json({ message: "Query parameter 'q' is required" });
    const result = await opensearch.search({
        index: APPLICATIONS_INDEX,
        body: {
            query: {
                bool: {
                    must: [{ multi_match: { query: q, fields: ["name^3", "summary^2", "description", "categoryName^2", "developerName"], fuzziness: "AUTO" } }],
                    filter: categoryId ? [{ term: { categoryId } }] : [],
                },
            },
            from: (page - 1) * limit,
            size: limit,
        },
    });
    const { hits } = result.body;
    res.json({ total: hits.total.value, page, limit, results: hits.hits.map((hit) => ({ ...hit._source, score: hit._score })) });
});

// Ranked by downloads (Installed rows; LEFT JOIN so apps with none still appear with 0), then stars, then newest.
// `days` limits the counted installs to the last N days (trending); `perCategory` keeps the top `limit` of each category.
function rankSql(days, perCategory) {
    const from = `FROM "Applications" a
        LEFT JOIN "Installeds" i ON i."applicationId" = a.id${days ? ` AND i."createdAt" >= NOW() - (:days::text || ' days')::interval` : ""}
        LEFT JOIN "Categories" c ON c.id = a."categoryId"
        GROUP BY a.id, c.name`;
    const columns = `a.id, a.name, a.description, a."categoryId", a."iconImageId", a.summary, a."developerName", a."githubStars", c.name AS "categoryName"`;
    const order = `DESC, a."githubStars" DESC NULLS LAST, a."createdAt" DESC`;
    if (!perCategory) return `SELECT ${columns}, COUNT(i.id)::int AS "downloads" ${from} ORDER BY "downloads" ${order} LIMIT :limit`;
    return `SELECT id, name, description, "categoryId", "iconImageId", summary, "developerName", "githubStars", "categoryName", downloads
        FROM (SELECT ${columns}, COUNT(i.id)::int AS downloads, ROW_NUMBER() OVER (PARTITION BY a."categoryId" ORDER BY COUNT(i.id) ${order}) AS rank ${from}) ranked
        WHERE rank <= :limit
        ORDER BY "categoryName" ASC, downloads DESC, "githubStars" DESC NULLS LAST`;
}

// GET /hot, /hot-by-category, /trending, /trending-by-category (?limit=, trending also ?days=), cached for 60s.
const ranking = (trending, perCategory) => handle(async (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || (perCategory ? 5 : 10)));
    const days = trending ? Math.min(90, Math.max(1, Number(req.query.days) || 7)) : undefined;
    const cacheKey = `app:${trending ? "trending" : "hot"}${perCategory ? "ByCategory" : ""}:${trending ? `${days}:` : ""}${limit}`;
    res.json(await cached(cacheKey, 60, async () => {
        const rows = await sequelize.query(rankSql(days, perCategory), { replacements: trending ? { days, limit } : { limit }, type: QueryTypes.SELECT });
        if (!perCategory) return { ...(trending && { days }), results: rows };
        const categories = new Map();
        for (const { categoryId, categoryName, ...app } of rows) {
            if (!categories.has(categoryId)) categories.set(categoryId, { categoryId, categoryName, apps: [] });
            categories.get(categoryId).apps.push(app);
        }
        return { ...(trending && { days }), categories: [...categories.values()] };
    }));
});

export default Router()
    .get("/", v.listApps, getAllApps)
    .get("/search", searchApps)
    .get("/github-preview", githubPreview)
    .get("/hot", ranking(false, false))
    .get("/hot-by-category", ranking(false, true))
    .get("/trending", ranking(true, false))
    .get("/trending-by-category", ranking(true, true))
    .get("/download", queryToBody, v.appId, downloadApp)
    .get("/id", queryToBody, v.appId, getAppById)
    .post("/", upload.single("appFile"), v.createApp, createApp)
    .put("/", upload.single("appFile"), v.updateApp, updateApp)
    .delete("/", v.appId, deleteApp);
