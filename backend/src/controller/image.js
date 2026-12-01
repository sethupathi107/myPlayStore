import { Router } from "express";
import fs from "fs/promises";
import path from "node:path";
import { Image, Application } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { handle, forbid, queryToBody, uploadImage, ROOT, IMAGE_UPLOAD_DIR } from "../utils/http.js";
import { invalidateAppCache } from "./app.js";
import v from "../utils/validators.js";

const CATALOG_DIR = path.join(ROOT, "catalog");
const MAX_REMOTE_BYTES = 10 * 1024 * 1024;
const notOnServer = (res) => res.status(404).json({ message: "File not found on server" });

const getAppImages = handle(async (req, res) => res.json(await Image.findAll({ where: { applicationId: req.body.applicationId } })));

const addAppImage = handle(async (req, res) => {
    const { applicationId } = req.body;
    const isIcon = req.body.isIcon === "true" || req.body.isIcon === true;
    if (!req.file) return res.status(400).json({ message: "Image file is required" });
    const app = await Application.findByPk(applicationId);
    if (!app) return res.status(404).json({ message: "App not found" });
    if (forbid(req, res, app, "add an image to")) return;
    const image = await Image.create({ applicationId, filename: req.file.filename });
    if (isIcon) {
        app.iconImageId = image.id;
        await app.save();
        await invalidateAppCache(applicationId);
    }
    logger.info(`User ${req.user.id} added image ${image.id} to app ${applicationId}${isIcon ? " as icon" : ""}`);
    res.status(201).json(image);
});

const deleteAppImage = handle(async (req, res) => {
    const { applicationId, imageId } = req.body;
    const image = await Image.findOne({ where: { id: imageId, applicationId } });
    if (!image) return res.status(404).json({ message: "Image not found" });
    const app = await Application.findByPk(image.applicationId);
    if (app && forbid(req, res, app, `delete image ${image.id} from`)) return;
    await image.destroy();
    // The FK's ON DELETE SET NULL clears iconImageId in the DB; this keeps the cached app in sync.
    if (app?.iconImageId === image.id) await invalidateAppCache(applicationId);
    fs.unlink(path.join(IMAGE_UPLOAD_DIR, image.filename)).catch((err) => logger.error(`Failed to remove image file ${image.filename}: ${err.message}`));
    logger.info(`User ${req.user.id} deleted image ${image.id} from app ${applicationId}`);
    res.json({ message: "Image deleted", image });
});

// Filenames: "<uuid>.<ext>" = uploaded file, "catalog:<slug>/<file>" = served from backend/catalog (path-traversal
// guarded), "remote:<url>" = store-listing image proxied from raw.githubusercontent.com only.
const getImageFile = handle(async (req, res) => {
    const image = await Image.findByPk(req.body.imageId);
    if (!image) return res.status(404).json({ message: "Image not found" });
    const { filename } = image;
    if (filename.startsWith("remote:")) {
        const url = filename.slice("remote:".length);
        if (!url.startsWith("https://raw.githubusercontent.com/")) return notOnServer(res);
        const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
        const type = upstream.headers.get("content-type") || "";
        if (!upstream.ok || !/^image\//.test(type) || Number(upstream.headers.get("content-length")) > MAX_REMOTE_BYTES) return notOnServer(res);
        res.set({ "Content-Type": type, "Cache-Control": "private, max-age=86400" });
        return res.send(Buffer.from(await upstream.arrayBuffer()));
    }
    let filePath = path.join(IMAGE_UPLOAD_DIR, filename);
    if (filename.startsWith("catalog:")) {
        filePath = path.resolve(CATALOG_DIR, filename.slice("catalog:".length));
        if (!filePath.startsWith(CATALOG_DIR + path.sep)) return notOnServer(res);
    }
    res.sendFile(filePath, { maxAge: "7d" }, (err) => {
        if (!err) return;
        logger.error(err.stack || err.message);
        if (!res.headersSent) notOnServer(res);
    });
});

export default Router()
    .get("/", queryToBody, v.appImages, getAppImages)
    .post("/", uploadImage.single("image"), v.appImages, addAppImage)
    .delete("/", v.deleteImage, deleteAppImage)
    .get("/appImage", queryToBody, v.imageFile, getImageFile);
