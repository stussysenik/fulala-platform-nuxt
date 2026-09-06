# Swan2 — Fulala POS Print Bridge

Android POS terminal (iMin Swan2) print bridge for the Fulala platform.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  :core  (pure Kotlin/JVM)                           │
│  cz.fulala.escpos.*                                 │
│  ├─ Model.kt         Order, OrderItem data classes  │
│  ├─ EscPos.kt        ESC/POS command constants      │
│  └─ TicketRenderer.kt  Order → ESC/POS bytes       │
│                                                     │
│  Zero Android dependencies. Runs on any JVM.        │
│  Unit-tested: 36 tests, all green.                  │
└──────────────────────────┬──────────────────────────┘
                           │ implementation(project(":core"))
┌──────────────────────────┴──────────────────────────┐
│  :android  (Android app)                            │
│  cz.fulala.swan2.*                                  │
│  ├─ MainActivity.kt  WebView host + JS bridge       │
│  ├─ PrintBridge.kt   @JavascriptInterface           │
│  └─ UsbPrinter.kt    USB Host → thermal printer     │
│                                                     │
│  Loads the Nuxt web app in a WebView. Web JS calls  │
│  AndroidBridge.printTicket(json) → USB → printer.   │
└─────────────────────────────────────────────────────┘
```

## Build & Test

### Core (any Unix box with JDK 17+)
```bash
cd swan2/core
kotlinc src/main/kotlin -d core.jar
# Tests need JUnit 5 platform — see test-runner.sh
```

### Android (needs Android SDK)
```bash
cd swan2
./gradlew :android:assembleDebug
# APK → android/app/build/outputs/apk/debug/app-debug.apk
```

## Web Bridge API

The web app calls these methods on `AndroidBridge`:

| Method | Args | Returns |
|--------|------|---------|
| `printTicket(json)` | Order JSON string | `"ok"` / `"no-printer"` / `"error: ..."` |
| `printRaw(base64)` | Base64-encoded ESC/POS bytes | `"ok"` / `"no-printer"` |
| `getStatus()` | — | `"ready"` / `"no-printer"` |
| `getPrinterName()` | — | Human-readable name |

### Order JSON shape
```json
{
  "orderId": "ORD-1234",
  "tableName": "Garden · 4",
  "time": "2026-01-15 14:32",
  "items": [
    { "name": "Pork Dumplings", "qty": 2, "price": 145.0 },
    { "name": "Hot & Sour Soup", "qty": 1, "price": 85.0 }
  ],
  "currency": "Kč",
  "note": "No peanuts please"
}
```

## Size budget

- `:core` JAR: ~10 KB
- `:android` APK target: < 5 MB (WebView + minimal AndroidX)
- Hard limit: 30 MB (project requirement)
