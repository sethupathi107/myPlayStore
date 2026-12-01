import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import sequelize, { User, Session } from "../sequelize/config/database.js";
import { logger } from "../utils/logger.js";
import { mailQueue } from "../utils/redis.js";
import { auth, handle, rateLimiter } from "../utils/http.js";
import v from "../utils/validators.js";

const { JWT_SECRET, REFRESH_SECRET, RESET_SECRET, ACCESS_TOKEN_EXPIRY, REFRESH_TOKEN_EXPIRY, RESET_TOKEN_EXPIRY } = process.env;
const accessToken = ({ id, email, role }) => jwt.sign({ id, email, role }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });

// Issues an access + refresh token pair and stores the refresh token as a session.
async function startSession(user, transaction) {
    const refreshToken = jwt.sign({ id: user.id, email: user.email }, REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
    const expireAt = new Date();
    expireAt.setHours(expireAt.getHours() + 1);
    await Session.create({ userId: user.id, token: refreshToken, expireAt }, { transaction });
    return { accessToken: accessToken(user), refreshToken };
}

async function mail(name, to, subject, text) {
    try {
        await mailQueue.add(name, { to, subject, text });
    } catch (error) {
        logger.error("Failed to enqueue login email: ", error.message);
    }
}

// The user (and, with `withSession`, the stored session) behind a refresh token; sends the 401 itself.
async function fromRefreshToken(refreshToken, res, withSession) {
    const { email } = jwt.verify(refreshToken, REFRESH_SECRET);
    const user = await User.findOne({ where: { email } });
    if (!user) return void res.status(401).json({ message: "Invalid refresh token" });
    if (!withSession) return { user };
    const session = await Session.findOne({ where: { userId: user.id, token: refreshToken } });
    if (!session) return void res.status(401).json({ message: "token expired login again" });
    return { user, session };
}

const logged = (status, message) => (error, res) => {
    logger.error(error.stack || error.message);
    res.status(status).json({ message });
    return true;
};

const signin = handle(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: "Invalid email or password" });
    const tokens = await startSession(user);
    logger.info(`User ${user.id} signed in`);
    res.json({ message: "Sign in successful 1", ...tokens });
    await mail("login-notification", user.email, "New login detected", `Hi, you just logged in at ${new Date().toISOString()}. If this wasn't you, please secure your account.`);
});

const signup = handle(async (req, res) => {
    const { name, email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    // role is never taken from the request: signup only creates "user" accounts.
    const { user, tokens } = await sequelize.transaction(async (transaction) => {
        const user = await User.create({ username: name, email, password: hashedPassword, role: "user" }, { transaction });
        return { user, tokens: await startSession(user, transaction) };
    });
    const { password: _password, ...safeUser } = user.toJSON();
    logger.info(`User ${user.id} signed up`);
    res.status(201).json({ safeUser, message: "User registered successfully", ...tokens });
    await mail("signUp-notification", user.email, "New user", "Hi, this is just new user to the playstore world");
}, (error, res) => {
    logger.error(error.stack || error.message);
    // The pg unique-violation code lives on error.cause; only email is unique on Users.
    const duplicate = error.name === "SequelizeUniqueConstraintError" || error.cause?.code === "23505";
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? "Email already exists" : "Internal server error" });
    return true;
});

const refreshToken = handle(async (req, res) => {
    const found = await fromRefreshToken(req.body.refreshToken, res, true);
    if (found) res.json({ accessToken: accessToken(found.user) });
}, logged(403, "Invalid or expired refresh token"));

const logout = handle(async (req, res) => {
    const found = await fromRefreshToken(req.body.refreshToken, res, true);
    if (!found) return;
    await found.session.destroy();
    res.json({ message: "Logged out successfully" });
});

const logoutAll = handle(async (req, res) => {
    const found = await fromRefreshToken(req.body.refreshToken, res);
    if (!found) return;
    await Session.destroy({ where: { userId: found.user.id } });
    logger.info(`User ${found.user.id} logged out from all devices`);
    res.json({ message: "Logged out from all devices" });
}, (error, res) => res.status(403).json({ message: "Invalid or expired refresh token" }));

