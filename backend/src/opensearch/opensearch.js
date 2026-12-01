import { Client } from "@opensearch-project/opensearch";
import { logger } from "../utils/logger.js";

export const opensearch = new Client({ node: process.env.OPENSEARCH_URL });
opensearch.ping()
    .then(() => logger.info("Connected to OpenSearch"))
    .catch((err) => logger.error(`OpenSearch ping failed: ${err.message}`));

export const APPLICATIONS_INDEX = "applications";
const text = { type: "text" }, keyword = { type: "keyword" }, integer = { type: "integer" };
export const INDEX_BODY = {
    settings: { analysis: { analyzer: { default: { type: "standard" } } } },
    mappings: {
        properties: {
            id: keyword,
            name: { ...text, fields: { keyword } },
            description: text,
            summary: text,
            developerName: { ...keyword, fields: { text } },
            githubStars: integer,
            categoryId: keyword,
            iconImageId: keyword,
            categoryName: { ...keyword, fields: { text } },
            uploaderUsername: keyword,
            downloads: integer,
            createdAt: { type: "date" },
        },
    },
};

export async function ensureApplicationsIndex() {
    if ((await opensearch.indices.exists({ index: APPLICATIONS_INDEX })).body) return;
    await opensearch.indices.create({ index: APPLICATIONS_INDEX, body: INDEX_BODY });
    logger.info(`Created OpenSearch index "${APPLICATIONS_INDEX}"`);
}

// The search document for one app (same shape from the live upsert queue and the bulk reindex script).
export const indexDocument = (app, categoryName, uploaderUsername) => ({
    id: app.id,
    name: app.name,
    description: app.description,
    categoryId: app.categoryId,
    iconImageId: app.iconImageId,
    summary: app.summary ?? null,
    developerName: app.developerName ?? null,
    githubStars: app.githubStars ?? null,
    categoryName: categoryName ?? null,
    uploaderUsername: uploaderUsername ?? null,
    downloads: app.downloads ?? 0,
    createdAt: app.createdAt,
});
