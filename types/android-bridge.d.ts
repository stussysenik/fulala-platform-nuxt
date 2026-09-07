// ============================================================================
// AndroidBridge — TypeScript declarations for the Swan2 WebView JS interface.
//
// In the Swan2 Android app, MainActivity adds a @JavascriptInterface called
// "AndroidBridge" via webView.addJavascriptInterface(bridge, "AndroidBridge").
//
// Every method on PrintBridge is callable from JS as AndroidBridge.methodName().
// This file declares those methods so TypeScript doesn't complain. In a normal
// browser, window.AndroidBridge is undefined — the usePrinter composable
// detects this and falls back to window.print().
// ============================================================================

export interface AndroidBridge {
  /** Print an order ticket from JSON. Returns "ok" | "no-printer" | "error: ..." */
  printTicket(orderJson: string): string
  /** Send pre-rendered ESC/POS bytes (base64) directly to the printer. */
  printRaw(base64Bytes: string): string
  /** "ready" | "no-printer" */
  getStatus(): string
  /** Human-readable printer name, or "Not connected". */
  getPrinterName(): string
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridge
  }
}

export {}
