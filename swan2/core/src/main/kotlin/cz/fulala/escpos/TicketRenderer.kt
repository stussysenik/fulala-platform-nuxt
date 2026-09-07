package cz.fulala.escpos

/**
 * Renders an [Order] into ESC/POS bytes ready to send to a thermal printer.
 *
 * This is the core business logic — pure computation, no I/O, no Android.
 * Fully unit-testable: feed it an Order, assert on the output bytes.
 *
 * Two paper widths:
 *   80mm (48 chars normal) — customer fiscal receipt
 *   58mm (32 chars normal)  — kitchen/drink tickets
 *
 * Full fiscal layout (80mm customer receipt):
 *   ┌────────────────────────────────────────────────┐
 *   │            EURO-CONSUL, s.r.o.                 │  ← company name
 *   │   Kostečná 121/3, Staré Město, Praha 1        │  ← address
 *   │   IČO: 28167007                               │  ← fiscal IDs
 *   │   Neplátce DPH                                │  ← VAT status (if not registered)
 *   │  ────────────────────────────────────────────  │
 *   │   Order #12           2026-01-15 14:32        │
 *   │   Table: Garden       Channel: Walk-In        │
 *   │   Customer: Tereza N.                         │
 *   │  ────────────────────────────────────────────  │
 *   │   2× Har Gow with shrimp            358 Kč    │
 *   │      opts: Extra Egg                         │
 *   │   1× Passion Fruit (House-crafted)     89 Kč  │
 *   │  ────────────────────────────────────────────  │
 *   │   Subtotal                             447 Kč  │
 *   │   Tax (15%)                            70 Kč   │
 *   │   TOTAL                             517 Kč    │  ← bold, double
 *   │              ≈ €21.37                         │  ← dual-currency
 *   │   Payment: Hotovost                           │
 *   │  ────────────────────────────────────────────  │
 *   │        Děkujeme za návštevu!                  │  ← footer
 *   │        ABCD1234 · RECEIPT                     │  ← order ref
 *   └────────────────────────────────────────────────┘
 */
object TicketRenderer {

    /** Normal-width character counts. */
    const val WIDTH_80 = 48
    const val WIDTH_58 = 32

    /** Which items to include on a ticket. */
    enum class TicketType { KITCHEN, DRINKS, RECEIPT }

    /** Paper width target. */
    enum class PaperWidth(val chars: Int) { MM80(WIDTH_80), MM58(WIDTH_58) }

    /**
     * Render a department-specific fiscal ticket.
     * @param type KITCHEN / DRINKS / RECEIPT
     * @param paper MM80 (customer receipt) or MM58 (kitchen/drink tickets)
     */
    fun render(order: Order, type: TicketType, paper: PaperWidth = PaperWidth.MM80): ByteArray {
        val filtered = when (type) {
            TicketType.KITCHEN -> order.items.filter { it.department == "kitchen" || it.department == "both" }
            TicketType.DRINKS -> order.items.filter { it.department == "drinks" || it.department == "both" }
            TicketType.RECEIPT -> order.items
        }
        return renderInternal(order, filtered, type, paper.chars)
    }

    /** Legacy overload — defaults to full 80mm receipt. */
    fun render(order: Order): ByteArray = render(order, TicketType.RECEIPT, PaperWidth.MM80)

