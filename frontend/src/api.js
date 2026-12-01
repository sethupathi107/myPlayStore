import axios from "axios";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/v1" });
export const AUTH_EVENT = "hommer:auth";
export const getAccessToken = () => localStorage.getItem("accessToken");
export const getRefreshToken = () => localStorage.getItem("refreshToken");

export function saveTokens({ accessToken, refreshToken }) {
  if (accessToken) localStorage.setItem("accessToken", accessToken);
  if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
}

export function clearTokens() {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function decodeToken(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function authHeaders(multipart) {
  const token = getAccessToken();
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(multipart ? { "Content-Type": "multipart/form-data" } : {}) };
}

async function withAuth(makeRequest) {
  try {
    return await withRateLimitRetry(makeRequest);
  } catch (error) {
    if (error.response?.status !== 401) throw error;
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw error;
    try {
      const { data } = await api.post("/sign/refresh-token", { refreshToken });
      saveTokens({ accessToken: data.accessToken });
    } catch {
      clearTokens();
      throw error;
    }
    return withRateLimitRetry(makeRequest);
  }
}

async function withRateLimitRetry(makeRequest) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await makeRequest();
    } catch (error) {
      if (error.response?.status !== 429 || attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 700 * (attempt + 1)));
    }
  }
}

const dataOf = (r) => r.data;
const get = (url, params) => withAuth(() => api.get(url, { params, headers: authHeaders() }).then(dataOf));
const del = (url, data) => withAuth(() => api.delete(url, { data, headers: authHeaders() }).then(dataOf));
const send = (method, url, body, multipart) => withAuth(() => api[method](url, body, { headers: authHeaders(multipart) }).then(dataOf));
const getFile = (url, params, fallback, config) =>
  withAuth(async () => {
    const response = await api.get(url, { params, headers: authHeaders(), responseType: "blob", ...config });
    return { blob: response.data, filename: filenameFromHeader(response) || fallback };
  });

export function errorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.errors?.[0]?.message ||
    (error?.response?.status >= 500 ? "Something went wrong on our side. Please try again in a moment." : null) ||
    (error && !error.response && error.request ? "Can't reach hommer right now. Check your connection and try again." : null) ||
    error?.message ||
    "Something went wrong"
  );
}

export const authApi = {
  signup: (name, email, password) => api.post("/sign/signup", { name, email, password }).then(dataOf),
  signin: (email, password) => api.post("/sign/signin", { email, password }).then(dataOf),
  logout: (refreshToken) => api.post("/sign/logout", { refreshToken }).then(dataOf),
  logoutAll: (refreshToken) => send("post", "/sign/logout-all", { refreshToken }),
  forgotPassword: (email) => api.post("/sign/forgot-password", { email }).then(dataOf),
  resetPassword: (resetToken, newPassword) => api.post("/sign/reset-password", { resetToken, newPassword }).then(dataOf),
  deleteAccount: (password) => del("/sign/delete-account", { password }),
  changePassword: (currentPassword, newPassword) => send("patch", "/sign/change-password", { currentPassword, newPassword }),
};

export const appsApi = {
  list: (page = 1, limit = 20, extra = {}) => get("/app/", { page, limit, ...extra }),
  hot: (limit = 10) => get("/app/hot", { limit }),
  trending: (days = 7, limit = 10) => get("/app/trending", { days, limit }),
  getById: (applicationId) => get("/app/id", { applicationId }),
  create: (formData) => send("post", "/app/", formData, true),
  update: (formData) => send("put", "/app/", formData, true),
  remove: (applicationId) => del("/app/", { applicationId }),
  download: (applicationId, { onProgress } = {}) =>
    getFile("/app/download", { applicationId }, undefined, {
      onDownloadProgress: onProgress ? (event) => event.total && onProgress(event.loaded / event.total) : undefined,
    }),
};

