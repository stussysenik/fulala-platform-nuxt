// Dev-only: disable all caching so the WebView always gets fresh bundles.
// Prevents stale JS/CSS after HMR updates during Swan2 testing.
import { defineEventHandler } from 'h3'

export default defineEventHandler(event => {
  if (process.dev) {
    setHeader(event, 'Cache-Control', 'no-cache, no-store, must-revalidate')
    setHeader(event, 'Pragma', 'no-cache')
    setHeader(event, 'Expires', '0')
  }
})
