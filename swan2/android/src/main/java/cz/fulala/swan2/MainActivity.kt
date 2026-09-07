package cz.fulala.swan2

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import cz.fulala.escpos.Order
import cz.fulala.escpos.OrderItem
import cz.fulala.escpos.TicketRenderer
import org.json.JSONObject

/**
 * Fulala Swan2 host — single-activity WebView wrapper. Loads the Nuxt web app
 * and exposes an `AndroidBridge` JavaScript interface so the web layer can
 * print tickets through the USB thermal printer.
 *
 * All ESC/POS rendering happens in :core (pure Kotlin). This class only
 * handles Android-specific plumbing: WebView setup, USB I/O, JS bridge.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var printer: UsbPrinter

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        printer = UsbPrinter(this)

        webView = findViewById(R.id.webView)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.settings.loadWithOverviewMode = true
        webView.settings.useWideViewPort = true
        webView.settings.builtInZoomControls = false

        // Expose the native bridge to JavaScript
        webView.addJavascriptInterface(PrintBridge(printer), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                printer.autoConnect()
            }
        }
        webView.webChromeClient = WebChromeClient()

        val appUrl = intent.getStringExtra("APP_URL")
            ?: "https://fulala-platform-nuxt.vercel.app"
        webView.loadUrl(appUrl)
    }

    override fun onDestroy() {
        printer.disconnect()
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}

/**
 * JavaScript interface — every @JavascriptInterface method is callable from
 * the web app as `AndroidBridge.methodName(args)`.
 */
class PrintBridge(private val printer: UsbPrinter) {

    /**
     * Print an order ticket from structured JSON.
     * JSON shape matches cz.fulala.escpos.Order:
     *   { "orderId": "ORD-1", "tableName": "Garden", "items": [
     *       { "name": "Dumplings", "qty": 2, "price": 145.0, "department": "kitchen" } ],
     *     "total": 290.0, "currency": "Kč", "note": "", "time": "..." }
     */
    @JavascriptInterface
    fun printTicket(orderJson: String): String {
        return try {
            val order = parseOrder(orderJson)
            val bytes = TicketRenderer.render(order, TicketRenderer.TicketType.RECEIPT)
            if (printer.printBytes(bytes)) "ok" else "no-printer"
        } catch (e: Exception) {
            "error: ${e.message}"
        }
    }

    /**
     * Print a department-specific ticket (kitchen / drinks / receipt).
     * type: "kitchen" | "drinks" | "receipt"
     */
    @JavascriptInterface
    fun printTicketByType(orderJson: String, type: String): String {
        return try {
            val order = parseOrder(orderJson)
            val ticketType = when (type) {
                "kitchen" -> TicketRenderer.TicketType.KITCHEN
                "drinks" -> TicketRenderer.TicketType.DRINKS
                else -> TicketRenderer.TicketType.RECEIPT
            }
            val bytes = TicketRenderer.render(order, ticketType)
            if (printer.printBytes(bytes)) "ok" else "no-printer"
        } catch (e: Exception) {
            "error: ${e.message}"
        }
    }

    /** Send pre-rendered ESC/POS bytes (base64-encoded) straight to the printer. */
    @JavascriptInterface
    fun printRaw(base64Bytes: String): String {
        return try {
            val bytes = android.util.Base64.decode(base64Bytes, android.util.Base64.DEFAULT)
            if (printer.printBytes(bytes)) "ok" else "no-printer"
        } catch (e: Exception) {
            "error: ${e.message}"
        }
    }

    /** "ready" | "no-printer" */
    @JavascriptInterface
    fun getStatus(): String = printer.status()

    /** Human-readable printer name, or "Not connected". */
    @JavascriptInterface
    fun getPrinterName(): String = printer.deviceName()

    private fun parseOrder(json: String): Order {
        val obj = JSONObject(json)
        val itemsArr = obj.optJSONArray("items")
        val items = mutableListOf<OrderItem>()
        if (itemsArr != null) {
            for (i in 0 until itemsArr.length()) {
                val item = itemsArr.getJSONObject(i)
                items.add(
                    OrderItem(
                        name = item.optString("name", "Item"),
                        qty = item.optInt("qty", 1),
                        price = item.optDouble("price", 0.0),
                        department = item.optString("department", "kitchen"),
                    )
                )
            }
        }
        return Order(
            orderId = obj.optString("orderId", ""),
            tableName = obj.optString("tableName", ""),
            items = items,
            currency = obj.optString("currency", "Kč"),
            note = obj.optString("note", ""),
            time = obj.optString("time", ""),
        )
    }
}