    private fun renderInternal(order: Order, items: List<OrderItem>, type: TicketType, width: Int): ByteArray {
        val buf = mutableListOf<Byte>()
        val isReceipt = type == TicketType.RECEIPT
        val labelWidth = if (width >= WIDTH_80) 16 else 12

        buf.addAll(EscPos.init().toList())
        buf.addAll(EscPos.codePagePC852().toList())

        // ── Business header (receipt only) ──────────────────────────
        if (isReceipt) {
            buf.addAll(EscPos.alignCenter.toList())
            buf.addAll(EscPos.bold(true).toList())
            val co = order.companyName.ifBlank { "FULALA" }
            buf.addAll(EscPos.text(co).toList())
            buf.addAll(EscPos.bold(false).toList())
            if (order.bizAddress.isNotBlank())
                buf.addAll(EscPos.text(order.bizAddress).toList())
            if (order.bizPhone.isNotBlank())
                buf.addAll(EscPos.text(order.bizPhone).toList())
            // Fiscal IDs
            val fiscalLine = buildString {
                if (order.ico.isNotBlank()) append("IČO: ${order.ico}")
                if (order.dic.isNotBlank()) append("  DIČ: ${order.dic}")
            }
            if (fiscalLine.isNotBlank())
                buf.addAll(EscPos.text(fiscalLine.trim()).toList())
            if (!order.vatRegistered)
                buf.addAll(EscPos.text("Neplátce DPH").toList())
            buf.addAll(EscPos.alignLeft.toList())
            buf.addAll(EscPos.text(separator(width)).toList())
        } else {
            // Kitchen / drinks ticket header
            buf.addAll(EscPos.alignCenter.toList())
            buf.addAll(EscPos.sizeDouble.toList())
            val typeLabel = when (type) {
                TicketType.KITCHEN -> "KITCHEN"
                TicketType.DRINKS -> "DRINKS"
                else -> "RECEIPT"
            }
            buf.addAll(EscPos.text("[$typeLabel]").toList())
            buf.addAll(EscPos.sizeNormal.toList())
            buf.addAll(EscPos.alignLeft.toList())
            buf.addAll(EscPos.text(separator(width)).toList())
        }

        // ── Order info ──────────────────────────────────────────────
        val orderNum = order.orderNumber.ifBlank { order.orderId.take(8).uppercase() }
        buf.addAll(EscPos.text("Order #$orderNum").toList())
        if (order.time.isNotBlank())
            buf.addAll(EscPos.text(order.time).toList())
        if (order.tableName.isNotBlank())
            buf.addAll(EscPos.text("Table: ${order.tableName}").toList())
        if (isReceipt && order.customerName.isNotBlank())
            buf.addAll(EscPos.text("Customer: ${order.customerName}").toList())
        if (isReceipt && order.channel.isNotBlank())
            buf.addAll(EscPos.text("Channel: ${order.channel}").toList())
        buf.addAll(EscPos.text(separator(width)).toList())

        // ── Items (filtered by department) ──────────────────────────
        if (items.isEmpty()) {
            buf.addAll(EscPos.text("(no items)").toList())
        }
        for (item in items) {
            buf.addAll(EscPos.text(formatItemLine(item, order.currency, width, labelWidth)).toList())
            // Options (indented)
            for (opt in item.options) {
                buf.addAll(EscPos.text("   + $opt").toList())
            }
            // Line note
            if (item.note.isNotBlank()) {
                buf.addAll(EscPos.text("   ** ${item.note} **").toList())
            }
        }
        buf.addAll(EscPos.text(separator(width)).toList())

        // ── Totals (receipt only) ───────────────────────────────────
        if (isReceipt) {
            val subtotal = if (order.subtotal > 0) order.subtotal else items.sumOf { it.qty * it.price }
            val tax = if (order.tax > 0) order.tax else Math.round(subtotal * 0.15 * 100.0) / 100.0
            val total = subtotal + tax
            buf.addAll(EscPos.text(formatLabeled("Subtotal", "${fmt(subtotal)} ${order.currency}", width)).toList())
            buf.addAll(EscPos.text(formatLabeled("Tax (15%)", "${fmt(tax)} ${order.currency}", width)).toList())
            buf.addAll(EscPos.text(separator(width)).toList())
            buf.addAll(EscPos.bold(true).toList())
            buf.addAll(EscPos.sizeDouble.toList())
            buf.addAll(EscPos.text("TOTAL: ${fmt(total)} ${order.currency}").toList())
            buf.addAll(EscPos.sizeNormal.toList())
            buf.addAll(EscPos.bold(false).toList())
            // Dual-currency
            if (order.exchangeRate > 0) {
                val eur = total / order.exchangeRate
                buf.addAll(EscPos.text("~ EUR ${String.format("%.2f", eur)}".padStart(width)).toList())
            }
            // Payment method
            if (order.paymentMethod.isNotBlank()) {
                buf.addAll(EscPos.text(separator(width)).toList())
                buf.addAll(EscPos.text("Payment: ${order.paymentMethod}").toList())
            }
        } else {
            // Kitchen / drinks ticket — subtotal only
            val deptTotal = items.sumOf { it.qty * it.price }
            buf.addAll(EscPos.bold(true).toList())
            buf.addAll(EscPos.sizeDouble.toList())
            buf.addAll(EscPos.text("TOTAL: ${fmt(deptTotal)} ${order.currency}").toList())
            buf.addAll(EscPos.sizeNormal.toList())
            buf.addAll(EscPos.bold(false).toList())
        }

        // ── Note ────────────────────────────────────────────────────
        if (order.note.isNotBlank()) {
            buf.addAll(EscPos.text("").toList())
            buf.addAll(EscPos.text("** ${order.note} **").toList())
        }

        // ── Footer ──────────────────────────────────────────────────
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.text("").toList())
        if (isReceipt) {
            if (order.footerNote.isNotBlank())
                buf.addAll(EscPos.text(order.footerNote).toList())
            buf.addAll(EscPos.text("${order.orderId.take(8).uppercase()} - RECEIPT").toList())
        } else {
            buf.addAll(EscPos.text("- internal copy -").toList())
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
        buf.addAll(EscPos.text(separator(WIDTH_58)).toList())
        buf.addAll(EscPos.text("Printer is ready.").toList())
        buf.addAll(EscPos.text(separator(WIDTH_58)).toList())
        buf.addAll(EscPos.feed(5).toList())
        buf.addAll(EscPos.cut(partial = true).toList())
        return buf.toByteArray()
    }

    // --- private helpers -----------------------------------------------

    private fun separator(width: Int): String = "-".repeat(width)

    /** "2x Item Name        290 Kč" — qty×name left, price right-aligned. */
    private fun formatItemLine(item: OrderItem, currency: String, width: Int, labelWidth: Int): String {
        val qtyPart = if (item.qty > 1) "${item.qty}x " else ""
        val left = "$qtyPart${item.name}"
        val price = "${fmt(item.price * item.qty)} $currency"
        val spaces = width - left.length - price.length
        return if (spaces > 0) {
            left + " ".repeat(spaces) + price
        } else {
            "$left\n${" ".repeat(width - price.length)}$price"
        }
    }

    /** "Subtotal        447 Kč" — label left, value right. */
    private fun formatLabeled(label: String, value: String, width: Int): String {
        val spaces = width - label.length - value.length
        return if (spaces > 0) label + " ".repeat(spaces) + value else "$label $value"
    }

    /** Format a number: drop trailing .0 for whole numbers. */
    private fun fmt(value: Double): String =
        if (value == value.toLong().toDouble()) value.toLong().toString()
        else String.format("%.2f", value)
}
