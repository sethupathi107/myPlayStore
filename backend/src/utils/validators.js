import { body, query, validationResult } from "express-validator";
import { normalizeGithubRepo } from "./githubRepo.js";

function validate(req, res, next) {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    res.status(400).json({ message: "Validation failed", errors: errors.array().map((e) => ({ field: e.path, message: e.msg })) });
}
// Each validator is [...chains, validate], ready to drop into a route.
const v = (...chains) => [...chains, validate];
const uuid = (field, required, invalid, where = body) => where(field).notEmpty().withMessage(required).isUUID().withMessage(invalid);
const text = (field, label) => body(field).notEmpty().withMessage(`${label} is required`).isString().withMessage(`${label} must be a string`);
const password = (field) => text(field, field).isLength({ min: 6 }).withMessage(`${field} must be at least 6 characters long`);
const email = body("email").trim().notEmpty().withMessage("Email is required").isEmail().withMessage("Email must be a valid email address").normalizeEmail();
const positive = (field) => query(field).optional().isInt({ min: 1 }).withMessage(`${field} must be a positive integer`);
const appListing = [
    body("description").optional().isString().withMessage("Description must be a string").isLength({ max: 2000 }).withMessage("Description must be at most 2000 characters"),
    body("sourceUrl").optional({ values: "falsy" }).custom((value) => normalizeGithubRepo(value) !== null).withMessage("Enter a GitHub repository link like https://github.com/owner/repo"),
    body("summary").optional({ values: "falsy" }).isString().isLength({ max: 200 }).withMessage("Summary must be at most 200 characters"),
    body("website").optional({ values: "falsy" }).isLength({ max: 300 }).withMessage("Website link must be at most 300 characters")
        .isURL({ protocols: ["http", "https"], require_protocol: true }).withMessage("Website must be a full http(s):// link"),
];
const appId = uuid("applicationId", "App id is required", "App must be a valid UUID");
const imageAppId = uuid("applicationId", "App applicationId is required", "App must be a valid UUID");

export default {
    signup: v(body("name").trim().notEmpty().withMessage("Name is required").isLength({ min: 2, max: 100 }).withMessage("Name must be between 2 and 100 characters"), email, password("password")),
    signin: v(email, text("password", "Password")),
    refreshToken: v(text("refreshToken", "Refresh token")),
    forgotPassword: v(email),
    resetPassword: v(text("resetToken", "Reset token"), password("newPassword")),
    deleteAccount: v(password("password")),
    changePassword: v(text("currentPassword", "Current password"), password("newPassword")),

    listApps: v(positive("page"), positive("limit"), query("categoryId").optional().isUUID().withMessage("categoryId must be a valid UUID"),
        query("excludeId").optional().isUUID().withMessage("excludeId must be a valid UUID"),
        query("mine").optional().isIn(["true", "false", "1", "0"]).withMessage("mine must be true or false")),
    createApp: v(body("name").trim().notEmpty().withMessage("Name is required").isLength({ min: 1, max: 150 }).withMessage("Name must be between 1 and 150 characters"),
        body("categoryId").trim().notEmpty().withMessage("Category is required").isUUID().withMessage("categoryId must be a valid UUID"), ...appListing),
    updateApp: v(uuid("id", "App id is required", "App must be a valid UUID"), body("name").optional().trim().isLength({ min: 1, max: 150 }).withMessage("Name must be between 1 and 150 characters"),
        body("categoryId").optional().trim().isUUID().withMessage("categoryId must be a valid UUID"), ...appListing),
    appId: v(appId),

    appImages: v(imageAppId),
    deleteImage: v(imageAppId, uuid("imageId", "imageId is required", "imageId must be a valid UUID")),
    imageFile: v(imageAppId, uuid("imageId", "Image id is required", "Image id must be a valid UUID")),

    createCategory: v(body("name").trim().notEmpty().withMessage("Category name is required").isLength({ min: 1, max: 100 }).withMessage("Category name must be between 1 and 100 characters")),
    deleteCategory: v(uuid("id", "Category id is required", "Category id must be a valid UUID")),

    listReviews: v(uuid("applicationId", "applicationId is required", "applicationId must be a valid UUID", query), positive("page"),
        query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("limit must be between 1 and 50")),
    upsertReview: v(uuid("applicationId", "applicationId is required", "applicationId must be a valid UUID"),
        body("rating").notEmpty().withMessage("rating is required").isInt({ min: 1, max: 5 }).withMessage("rating must be a whole number from 1 to 5").toInt(),
        body("body").optional({ values: "null" }).isString().withMessage("body must be text").isLength({ max: 1000 }).withMessage("A review can be at most 1000 characters")),
    deleteReview: v(uuid("reviewId", "reviewId is required", "reviewId must be a valid UUID")),
};
