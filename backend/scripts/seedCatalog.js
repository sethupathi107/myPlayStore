// npm run seed:catalog - load catalog/catalog.json: one publisher per project owner (random unknown password), the
// categories, every app with its listing, icon and screenshots (stored as "catalog:<slug>/<file>", served from
// backend/catalog so they survive restarts). Re-runnable: existing categories/publishers/apps are reused. Reindex after.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import sequelize, { User, Category, Application, Image } from "../src/sequelize/config/database.js";

const CATALOG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "catalog");
const MAX_DESCRIPTION = 2000; // Application.description validation limit

function clip(text, max) {
    if (!text || text.length <= max) return text;
    const cut = text.slice(0, max - 1);
    const lastBreak = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
    return (lastBreak > max * 0.6 ? cut.slice(0, lastBreak + 1) : cut).trimEnd() + "…";
}

const catalog = JSON.parse(await fs.readFile(path.join(CATALOG_DIR, "catalog.json"), "utf8"));
const created = { categories: 0, publishers: 0, apps: 0, images: 0 };
const categories = new Map();
const publishers = new Map();

async function categoryFor(name) {
    if (!categories.has(name)) {
        const [category, isNew] = await Category.findOrCreate({ where: { name } });
        if (isNew) created.categories++;
        categories.set(name, category);
    }
    return categories.get(name);
}

async function publisherFor(owner) {
    if (!publishers.has(owner)) {
        const email = `${owner.toLowerCase()}@catalog.hommer.invalid`;
        let user = await User.findOne({ where: { email } });
        if (!user) {
            const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
            user = await User.create({ username: owner, email, password, role: "user" });
            created.publishers++;
        }
        publishers.set(owner, user);
    }
    return publishers.get(owner);
}

for (const entry of catalog) {
    const [category, publisher] = await Promise.all([categoryFor(entry.category), publisherFor(entry.developer)]);
    const existing = await Application.findOne({ where: { name: entry.name, userId: publisher.id } });
    if (existing) continue;

    await sequelize.transaction(async (transaction) => {
        const app = await Application.create({
            userId: publisher.id,
            categoryId: category.id,
            name: entry.name,
            description: clip(entry.description || entry.summary, MAX_DESCRIPTION),
            applicationURL: "external",
            summary: clip(entry.summary, 200),
            developerName: entry.developer,
            license: entry.license && entry.license !== "NOASSERTION" ? entry.license : null,
            sourceUrl: entry.sourceUrl,
            website: entry.website || null,
            version: entry.version ? entry.version.slice(0, 80) : null,
            releasedAt: entry.releasedAt || null,
            sizeBytes: entry.apkSizeBytes || null,
            githubStars: entry.stars ?? null,
        }, { transaction });

        const icon = await Image.create({ applicationId: app.id, filename: `catalog:${entry.slug}/${entry.icon}` }, { transaction });
        for (const shot of entry.screenshots) {
            await Image.create({ applicationId: app.id, filename: `catalog:${entry.slug}/${shot}` }, { transaction });
        }
        await app.update({ iconImageId: icon.id }, { transaction });
        created.apps++;
        created.images += 1 + entry.screenshots.length;
    });
}

console.log(`Catalog loaded: ${JSON.stringify(created)} (${catalog.length} apps in catalog.json)`);
await sequelize.close();
process.exit(0);
