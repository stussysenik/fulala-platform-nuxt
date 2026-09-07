package cz.fulala.escpos

/**
 * Domain model for an order ticket. Plain data classes — no Android, no
 * framework dependencies. Constructed from JSON by the consumer (web or
 * Android layer).
 */
data class OrderItem(
    val name: String,
    val qty: Int = 1,
    val price: Double,
    val department: String = "kitchen",
)

data class Order(
    val orderId: String,
    val tableName: String = "",
    val items: List<OrderItem>,
    val currency: String = "Kč",
    val note: String = "",
    val time: String = "",
) {
    /** Sum of (qty × price) for all items. */
    val total: Double get() = items.sumOf { it.qty * it.price }
}
