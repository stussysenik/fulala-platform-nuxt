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
    val options: List<String> = emptyList(),
    val note: String = "",
)

data class Order(
    val orderId: String,
    val tableName: String = "",
    val items: List<OrderItem>,
    val currency: String = "Kč",
    val note: String = "",
    val time: String = "",
    // --- fiscal / legal entity data ---
    val companyName: String = "",
    val bizAddress: String = "",
    val bizPhone: String = "",
    val ico: String = "",
    val dic: String = "",
    val vatRegistered: Boolean = false,
    val exchangeRate: Double = 0.0,
    val footerNote: String = "",
    val orderNumber: String = "",
    val channel: String = "",
    val customerName: String = "",
    val paymentMethod: String = "",
    val tax: Double = 0.0,
    val subtotal: Double = 0.0,
) {
    /** Sum of (qty × price) for all items. */
    val total: Double
        get() = items.sumOf { it.qty * it.price }
}
