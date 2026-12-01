// npm run reindex:apps - bulk (re)index every app from Postgres into OpenSearch.
import { Application, Category, User } from "../sequelize/config/database.js";
import { opensearch, APPLICATIONS_INDEX, ensureApplicationsIndex, indexDocument } from "./opensearch.js";

await ensureApplicationsIndex();
const apps = await Application.findAll({
    include: [{ model: Category, as: "category", attributes: ["name"] }, { model: User, as: "user", attributes: ["username"] }],
});
if (apps.length === 0) {
    console.log("No apps to index.");
    process.exit(0);
}
const body = apps.flatMap((app) => [{ index: { _index: APPLICATIONS_INDEX, _id: app.id } }, indexDocument(app, app.category?.name, app.user?.username)]);
const failed = (await opensearch.bulk({ body, refresh: true })).body.items.filter((i) => i.index?.error);
console.log(`Indexed ${apps.length - failed.length}/${apps.length} apps.`);
if (failed.length) console.error(failed.map((f) => f.index.error));
process.exit(failed.length ? 1 : 0);
