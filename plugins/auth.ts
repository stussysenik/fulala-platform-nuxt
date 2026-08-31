// ============================================================================
// Auth fetch interceptor — attaches the stored Bearer token to every client
// $fetch/useFetch request so guarded routes (/api/order/**, /api/board,
// /api/admin/**) authenticate. Without this, only login/logout/fetchMe (which
// set headers explicitly) would carry the token; client fetches to guarded
// routes would 401. Token is read per-request so login/logout take effect live.
// ============================================================================
export default defineNuxtPlugin(() => {
  globalThis.$fetch = $fetch.create({
    onRequest({ options }) {
      if (typeof window !== "undefined") {
        const token = window.localStorage.getItem("fulala_token");
        if (token) options.headers.set("Authorization", `Bearer ${token}`);
      }
    },
  });
});
