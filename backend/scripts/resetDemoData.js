// npm run reset:demo-data - irreversibly deletes all apps, installs, images, categories, export jobs, sessions, logs
// and non-admin users (admins are kept), after you type the database host to confirm.
import readline from "node:readline/promises";
import sequelize from "../src/sequelize/config/database.js";

const host = new URL(process.env.DATABASE_URL).hostname;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question(`This permanently deletes all apps and non-admin users on ${host}.\nType the host name to continue: `);
rl.close();
if (answer.trim() !== host) {
    console.log("Host did not match - nothing deleted.");
    process.exit(1);
}

await sequelize.transaction(async (transaction) => {
    const run = (sql) => sequelize.query(sql, { transaction });
    // Applications.iconImageId -> Images and Images -> Applications reference each other.
    await run(`UPDATE "Applications" SET "iconImageId" = NULL`);
    for (const table of ["Installeds", "Images", "Applications", "Categories", "ExportJobs", "Logs"]) {
        await run(`DELETE FROM "${table}"`);
    }
    await run(`DELETE FROM "Sessions" WHERE "userId" IN (SELECT id FROM "Users" WHERE role <> 'admin')`);
    await run(`DELETE FROM "Users" WHERE role <> 'admin'`);
});

const [[{ admins }]] = await sequelize.query(`SELECT COUNT(*)::int AS admins FROM "Users"`);
console.log(`Demo data removed. ${admins} admin account(s) kept. Rebuild search with: npm run reset:index`);
await sequelize.close();
process.exit(0);
