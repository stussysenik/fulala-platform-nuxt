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

    /** Which items to include on a ticket. */
    enum class TicketType { KITCHEN, DRINKS, RECEIPT }

    /**
     * Render a department-filtered ticket.
     * KITCHEN → food items only (kitchen department)
     * DRINKS  → beverage items only (drinks department)
     * RECEIPT → all items + payment info (customer copy)
     */
    fun render(order: Order, type: TicketType): ByteArray {
        val filtered = when (type) {
            TicketType.KITCHEN -> order.items.filter { it.department == "kitchen" }
            TicketType.DRINKS -> order.items.filter { it.department == "drinks" }
            TicketType.RECEIPT -> order.items
        }
        return renderInternal(order, filtered, type)
    }

    /** Legacy overload — defaults to full receipt. */
    fun render(order: Order): ByteArray = render(order, TicketType.RECEIPT)

    private fun renderInternal(order: Order, items: List<OrderItem>, type: TicketType): ByteArray {
        val buf = mutableListOf<Byte>()

        buf.addAll(EscPos.init().toList())

        // ── Header ──────────────────────────────────────────────────
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("FULALA").toList())
        buf.addAll(EscPos.sizeNormal.toList())
        // Ticket type label
        val typeLabel = when (type) {
            TicketType.KITCHEN -> "KITCHEN"
            TicketType.DRINKS -> "DRINKS"
            TicketType.RECEIPT -> "RECEIPT"
        }
        buf.addAll(EscPos.text("[$typeLabel]").toList())
        buf.addAll(EscPos.alignLeft.toList())

        buf.addAll(EscPos.text(separator()).toList())

        // ── Order info ──────────────────────────────────────────────
        buf.addAll(EscPos.text("${order.orderId}  ${order.tableName}").toList())
        if (order.time.isNotBlank()) {
            buf.addAll(EscPos.text(order.time).toList())
        }
        buf.addAll(EscPos.text(separator()).toList())

        // ── Items (filtered by department) ──────────────────────────
        if (items.isEmpty()) {
            buf.addAll(EscPos.text("(no items)").toList())
        }
        for (item in items) {
            buf.addAll(EscPos.text(formatItemLine(item, order.currency)).toList())
        }
        buf.addAll(EscPos.text(separator()).toList())

        // ── Total (receipt shows full total, others show subtotal) ──
        val displayTotal = if (type == TicketType.RECEIPT) {
            order.total
        } else {
            items.sumOf { it.qty * it.price }
        }
        buf.addAll(EscPos.bold(true).toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("TOTAL: ${fmt(displayTotal)} ${order.currency}").toList())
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
        if (type == TicketType.RECEIPT) {
            buf.addAll(EscPos.text("Thank you!").toList())
            buf.addAll(EscPos.text("fulala.cz").toList())
        } else {
            buf.addAll(EscPos.text("— internal copy —").toList())
        }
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
