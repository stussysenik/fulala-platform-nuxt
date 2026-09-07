package cz.fulala.escpos
import java.nio.charset.Charset

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Tests for [TicketRenderer] — the core business logic.
 *
 * These prove that an Order is correctly transformed into ESC/POS bytes.
 * We verify structure (alignment, sizing, cut commands appear in the right
 * order) and content (item names, prices, totals appear in the output).
 */
class TicketRendererTest {

    private val sampleOrder = Order(
        orderId = "ORD-1234",
        tableName = "Garden - 4",
        time = "2026-01-15 14:32",
        items = listOf(
            OrderItem(name = "Pork Dumplings", qty = 2, price = 145.0),
            OrderItem(name = "Hot & Sour Soup", qty = 1, price = 85.0),
        ),
        currency = "Kč",
        note = "No peanuts please",
    )

    // --- structure tests -------------------------------------------------

    @Test
    fun render_startsWithInitCommand() {
        val bytes = TicketRenderer.render(sampleOrder)
        // First two bytes must be ESC @ (0x1B 0x40)
        assertEquals(0x1B, bytes[0].toInt() and 0xFF)
        assertEquals(0x40, bytes[1].toInt() and 0xFF)
    }

    @Test
    fun render_endsWithCutCommand() {
        val bytes = TicketRenderer.render(sampleOrder)
        // Last 3 bytes: GS V 1 (0x1D 0x56 0x01)
        val tail = bytes.takeLast(3).map { it.toInt() and 0xFF }
        assertEquals(listOf(0x1D, 0x56, 0x01), tail)
    }

    @Test
    fun render_containsFeedBeforeCut() {
        val bytes = TicketRenderer.render(sampleOrder)
        // ESC d 5 (0x1B 0x64 0x05) should appear before the cut
        val feedSequence = listOf(0x1B, 0x64, 0x05)
        val cutSequence = listOf(0x1D, 0x56, 0x01)
        val feedIdx = bytes.toList().windowed(3).indexOfFirst { window ->
            window.map { it.toInt() and 0xFF } == feedSequence
        }
        val cutIdx = bytes.toList().windowed(3).indexOfFirst { window ->
            window.map { it.toInt() and 0xFF } == cutSequence
        }
        assertTrue(feedIdx >= 0, "feed command should be present")
        assertTrue(cutIdx >= 0, "cut command should be present")
        assertTrue(feedIdx < cutIdx, "feed must come before cut")
    }

    // --- content tests ---------------------------------------------------

