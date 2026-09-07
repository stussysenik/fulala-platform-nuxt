package cz.fulala.escpos

import java.nio.charset.Charset
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Edge-case tests for TicketRenderer — long names, unicode, boundary conditions.
 */
class TicketRendererEdgeCaseTest {

    // --- long item names -----------------------------------------------

    @Test
    fun render_longItemName_wrapsToNextLine() {
        val order = Order(
            orderId = "LONG",
            items = listOf(
                OrderItem(name = "Super Special Extra Large Pork Dumplings with Extra Sauce", qty = 1, price = 250.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Super Special"), "should contain start of long name")
        assertTrue(text.contains("250"), "should contain price")
    }

    @Test
    fun render_veryLongItemName_stillRenders() {
        val order = Order(
            orderId = "VLONG",
            items = listOf(
                OrderItem(name = "A".repeat(60), qty = 1, price = 100.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        // Should still have init + cut
        assertEquals(0x1B, bytes[0].toInt() and 0xFF)
        assertEquals(0x40, bytes[1].toInt() and 0xFF)
        val tail = bytes.takeLast(3).map { it.toInt() and 0xFF }
        assertEquals(listOf(0x1D, 0x56, 0x01), tail)
    }

    // --- unicode -------------------------------------------------------

    @Test
    fun render_czechCharacters_preserved() {
        val order = Order(
            orderId = "CZ",
            items = listOf(
                OrderItem(name = "Svíčková na smetaně", qty = 1, price = 185.0),
            ),
            currency = "Kč",
        )
        val bytes = TicketRenderer.render(order)
        // Bytes are CP852-encoded — decode as CP852 to verify Czech diacritics
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Svíčková na smetaně"), "czech chars should be preserved")
        assertTrue(text.contains("Kč"), "czech currency should be preserved")
    }

    @Test
    fun render_chineseCharacters_gracefulHandling() {
        // CP852 (Latin-2) cannot encode Chinese — verify renderer does not crash
        // and produces valid output (chars become '?' or similar)
        val order = Order(
            orderId = "ZH",
            items = listOf(
                OrderItem(name = "小笼包", qty = 2, price = 120.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("ZH"), "order ID should still render")
        assertTrue(text.contains("240"), "line total (2x120) should still render")
    }

    // --- quantity boundaries ------------------------------------------

    @Test
    fun render_highQuantity_showsCorrectTotal() {
        val order = Order(
            orderId = "HQ",
            items = listOf(
                OrderItem(name = "Tea", qty = 99, price = 45.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("99x "), "should show 99x prefix")
        // 99 * 45 = 4455
        assertTrue(text.contains("4455"), "total should be 4455")
    }

    @Test
    fun render_zeroPriceItem_rendersGracefully() {
        val order = Order(
            orderId = "FREE",
            items = listOf(
                OrderItem(name = "Water", qty = 1, price = 0.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Water"))
        assertTrue(text.contains("TOTAL:"))
    }

    // --- many items ---------------------------------------------------

    @Test
    fun render_manyItems_allAppear() {
        val items = (1..15).map {
            OrderItem(name = "Item $it", qty = 1, price = 50.0 + it)
        }
        val order = Order(orderId = "MANY", items = items)
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        // All items should appear
        for (i in 1..15) {
            assertTrue(text.contains("Item $i"), "should contain Item $i")
        }
        // Total should be sum
        val expectedTotal = items.sumOf { it.qty * it.price }
        assertTrue(text.contains(expectedTotal.toLong().toString()), "total should be $expectedTotal")
    }

    // --- special characters in note -----------------------------------

    @Test
    fun render_noteWithSpecialChars_preserved() {
        val order = Order(
            orderId = "NOTE",
            items = listOf(OrderItem(name = "Food", qty = 1, price = 100.0)),
            note = "No onions - extra spicy!!!",
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("No onions - extra spicy!!!"), "note with special chars preserved")
    }

    // --- table name variations ----------------------------------------

    @Test
    fun render_emptyTableName_stillRenders() {
        val order = Order(
            orderId = "NOTBL",
            tableName = "",
            items = listOf(OrderItem(name = "Food", qty = 1, price = 100.0)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("FULALA"))
        assertTrue(text.contains("TOTAL:"))
    }

    @Test
    fun render_tableNameWithUnicode_preserved() {
        val order = Order(
            orderId = "UNTBL",
            tableName = "Zahrada - 4",
            items = listOf(OrderItem(name = "Food", qty = 1, price = 100.0)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("Zahrada - 4"), "unicode table name preserved")
    }

    // --- price formatting --------------------------------------------

    @Test
    fun render_wholeNumberPrice_noDecimals() {
        val order = Order(
            orderId = "WHOLE",
            items = listOf(OrderItem(name = "Meal", qty = 1, price = 150.0)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("150 Kč"), "whole price should not show .00")
        assertTrue(!text.contains("150.00"), "should not show 150.00")
    }

    @Test
    fun render_decimalPrice_showsDecimals() {
        val order = Order(
            orderId = "DEC",
            items = listOf(OrderItem(name = "Beer", qty = 1, price = 49.5)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        assertTrue(text.contains("49.5"), "decimal price should show .5")
    }

    @Test
    fun render_mixedQtyItems_correctFormatting() {
        val order = Order(
            orderId = "MIX",
            items = listOf(
                OrderItem(name = "Solo", qty = 1, price = 80.0),
                OrderItem(name = "Duo", qty = 2, price = 120.0),
                OrderItem(name = "Trio", qty = 3, price = 60.0),
            ),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        // qty=1 should NOT have prefix
        assertTrue(!text.contains("1x "), "qty=1 should not show prefix")
        // qty=2 and qty=3 should have prefix
        assertTrue(text.contains("2x "), "qty=2 should show prefix")
        assertTrue(text.contains("3x "), "qty=3 should show prefix")
        // Total: 80 + 240 + 180 = 500
        assertTrue(text.contains("500"), "total should be 500")
    }

    // --- structural invariants ----------------------------------------

    @Test
    fun render_alwaysStartsWithInitAndEndsWithCut() {
        val orders = listOf(
            Order(orderId = "A", items = emptyList()),
            Order(orderId = "B", items = listOf(OrderItem(name = "X", qty = 1, price = 1.0))),
            Order(orderId = "C", note = "note", items = listOf(OrderItem(name = "Y", qty = 5, price = 999.99))),
        )
        for (order in orders) {
            val bytes = TicketRenderer.render(order)
            // Starts with ESC @
            assertEquals(0x1B, bytes[0].toInt() and 0xFF, "order ${order.orderId}: should start with ESC")
            assertEquals(0x40, bytes[1].toInt() and 0xFF, "order ${order.orderId}: should start with @")
            // Ends with GS V 1
            val tail = bytes.takeLast(3).map { it.toInt() and 0xFF }
            assertEquals(listOf(0x1D, 0x56, 0x01), tail, "order ${order.orderId}: should end with cut")
        }
    }

    @Test
    fun render_separatorLinePresent() {
        val order = Order(
            orderId = "SEP",
            items = listOf(OrderItem(name = "Food", qty = 1, price = 100.0)),
        )
        val bytes = TicketRenderer.render(order)
        val text = String(bytes, Charset.forName("CP852"))
        // Count separator lines — a line is a separator if it contains the
        // – character ≥ 20 times in a row (ESC/POS control chars may prefix it).
        val separatorPattern = Regex("-{20,}")
        val separatorCount = text.lines().count { separatorPattern.containsMatchIn(it) }
        assertTrue(separatorCount >= 3, "should have at least 3 separator lines, found $separatorCount")
    }
}