export async function installApp(app, { onProgress } = {}) {
  let result;
  try {
    result = await appsApi.download(app.id, { onProgress });
  } catch (error) {
    const data = error?.response?.data;
    if (data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await data.text());
      } catch {
      }
    }
    throw error;
  }
  const { blob, filename } = result;
  if (blob?.type?.includes("application/json")) {
    const data = JSON.parse(await blob.text());
    if (data?.external && data.url) {
      window.open(data.url, "_blank", "noopener");
      return { external: true, url: data.url };
    }
    throw new Error(data?.message || "This app has no downloadable file yet");
  }
  const name = filename || `${app.name || "app"}.apk`;
  saveBlobAsFile(blob, name);
  return { external: false, filename: name };
}

export function latestReleaseUrl(app) {
  return app?.sourceUrl && /github\.com\//i.test(app.sourceUrl) ? `${app.sourceUrl.replace(/\/+$/, "")}/releases/latest` : null;
}

const imageObjectUrlCache = new Map();
let imageRequestStarts = [];
async function imageRequestSlot() {
  for (;;) {
    const now = Date.now();
    imageRequestStarts = imageRequestStarts.filter((t) => now - t < 1000);
    if (imageRequestStarts.length < 35) {
      imageRequestStarts.push(now);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 - (now - imageRequestStarts[0]) + 10));
  }
}

export const imagesApi = {
  list: (applicationId) => get("/images/", { applicationId }),
  upload: (applicationId, file, { isIcon = false } = {}) => {
    const formData = new FormData();
    formData.append("applicationId", applicationId);
    formData.append("image", file);
    if (isIcon) formData.append("isIcon", "true");
    return send("post", "/images/", formData, true);
  },
  remove: (applicationId, imageId) => del("/images/", { applicationId, imageId }),
  getObjectUrl: (applicationId, imageId) => {
    if (imageObjectUrlCache.has(imageId)) return imageObjectUrlCache.get(imageId);
    const promise = withAuth(async () => {
      await imageRequestSlot();
      const response = await api.get("/images/appImage", { params: { applicationId, imageId }, headers: authHeaders(), responseType: "blob" });
      return URL.createObjectURL(response.data);
    }).catch((err) => {
      imageObjectUrlCache.delete(imageId);
      throw err;
    });
    imageObjectUrlCache.set(imageId, promise);
    return promise;
  },
};

export const githubApi = { preview: (url) => get("/app/github-preview", { url }) };

export const reviewsApi = {
  list: (applicationId, page = 1, limit = 10) => get("/reviews", { applicationId, page, limit }),
  save: (applicationId, rating, body) => send("put", "/reviews", { applicationId, rating, body: body || null }),
  remove: (reviewId) => del("/reviews", { reviewId }),
};

export const categoriesApi = {
  list: () => get("/category/"),
  create: (name) => send("post", "/category/", { name }),
  remove: (id) => del("/category/", { id }),
};

export const monitorApi = { metrics: () => get("/metrics") };

export const adminApi = {
  activity: () => get("/admin/activity"),
  logs: (limit = 100) => get("/admin/logs", { limit }),
  exportLogsCsv: (params) => getFile("/admin/logs/export", params, "logs.csv"),
  downloadsHistory: (params) => get("/admin/downloads-history", params),
  appsByCategory: () => get("/admin/apps-by-category"),
  downloadsByCategory: () => get("/admin/downloads-by-category"),
  requestDownloadsExport: (params) => send("post", "/admin/export/downloads", params),
  getExportJob: (jobId) => get(`/admin/export/jobs/${jobId}`),
  downloadExportJob: (jobId) => getFile(`/admin/export/jobs/${jobId}/download`, undefined, `export-${jobId}.csv.gz`),
  downloadsExportSync: (params) => getFile("/admin/export/downloads-sync", params, "downloads.csv.gz"),
};

function filenameFromHeader(response) {
  const header = response.headers?.["content-disposition"];
  return header ? /filename="?([^"]+)"?/i.exec(header)?.[1] : undefined;
}

export function saveBlobAsFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "download";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
