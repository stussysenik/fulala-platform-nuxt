package cz.fulala.escpos
import java.nio.charset.Charset

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Tests for the domain model ([Order], [OrderItem]). */
class ModelTest {

    @Test
    fun total_singleItem() {
        val order = Order(
            orderId = "T1",
            items = listOf(OrderItem(name = "Dumplings", qty = 2, price = 145.0)),
        )
        assertEquals(290.0, order.total, 0.001)
    }

    @Test
    fun total_multipleItems() {
        val order = Order(
            orderId = "T2",
            items = listOf(
                OrderItem(name = "Dumplings", qty = 2, price = 145.0),
                OrderItem(name = "Soup", qty = 1, price = 85.0),
                OrderItem(name = "Tea", qty = 3, price = 45.0),
            ),
        )
        // 2×145 + 1×85 + 3×45 = 290 + 85 + 135 = 510
        assertEquals(510.0, order.total, 0.001)
    }

    @Test
    fun total_emptyOrder() {
        val order = Order(orderId = "T3", items = emptyList())
        assertEquals(0.0, order.total, 0.001)
    }

    @Test
    fun total_defaultQty_isOne() {
        val order = Order(
            orderId = "T4",
            items = listOf(OrderItem(name = "Item", price = 100.0)),
        )
        assertEquals(100.0, order.total, 0.001)
    }

    @Test
    fun total_withDecimals() {
        val order = Order(
            orderId = "T5",
            items = listOf(OrderItem(name = "Beer", qty = 3, price = 49.5)),
        )
        assertEquals(148.5, order.total, 0.001)
    }
}
