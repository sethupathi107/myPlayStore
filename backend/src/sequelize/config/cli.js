import { Umzug, SequelizeStorage } from "umzug";
import sequelize from "./database.js";

new Umzug({
    migrations: { glob: "src/sequelize/config/migrations/*.js" },
    context: sequelize,
    storage: new SequelizeStorage({ sequelize }),
    logger: console,
}).runAsCLI();
