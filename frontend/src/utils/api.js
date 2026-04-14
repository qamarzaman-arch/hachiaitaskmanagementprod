import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: { "Content-Type": "application/json" },
});

// ── Simple in-memory GET cache (30 second TTL) ──────────────────────
const _cache = new Map();
const CACHE_TTL = 30_000;

const cacheKey = (config) =>
  config.url + (config.params ? "?" + new URLSearchParams(config.params).toString() : "");

api.interceptors.request.use((config) => {
  if (config.skipAuth) return config;
  const token = localStorage.getItem("hachiai_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;

  // Serve from cache for GET requests (unless explicitly bypassed)
  if (config.method === "get" && !config.noCache) {
    const key = cacheKey(config);
    const hit = _cache.get(key);
    if (hit && Date.now() - hit.ts < CACHE_TTL) {
      // Return cached response via a custom adapter
      config.adapter = () => Promise.resolve(hit.response);
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    // Populate cache for GET responses
    if (res.config.method === "get" && !res.config.noCache && !res.config.adapter) {
      const key = cacheKey(res.config);
      _cache.set(key, { ts: Date.now(), response: res });
    }
    return res;
  },
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("hachiai_token");
      localStorage.removeItem("hachiai_user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Call this after any mutation (POST/PUT/DELETE) to bust relevant caches
export const bustCache = (...prefixes) => {
  for (const [key] of _cache) {
    if (!prefixes.length || prefixes.some((p) => key.includes(p))) {
      _cache.delete(key);
    }
  }
};

export default api;
