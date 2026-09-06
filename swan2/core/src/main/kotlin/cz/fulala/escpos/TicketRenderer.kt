package cz.fulala.escpos

/**
 * Renders an [Order] into ESC/POS bytes ready to send to a thermal printer.
 *
 * This is the core business logic — pure computation, no I/O, no Android.
 * Fully unit-testable: feed it an Order, assert on the output bytes.
 *
 * Layout (58mm paper, ~32 chars/line normal width):
 *   ┌──────────────────────────────┐
 *   │           FULALA             │  ← center, double-size
 *   │  ──────────────────────────  │
 *   │  ORD-1234  Garden · 4        │
 *   │  2026-01-15 14:32            │
 *   │  ──────────────────────────  │
 *   │  2x Pork Dumplings    290 Kč │
 *   │  1x Hot & Sour Soup   85 Kč  │
 *   │  ──────────────────────────  │
 *   │       TOTAL: 375 Kč          │  ← bold, double-size
 *   │       ** No peanuts **       │
 *   │        Thank you!            │  ← center
 *   │        fulala.cz             │
 *   └──────────────────────────────┘
 */
object TicketRenderer {

    /** Normal-width character count for 58mm paper. */
    const val LINE_WIDTH = 32

    /** Render a complete order ticket to ESC/POS bytes. */
    fun render(order: Order): ByteArray {
        val buf = mutableListOf<Byte>()

        buf.addAll(EscPos.init().toList())

        // ── Header ──────────────────────────────────────────────────
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("FULALA").toList())
        buf.addAll(EscPos.sizeNormal.toList())
        buf.addAll(EscPos.alignLeft.toList())

        buf.addAll(EscPos.text(separator()).toList())

        // ── Order info ──────────────────────────────────────────────
        buf.addAll(EscPos.text("${order.orderId}  ${order.tableName}").toList())
        if (order.time.isNotBlank()) {
            buf.addAll(EscPos.text(order.time).toList())
        }
        buf.addAll(EscPos.text(separator()).toList())

        // ── Items ───────────────────────────────────────────────────
        for (item in order.items) {
            buf.addAll(EscPos.text(formatItemLine(item, order.currency)).toList())
        }
        buf.addAll(EscPos.text(separator()).toList())

        // ── Total ───────────────────────────────────────────────────
        buf.addAll(EscPos.bold(true).toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("TOTAL: ${fmt(order.total)} ${order.currency}").toList())
        buf.addAll(EscPos.sizeNormal.toList())
        buf.addAll(EscPos.bold(false).toList())

        // ── Note ────────────────────────────────────────────────────
        if (order.note.isNotBlank()) {
            buf.addAll(EscPos.text("").toList())
            buf.addAll(EscPos.text("** ${order.note} **").toList())
        }

        // ── Footer ──────────────────────────────────────────────────
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.text("").toList())
        buf.addAll(EscPos.text("Thank you!").toList())
        buf.addAll(EscPos.text("fulala.cz").toList())
        buf.addAll(EscPos.alignLeft.toList())

        // ── Cut ─────────────────────────────────────────────────────
        buf.addAll(EscPos.feed(5).toList())
        buf.addAll(EscPos.cut(partial = true).toList())

        return buf.toByteArray()
    }

    /** Render a raw debug pattern (test page). */
    fun renderTestPage(): ByteArray {
        val buf = mutableListOf<Byte>()
        buf.addAll(EscPos.init().toList())
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("FULALA TEST").toList())
        buf.addAll(EscPos.sizeNormal.toList())
        buf.addAll(EscPos.text(separator()).toList())
        buf.addAll(EscPos.text("Printer is ready.").toList())
        buf.addAll(EscPos.text(separator()).toList())
        buf.addAll(EscPos.feed(5).toList())
        buf.addAll(EscPos.cut(partial = true).toList())
        return buf.toByteArray()
    }

    // --- private helpers -----------------------------------------------

    private fun separator(): String = "─".repeat(LINE_WIDTH)

    /** "2x Pork Dumplings    290 Kč" — qty×name left, price right-aligned. */
    private fun formatItemLine(item: OrderItem, currency: String): String {
        val qtyPart = if (item.qty > 1) "${item.qty}x " else ""
        val left = "$qtyPart${item.name}"
        val price = "${fmt(item.price * item.qty)} $currency"
        val spaces = LINE_WIDTH - left.length - price.length
        return if (spaces > 0) {
            left + " ".repeat(spaces) + price
        } else {
            // Name too long — put price on next line
            "$left\n${" ".repeat(LINE_WIDTH - price.length)}$price"
        }
    }

    /** Format a number: drop trailing .0 for whole numbers. */
    private fun fmt(value: Double): String =
        if (value == value.toLong().toDouble()) value.toLong().toString()
        else String.format("%.2f", value)
}
