import { Router } from "express";
import { QueryTypes } from "@sequelize/core";
import sequelize, { Application, Review, User } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { handle, forbid } from "../utils/http.js";
import v from "../utils/validators.js";

const withUser = () => ({ include: [{ model: User, as: "user", attributes: ["id", "username"] }] }); // fresh per query: Sequelize annotates include objects
const toJSON = (review) => ({
    id: review.id,
    applicationId: review.applicationId,
    rating: review.rating,
    body: review.body,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    user: review.user ? { id: review.user.id, username: review.user.username } : undefined,
});

// GET /?applicationId=&page=&limit= -> { count, average, histogram: {1..5}, mine, total, page, limit, results }
const listReviews = handle(async (req, res) => {
    const { applicationId } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const [stats, mine, { rows, count }] = await Promise.all([
        sequelize.query(`SELECT rating, COUNT(*)::int AS n FROM "Reviews" WHERE "applicationId" = :applicationId GROUP BY rating`, { replacements: { applicationId }, type: QueryTypes.SELECT }),
        Review.findOne({ where: { applicationId, userId: req.user.id }, ...withUser() }),
        Review.findAndCountAll({ where: { applicationId }, ...withUser(), order: [["updatedAt", "DESC"]], limit, offset: (page - 1) * limit }),
    ]);
    const histogram = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const { rating, n } of stats) {
        histogram[rating] = n;
        sum += rating * n;
    }
    const total = Object.values(histogram).reduce((a, b) => a + b, 0);
    res.json({
        count: total,
        average: total ? Math.round((sum / total) * 10) / 10 : null,
        histogram,
        mine: mine ? toJSON(mine) : null,
        total: count,
        page,
        limit,
        results: rows.map(toJSON),
    });
});

// PUT / { applicationId, rating, body? } - create or update the caller's review (not on their own app).
const upsertReview = handle(async (req, res) => {
    const { applicationId, rating } = req.body;
    const body = req.body.body?.trim() || null;
    const app = await Application.findByPk(applicationId);
    if (!app) return res.status(404).json({ message: "App not found" });
    if (app.userId === req.user.id) return res.status(403).json({ message: "You can't review your own app" });
    let review = await Review.findOne({ where: { applicationId, userId: req.user.id } });
    const created = !review;
    review = created ? await Review.create({ applicationId, userId: req.user.id, rating, body }) : await review.update({ rating, body });
    logger.info(`User ${req.user.id} ${created ? "reviewed" : "updated their review of"} app ${applicationId} (${rating}/5)`);
    res.status(created ? 201 : 200).json(toJSON(await Review.findByPk(review.id, withUser())));
});

// DELETE / { reviewId } - the author or an admin.
const deleteReview = handle(async (req, res) => {
    const review = await Review.findByPk(req.body.reviewId);
    if (!review) return res.status(404).json({ message: "Review not found" });
    if (forbid(req, res, review, "delete", "review", "delete")) return;
    await review.destroy();
    logger.info(`User ${req.user.id} deleted review ${review.id} on app ${review.applicationId}`);
    res.json({ message: "Review deleted" });
});

export default Router()
    .get("/", v.listReviews, listReviews)
    .put("/", v.upsertReview, upsertReview)
    .delete("/", v.deleteReview, deleteReview);