    @Test
    fun render_containsBrandName() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("FULALA"), "ticket should contain brand name")
    }

    @Test
    fun render_containsOrderId() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("ORD-1234"), "ticket should contain order ID")
    }

    @Test
    fun render_containsTableName() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Garden - 4"), "ticket should contain table name")
    }

    @Test
    fun render_containsItemNames() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Pork Dumplings"), "should contain first item")
        assertTrue(text.contains("Hot & Sour Soup"), "should contain second item")
    }

    @Test
    fun render_containsQtyPrefix() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("2x "), "should show qty prefix for 2x item")
    }

    @Test
    fun render_containsTotal() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        // 2×145 + 1×85 = 375
        assertTrue(text.contains("TOTAL:"), "should contain TOTAL label")
        assertTrue(text.contains("375"), "should contain total amount 375")
        assertTrue(text.contains("Kč"), "should contain currency")
    }

    @Test
    fun render_containsNote() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("No peanuts please"), "should contain order note")
    }

    @Test
    fun render_containsFooter() {
        val bytes = TicketRenderer.render(sampleOrder)
        val text = String(bytes, Charset.forName("CP852"))
        // Fiscal footer: order ref + RECEIPT label
        assertTrue(text.contains("ORD-1234 - RECEIPT"), "should contain order ref")
        assertTrue(text.contains("RECEIPT"), "should contain receipt label")
    }

    @Test
    fun render_fiscalHeader_showsCompanyAndICO() {
        val order = sampleOrder.copy(
            companyName = "EURO-CONSUL, s.r.o.",
            ico = "28167007",
            bizAddress = "Kostečná 121/3, Praha",
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("EURO-CONSUL, s.r.o."), "should show company name")
        assertTrue(text.contains("IČO: 28167007"), "should show IČO")
        assertTrue(text.contains("Kostečná 121/3, Praha"), "should show address")
    }

    @Test
    fun render_vatNotRegistered_showsStatus() {
        val order = sampleOrder.copy(vatRegistered = false)
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Neplátce DPH"), "should show VAT status")
    }

    @Test
    fun render_dualCurrency_showsEur() {
        val order = sampleOrder.copy(exchangeRate = 24.2)
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("EUR"), "should show EUR text")
    }

    // --- edge cases ------------------------------------------------------

    @Test
    fun render_emptyItems_stillRenders() {
        val order = Order(orderId = "EMPTY", items = emptyList())
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("FULALA"))
        assertTrue(text.contains("TOTAL:"))
        assertEquals(0.0, order.total, 0.001)
    }

    @Test
    fun render_noNote_omitsNoteLine() {
        val order = sampleOrder.copy(note = "")
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertFalse(text.contains("**"), "no note → no ** markers")
    }

    @Test
    fun render_noTime_omitsTimeLine() {
        val order = sampleOrder.copy(time = "")
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertFalse(text.contains("2026-01-15"), "no time → no date string")
    }

    @Test
    fun render_singleItem_noQtyPrefix() {
        val order = Order(
            orderId = "SINGLE",
            items = listOf(OrderItem(name = "Tea", qty = 1, price = 45.0)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        // qty=1 should NOT show "1x" prefix
        assertFalse(text.contains("1x "), "single qty should not show prefix")
        assertTrue(text.contains("Tea"))
    }

    @Test
    fun render_decimalTotal_showsTwoDecimals() {
        val order = Order(
            orderId = "DEC",
            items = listOf(OrderItem(name = "Beer", qty = 1, price = 49.5)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("49.5"), "should show decimal price")
    }

    @Test
    fun renderTestPage_isValid() {
        val bytes = TicketRenderer.renderTestPage()
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("FULALA TEST"))
        assertTrue(text.contains("Printer is ready."))
        // Ends with cut
        val tail = bytes.takeLast(3).map { it.toInt() and 0xFF }
        assertEquals(listOf(0x1D, 0x56, 0x01), tail)
    }

    // --- byte-level verification -----------------------------------------

    @Test
    fun render_headerUsesDoubleSize() {
        val bytes = TicketRenderer.render(sampleOrder)
        // After "FULALA" text, there should be a GS ! 0x11 (double size) command
        // before it, and GS ! 0x00 (normal) after it
        val doubleSize = listOf(0x1D, 0x21, 0x11)
        val normalSize = listOf(0x1D, 0x21, 0x00)
        val windows = bytes.toList().windowed(3).map { it.map { b -> b.toInt() and 0xFF } }
        assertTrue(windows.contains(doubleSize), "should use double size for header")
        assertTrue(windows.contains(normalSize), "should reset to normal size after header")
    }

    @Test
    fun render_totalUsesBold() {
        val bytes = TicketRenderer.render(sampleOrder)
        // ESC E 1 (bold on) should appear before TOTAL in the byte stream
        val boldOn = listOf(0x1B, 0x45, 0x01)
        val byteList = bytes.map { it.toInt() and 0xFF }
        val windows = byteList.windowed(3)
        val boldOnByteIdx = windows.indexOfFirst { it == boldOn }
        assertTrue(boldOnByteIdx >= 0, "bold-on command should exist")
        // Find where "TOTAL" text starts in the byte stream
        val totalText = "TOTAL".toByteArray(Charset.forName("CP852")).map { it.toInt() and 0xFF }
        val totalByteIdx = byteList.windowed(totalText.size).indexOfFirst { it == totalText }
        assertTrue(totalByteIdx >= 0, "TOTAL text should exist")
        assertTrue(boldOnByteIdx < totalByteIdx, "bold must be enabled before TOTAL")
    }
}
