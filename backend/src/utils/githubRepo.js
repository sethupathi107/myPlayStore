import { logger } from "./logger.js";

// "https://github.com/Owner/repo", "github.com/owner/repo.git/", "http://www.github.com/o/r" ->
// { url: "https://github.com/Owner/repo", owner, name }; anything that isn't a GitHub repository URL -> null.
const REPO_URL = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/i;

export function normalizeGithubRepo(value) {
    const [, owner, name] = (typeof value === "string" && value.trim().match(REPO_URL)) || [];
    return owner && name !== "." && name !== ".." ? { url: `https://github.com/${owner}/${name}`, owner, name } : null;
}

// Fit a GitHub description into the 200-char summary column at a word boundary.
function clip(text, max) {
    const value = text?.trim();
    if (!value || value.length <= max) return value || null;
    const cut = value.slice(0, max - 1);
    const space = cut.lastIndexOf(" ");
    return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, "") + "…";
}

// After GitHub says the rate limit is used up, skip calls until it resets instead of hammering it.
let pausedUntil = 0;

async function getJson(path) {
    const headers = { Accept: "application/vnd.github+json", "User-Agent": "hommer-store" };
    // Optional: without a token GitHub allows 60 requests/hour per server IP.
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return null;
    if ((res.status === 403 || res.status === 429) && res.headers.get("x-ratelimit-remaining") === "0") {
        pausedUntil = Number(res.headers.get("x-ratelimit-reset")) * 1000 || Date.now() + 15 * 60 * 1000;
    }
    if (!res.ok) throw new Error(`GitHub API ${res.status} for ${path}`);
    return res.json();
}

// Real store-listing data for a public repo, the same fields the catalog carries.
// -> { found: false } when the repo doesn't exist or is private,
//    { found: true, unavailable: true } when GitHub can't be reached (publish anyway, without data),
//    { found: true, summary, website, license, githubStars, version, releasedAt, sizeBytes } otherwise.
export async function fetchRepoListing(repo) {
    if (Date.now() < pausedUntil) return { found: true, unavailable: true };
    try {
        const info = await getJson(`/repos/${repo.owner}/${repo.name}`);
        if (!info) return { found: false };
        const release = await getJson(`/repos/${repo.owner}/${repo.name}/releases/latest`).catch(() => null);
        const apks = (release?.assets || []).filter((asset) => asset.name?.toLowerCase().endsWith(".apk"));
        const license = info.license?.spdx_id;
        return {
            found: true,
            branch: info.default_branch,
            summary: clip(info.description, 200),
            website: info.homepage?.trim() || null,
            license: license && license !== "NOASSERTION" ? license : null,
            githubStars: info.stargazers_count ?? null,
            version: release?.tag_name ? release.tag_name.slice(0, 80) : null,
            releasedAt: release?.published_at || null,
            sizeBytes: apks.length ? Math.min(...apks.map((asset) => asset.size)) : null,
        };
    } catch (error) {
        logger.warn(`GitHub lookup for ${repo.url} failed: ${error.message}`);
        return { found: true, unavailable: true };
    }
}

// Columns to write after a successful lookup: the live numbers (stars, latest release). Developer
// apps also take the repo license; catalog apps ("external") keep their curated listing.
// The summary is chosen when publishing, so refreshes never overwrite it.
export function syncedFields(applicationURL, listing) {
    if (!listing?.found || listing.unavailable) return {};
    const { license, githubStars, version, releasedAt, sizeBytes } = listing;
    const live = { githubStars, version, releasedAt, sizeBytes, githubSyncedAt: new Date() };
    return applicationURL === "external" ? live : { license, ...live };
}

// Android projects publish their store listing in the repo (fastlane/metadata/android/<locale>
// or a Play Publisher listings/<locale> folder): title, descriptions, icon, phone screenshots.
const LOCALE = "(?:en-US|en-GB|en-us|en)";
const LISTING_ICON = [
    new RegExp(`(?:^|/)${LOCALE}/images/icon\\.(?:png|jpe?g|webp)$`),
    new RegExp(`(?:^|/)listings/${LOCALE}/graphics/icon/[^/]+\\.(?:png|jpe?g|webp)$`),
];
const IMAGE_FILE = /\.(?:png|jpe?g|webp)$/i;
const MAX_SCREENSHOTS = 8;

const rawUrl = (repo, branch, filePath) =>
    `https://raw.githubusercontent.com/${repo.owner}/${repo.name}/${encodeURIComponent(branch)}/${filePath.split("/").map(encodeURIComponent).join("/")}`;

// Only images inside this repo's own raw.githubusercontent.com tree may be imported or proxied.
export function isRepoImageUrl(url, repo) {
    if (typeof url !== "string" || url.length > 600 || !IMAGE_FILE.test(url.split("?")[0])) return false;
    const prefix = `https://raw.githubusercontent.com/${repo.owner}/${repo.name}/`.toLowerCase();
    return url.toLowerCase().startsWith(prefix) && !url.includes("..");
}

const rawText = (url) => fetch(url, { signal: AbortSignal.timeout(8000) })
    .then(async (res) => (res.ok ? (await res.text()).trim() || null : null))
    .catch(() => null);

// fastlane full_description.txt is often HTML: plain text with paragraphs and "• " bullets.
function toPlainText(text) {
    if (!text) return null;
    return text
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(?:p|h\d|ul|ol)>/gi, "\n\n")
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

// -> { title, summary, description, icon, screenshots[] } (any may be null/empty), or null when the
// repo has no store listing. Costs 1 GitHub API call (git tree); texts and images come from raw URLs.
export async function fetchRepoStoreListing(repo, branch) {
    if (Date.now() < pausedUntil) return null;
    try {
        const tree = await getJson(`/repos/${repo.owner}/${repo.name}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
        const paths = (tree?.tree || []).filter((t) => t.type === "blob").map((t) => t.path);
        const icon = paths.filter((p) => LISTING_ICON.some((re) => re.test(p))).sort((a, b) => a.length - b.length)[0];
        if (!icon) return null;
        const play = icon.includes("/graphics/icon/");
        const base = play ? icon.split("/graphics/icon/")[0] : icon.split("/images/")[0];
        const shotsDir = play ? `${base}/graphics/phone-screenshots/` : `${base}/images/phoneScreenshots/`;
        const screenshots = paths.filter((p) => p.startsWith(shotsDir) && IMAGE_FILE.test(p)).sort().slice(0, MAX_SCREENSHOTS);
        const read = (file) => (paths.includes(`${base}/${file}`) ? rawText(rawUrl(repo, branch, `${base}/${file}`)) : null);
        const [title, summary, description] = await Promise.all(["title.txt", ...(play ? ["short-description.txt", "full-description.txt"] : ["short_description.txt", "full_description.txt"])].map(read));
        return {
            title: title ? title.split("\n")[0].trim().slice(0, 150) : null,
            summary: clip(toPlainText(summary)?.split("\n")[0], 200),
            description: toPlainText(description)?.slice(0, 2000) || null,
            icon: rawUrl(repo, branch, icon),
            screenshots: screenshots.map((p) => rawUrl(repo, branch, p)),
        };
    } catch (error) {
        logger.warn(`Store-listing lookup for ${repo.url} failed: ${error.message}`);
        return null;
    }
}
