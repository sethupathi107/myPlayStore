import { Sequelize, Model, DataTypes } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { logger } from "../../utils/logger.js";

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Run with --env-file=.env or export it before starting the app.");
}

// Sequelize v7 rejects libpq-only URL params that Neon adds (sslmode, channel_binding); map sslmode to its own ssl flag.
const dbUrl = new URL(process.env.DATABASE_URL);
const sslmode = dbUrl.searchParams.get("sslmode");
if (sslmode && sslmode !== "disable") dbUrl.searchParams.set("ssl", "true");
dbUrl.searchParams.delete("sslmode");
dbUrl.searchParams.delete("channel_binding");

const sequelize = new Sequelize({
    dialect: PostgresDialect,
    url: dbUrl.toString(),
    logging: process.env.NODE_ENV === "production" ? false : (sql) => logger.info(sql),
});

const { UUID, UUIDV4, STRING, TEXT, DATE, INTEGER, BIGINT } = DataTypes;
const id = (unique = true) => ({ type: UUID, defaultValue: UUIDV4, allowNull: false, primaryKey: true, ...(unique && { unique }) });
const ref = (model, validate = true) => ({ type: UUID, allowNull: false, references: { model, key: "id" }, ...(validate && { validate: { notEmpty: true } }) });
const define = (modelName, attributes, options) => {
    const M = class extends Model {};
    Object.defineProperty(M, "name", { value: modelName });
    return M.init(attributes, { sequelize, modelName, timestamps: true, ...options });
};
const optional = (type) => ({ type, allowNull: true });

const User = define("User", {
    id: id(false),
    username: { type: STRING, allowNull: false, validate: { notEmpty: true, len: [2, 50] } },
    email: { type: STRING, allowNull: false, unique: true, validate: { isEmail: true, notEmpty: true } },
    password: { type: STRING, allowNull: false, validate: { notEmpty: true, len: [60, 60] } },
    role: { type: STRING, allowNull: false, defaultValue: "user", validate: { isIn: [["user", "admin"]] } },
});
const Logs = define("Logs", { id: id(), message: { type: TEXT, allowNull: false } }, { updatedAt: false });
const Category = define("Category", { id: id(), name: { type: STRING, allowNull: false, unique: true, validate: { notEmpty: true, len: [2, 20] } } });
const Application = define("Application", {
    id: id(),
    userId: ref(User),
    categoryId: ref(Category),
    name: { type: STRING, allowNull: false, validate: { notEmpty: true, len: [2, 150] } },
    description: { type: TEXT, allowNull: false, validate: { notEmpty: true, len: [2, 2000] } },
    applicationURL: { type: STRING, allowNull: false, validate: { notEmpty: true, len: [2, 50] } },
    iconImageId: optional(UUID),
    // store-listing fields (catalog apps); all optional
    summary: optional(STRING(200)),
    developerName: optional(STRING(150)),
    license: optional(STRING(60)),
    sourceUrl: optional(STRING(300)),
    website: optional(STRING(300)),
    version: optional(STRING(80)),
    releasedAt: optional(DATE),
    sizeBytes: optional(BIGINT),
    githubStars: optional(INTEGER),
    githubSyncedAt: optional(DATE),
});
const Installed = define("Installed", { id: id(), userId: ref(User), applicationId: ref(Application) });
const Session = define("Session", {
    id: id(),
    userId: ref(User),
    token: { type: STRING, allowNull: false, unique: true, validate: { notEmpty: true } },
    expireAt: optional(DATE),
});
const Image = define("Image", { id: id(), applicationId: ref(Application), filename: { type: STRING, allowNull: false, validate: { notEmpty: true } } });
const ExportJob = define("ExportJob", {
    id: id(false),
    userId: ref(User, false),
    type: { type: STRING, allowNull: false },
    status: { type: STRING, allowNull: false, defaultValue: "queued" },
    rangeLabel: optional(STRING),
    fromDate: { type: DATE, allowNull: false },
    toDate: { type: DATE, allowNull: false },
    filePath: optional(STRING),
    fileName: optional(STRING),
    rowCount: optional(INTEGER),
    errorMessage: optional(TEXT),
});
const Review = define("Review", {
    id: id(false),
    applicationId: ref(Application, false),
    userId: ref(User, false),
    rating: { type: INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
    body: { type: TEXT, allowNull: true, validate: { len: [0, 1000] } },
}, { indexes: [{ unique: true, fields: ["applicationId", "userId"] }] });

const fk = (name, onDelete = "CASCADE") => ({ name, onDelete, onUpdate: "CASCADE" });
User.hasMany(Application, { foreignKey: fk("userId"), as: "application" });
User.hasMany(Installed, { foreignKey: fk("userId"), as: "installed" });
Category.hasMany(Application, { foreignKey: fk("categoryId"), as: "apps" });
Application.belongsTo(Category, { foreignKey: fk("categoryId"), as: "category" });
Application.belongsTo(User, { foreignKey: fk("userId"), as: "user" });
Application.hasMany(Installed, { foreignKey: fk("applicationId"), as: "installed" });
Application.hasMany(Image, { foreignKey: fk("applicationId"), as: "images" });
Application.belongsTo(Image, { foreignKey: fk("iconImageId", "SET NULL"), as: "icon" });
Installed.belongsTo(User, { foreignKey: fk("userId"), as: "user" });
Installed.belongsTo(Application, { foreignKey: fk("applicationId"), as: "application" });
Image.belongsTo(Application, { foreignKey: fk("applicationId"), as: "application" });
ExportJob.belongsTo(User, { foreignKey: fk("userId"), as: "user" });
Review.belongsTo(User, { foreignKey: fk("userId"), as: "user" });
Review.belongsTo(Application, { foreignKey: fk("applicationId"), as: "application" });

// Row deletes cascade in application code too (hooks), inside the caller's transaction.
User.addHook("afterDestroy", async (user, { transaction }) => {
    for (const app of await Application.findAll({ where: { userId: user.id }, transaction })) await app.destroy({ transaction });
    await Installed.destroy({ where: { userId: user.id }, transaction });
    await Session.destroy({ where: { userId: user.id }, transaction });
});
Application.addHook("afterDestroy", async (app, { transaction }) => {
    await Image.destroy({ where: { applicationId: app.id }, transaction });
    await Installed.destroy({ where: { applicationId: app.id }, transaction });
});

try {
    await sequelize.authenticate();
} catch (error) {
    console.error("Unable to connect to the database:", error.message);
    process.exit(1);
}

export default sequelize;
export { User, Category, Application, Installed, Session, Image, Logs, ExportJob, Review };
