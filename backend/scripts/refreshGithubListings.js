// npm run refresh:github - re-read every GitHub-linked app's repo now (the same refresh the API does lazily for
// app pages older than 6h): developer apps get license, stars and latest release; catalog apps only stars and release.
// Missing repos are reported, not changed. ~2 GitHub calls per app: set GITHUB_TOKEN for big catalogs. Reindex after.
import { Op } from "@sequelize/core";
import sequelize, { Application } from "../src/sequelize/config/database.js";
import { fetchRepoListing, normalizeGithubRepo, syncedFields } from "../src/utils/githubRepo.js";

const apps = await Application.findAll({ where: { applicationURL: { [Op.in]: ["github", "external"] } } });
const result = { updated: 0, missing: [], unavailable: 0 };

for (const app of apps) {
    const repo = normalizeGithubRepo(app.sourceUrl);
    const listing = repo ? await fetchRepoListing(repo) : { found: false };
    if (!listing.found) {
        result.missing.push(`${app.name} (${app.sourceUrl})`);
        continue;
    }
    if (listing.unavailable) {
        result.unavailable++;
        continue;
    }
    await app.update(syncedFields(app.applicationURL, listing));
    result.updated++;
}

console.log(`GitHub listings refreshed: ${JSON.stringify(result)} (${apps.length} GitHub-linked apps)`);
await sequelize.close();
process.exit(0);
