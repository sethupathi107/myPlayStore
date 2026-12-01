import { Router } from "express";
import path from "node:path";
import fs from "fs/promises";
import { Category, Application, Image } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { cached, cacheDel } from "../utils/redis.js";
import { handle, requireAdmin, UPLOAD_DIR, IMAGE_UPLOAD_DIR } from "../utils/http.js";
import v from "../utils/validators.js";

const getAllCategories = handle(async (req, res) => res.json(await cached("category:all", process.env.EXP, () => Category.findAll())));

const createCategory = handle(async (req, res) => {
    const { name } = req.body;
    if (await Category.findOne({ where: { name } })) return res.status(409).json({ message: "Category already exists" });
    const category = await Category.create({ name });
    await cacheDel("category:all");
    logger.info(`User ${req.user.id} created category ${category.id} (${category.name})`);
    res.status(201).json(category);
});

const deleteCategory = handle(async (req, res) => {
    const { id } = req.body;
    const category = await Category.findOne({ where: { id } });
    if (!category) return res.status(404).json({ message: "Category not found" });
    // The DB cascade (apps -> installs/images) runs no app code, so collect the files to delete first.
    const apps = await Application.findAll({ where: { categoryId: id }, include: [{ model: Image, as: "images" }] });
    const files = apps.flatMap((app) => [
        ...(app.applicationURL ? [path.join(UPLOAD_DIR, app.applicationURL)] : []),
        ...(app.images || []).map((image) => path.join(IMAGE_UPLOAD_DIR, image.filename)),
    ]);
    logger.info(`User ${req.user.id} is deleting category ${category.id} (${category.name}) - this cascades to ${apps.length} app(s) and their images/installs`);
    await category.destroy();
    for (const file of files) fs.unlink(file).catch((err) => logger.error(`Failed to remove file ${file} after category delete: ${err.message}`));
    await cacheDel("category:all");
    logger.info(`User ${req.user.id} deleted category ${category.id} (${category.name})`);
    res.json({ message: "Category deleted", category });
});

export default Router()
    .get("/", getAllCategories)
    .post("/", requireAdmin, v.createCategory, createCategory)
    .delete("/", requireAdmin, v.deleteCategory, deleteCategory); // deleting cascades to every app in the category