// Same answer whether or not the account exists, so this can't be used to find out who has one.
const FORGOT_REPLY = { message: "If an account exists for that email, a reset link is on its way." };
const forgotPassword = handle(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user) return res.json(FORGOT_REPLY);
    const resetToken = jwt.sign({ id: user.id, email }, RESET_SECRET, { expiresIn: RESET_TOKEN_EXPIRY });
    await Session.create({ userId: user.id, token: resetToken });
    logger.info(`User ${user.id} requested a password reset`);
    res.json(FORGOT_REPLY);
    await mail("login-notification", user.email, "password change request", `new password request at ${new Date().toISOString()} ${resetToken}`);
});

const resetPassword = handle(async (req, res) => {
    const { resetToken, newPassword } = req.body;
    const user = await User.findOne({ where: { email: jwt.verify(resetToken, RESET_SECRET).email } });
    if (!user || !(await Session.findOne({ where: { token: resetToken } }))) return res.status(403).json({ message: "Invalid or expired reset token" });
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await sequelize.transaction(async (transaction) => {
        user.password = hashedPassword;
        await user.save({ transaction });
        await Session.destroy({ where: { userId: user.id }, transaction });
    });
    logger.info(`User ${user.id} reset their password`);
    res.json({ message: "Password reset successful. Please sign in again" });
}, logged(403, "Invalid or expired reset token"));

// The signed-in user if `password` matches; otherwise sends the 404/401 itself.
async function checkPassword(req, res, password, wrongMessage) {
    const user = await User.findOne({ where: { id: req.user.id } });
    if (!user) return void res.status(404).json({ message: "User not found" });
    if (!(await bcrypt.compare(password, user.password))) return void res.status(401).json({ message: wrongMessage });
    return user;
}

const deleteAccount = handle(async (req, res) => {
    const user = await checkPassword(req, res, req.body.password, "Incorrect password");
    if (!user) return;
    await sequelize.transaction((transaction) => user.destroy({ transaction }));
    logger.info(`User ${user.id} deleted their account`);
    res.json({ message: "Account deleted successfully" });
});

// In-app password change (knows the current one); other sessions stay signed in.
const changePassword = handle(async (req, res) => {
    const user = await checkPassword(req, res, req.body.currentPassword, "Current password is incorrect");
    if (!user) return;
    user.password = await bcrypt.hash(req.body.newPassword, 10);
    await user.save();
    logger.info(`User ${user.id} changed their password`);
    res.json({ message: "Password changed successfully" });
});

// Sign-in/signup have no user yet, so they are throttled per IP (after validation, so typos don't use the quota).
const limit = rateLimiter({
    windowMs: Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS) || 60 * 1000,
    maxRequests: Number(process.env.RATE_LIMIT_AUTH_MAX) || 5,
    keyPrefix: "rate-limit:auth:",
    message: "Too many sign-in/signup attempts. Please try again in a minute.",
});
// Reset emails are also capped per address, so nobody can flood one inbox from many IPs.
const limitPerEmail = rateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 3,
    keyPrefix: "rate-limit:forgot:",
    keyGenerator: (req) => req.body.email,
    message: "Too many reset requests for this email. Please try again later.",
});

export default Router()
    .post("/signup", v.signup, limit, signup)
    .post("/signin", v.signin, limit, signin)
    .post("/refresh-token", v.refreshToken, refreshToken)
    .post("/logout", v.refreshToken, logout)
    .post("/logout-all", v.refreshToken, logoutAll)
    .post("/forgot-password", v.forgotPassword, limit, limitPerEmail, forgotPassword)
    .post("/reset-password", v.resetPassword, resetPassword)
    .delete("/delete-account", auth, v.deleteAccount, deleteAccount)
    .patch("/change-password", auth, v.changePassword, changePassword);
