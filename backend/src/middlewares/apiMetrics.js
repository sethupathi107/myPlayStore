// In-memory API metrics: per-endpoint counts, outcomes and latency, plus a per-second timeline
// for the last 5 minutes. Served publicly (rate-limited per IP) by GET /v1/metrics.
// shortcut: lives in process memory (resets on restart, per instance); move to Redis/Prometheus if you scale out.

const WINDOW_S = 300;
const SAMPLE = 200; // recent durations kept per endpoint for p95
const startedAt = Date.now();
const endpoints = new Map();
const timeline = new Map(); // second -> { requests, errors }

const ID = /\/(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+)(?=\/|$)/gi;

const MOUNTS = ["/v1/app", "/v1/images", "/v1/category", "/v1/reviews", "/v1/admin", "/v1/sign", "/v1/metrics", "/healthz", "/queues"];

function routeKey(req) {
    if (req.route?.path) return `${req.method} ${`${req.baseUrl || ""}${req.route.path === "/" ? "" : req.route.path}`.replace(ID, "/:id") || "/"}`;
    // Not routed (401/404/429 before a handler): group by area. The public monitor shows these keys, so a path
    // someone typed must never become a row (that would let anyone write text there and grow this map forever).
    const mount = MOUNTS.find((m) => req.originalUrl.startsWith(m));
    return `${req.method} ${mount ? `${mount}/*` : "(unknown path)"}`;
}

export function apiMetrics(req, res, next) {
    if (req.path === "/v1/metrics") return next(); // the monitor's own polling
    const start = process.hrtime.bigint();
    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        const key = routeKey(req);
        const s = res.statusCode;
        let e = endpoints.get(key);
        if (!e) endpoints.set(key, (e = { count: 0, ok: 0, clientErrors: 0, serverErrors: 0, rateLimited: 0, totalMs: 0, maxMs: 0, recent: [], lastAt: 0, lastStatus: 0, seconds: new Map() }));
        e.count++;
        if (s < 400) e.ok++;
        else if (s >= 500) e.serverErrors++;
        else e.clientErrors++;
        if (s === 429) e.rateLimited++;
        e.totalMs += ms;
        e.maxMs = Math.max(e.maxMs, ms);
        e.recent.push(ms);
        if (e.recent.length > SAMPLE) e.recent.shift();
        e.lastAt = Date.now();
        e.lastStatus = s;

        const sec = Math.floor(Date.now() / 1000);
        for (const map of [timeline, e.seconds]) { // overall + this endpoint
            const t = map.get(sec) || { requests: 0, errors: 0 };
            t.requests++;
            if (s >= 400) t.errors++;
            map.set(sec, t);
            for (const old of map.keys()) if (old < sec - WINDOW_S) map.delete(old);
            else break;
        }
    });
    next();
}

const p95 = (values) => {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
};
const round = (n) => Math.round(n * 10) / 10;

export function metricsSnapshot() {
    const now = Math.floor(Date.now() / 1000);
    const minute = (map) => {
        const points = [];
        for (let sec = now - 59; sec <= now; sec++) points.push({ t: sec * 1000, ...(map.get(sec) || { requests: 0, errors: 0 }) });
        return points;
    };
    const series = minute(timeline);
    let lastMinute = 0, lastMinuteErrors = 0;
    for (const p of series) { lastMinute += p.requests; lastMinuteErrors += p.errors; }

    const list = [...endpoints].map(([endpoint, e]) => ({
        endpoint,
        count: e.count,
        ok: e.ok,
        clientErrors: e.clientErrors,
        serverErrors: e.serverErrors,
        rateLimited: e.rateLimited,
        errorRate: round(((e.clientErrors + e.serverErrors) / e.count) * 100),
        avgMs: round(e.totalMs / e.count),
        p95Ms: round(p95(e.recent)),
        maxMs: round(e.maxMs),
        lastAt: e.lastAt,
        lastStatus: e.lastStatus,
        series: minute(e.seconds),
    })).sort((a, b) => b.count - a.count);

    const totals = list.reduce((t, e) => ({
        requests: t.requests + e.count, ok: t.ok + e.ok, clientErrors: t.clientErrors + e.clientErrors,
        serverErrors: t.serverErrors + e.serverErrors, rateLimited: t.rateLimited + e.rateLimited,
    }), { requests: 0, ok: 0, clientErrors: 0, serverErrors: 0, rateLimited: 0 });

    return {
        startedAt, uptimeS: Math.round((Date.now() - startedAt) / 1000),
        totals: { ...totals, lastMinute, lastMinuteErrors, perSecond: round(lastMinute / 60) },
        series, endpoints: list,
    };
}
