package cz.fulala.escpos
import java.nio.charset.Charset

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Additional EscPos command tests — alignment, sizing, combined sequences. */
class EscPosExtendedTest {

    @Test
    fun align_right_is0x02() {
        val bytes = EscPos.alignRight
        assertEquals(0x02, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun size_tripleWidth_is0x20() {
        // width=2, height=0 → (2<<4)|0 = 0x20
        val bytes = EscPos.size(width = 2, height = 0)
        assertEquals(0x20, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun size_doubleWidthTripleHeight_is0x21() {
        // width=1, height=2 → (1<<4)|2 = 0x12
        val bytes = EscPos.size(width = 1, height = 2)
        assertEquals(0x12, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun text_emptyString_stillHasLF() {
        val bytes = EscPos.text("")
        assertEquals(1, bytes.size, "empty text should produce just LF")
        assertEquals(0x0A, bytes[0].toInt() and 0xFF)
    }

    @Test
    fun textRaw_emptyString_isEmpty() {
        val bytes = EscPos.textRaw("")
        assertEquals(0, bytes.size, "empty raw text should produce 0 bytes")
    }

    @Test
    fun feed_zeroLines() {
        val bytes = EscPos.feed(0)
        assertEquals(listOf(0x1B, 0x64, 0x00), bytes.map { it.toInt() and 0xFF })
    }

    @Test
    fun combinedSequence_orderIsCorrect() {
        // Simulate: init → center → double-size → text → normal → left
        val buf = mutableListOf<Byte>()
        buf.addAll(EscPos.init().toList())
        buf.addAll(EscPos.alignCenter.toList())
        buf.addAll(EscPos.sizeDouble.toList())
        buf.addAll(EscPos.text("HEADER").toList())
        buf.addAll(EscPos.sizeNormal.toList())
        buf.addAll(EscPos.alignLeft.toList())

        val bytes = buf.toByteArray()
        // First: ESC @
        assertEquals(0x1B, bytes[0].toInt() and 0xFF)
        assertEquals(0x40, bytes[1].toInt() and 0xFF)
        // Then: ESC a 1
        assertEquals(0x1B, bytes[2].toInt() and 0xFF)
        assertEquals(0x61, bytes[3].toInt() and 0xFF)
        assertEquals(0x01, bytes[4].toInt() and 0xFF)
        // Then: GS ! 0x11
        assertEquals(0x1D, bytes[5].toInt() and 0xFF)
        assertEquals(0x21, bytes[6].toInt() and 0xFF)
        assertEquals(0x11, bytes[7].toInt() and 0xFF)
        // Then: "HEADER" + LF
        assertEquals("HEADER", String(bytes.sliceArray(8..13), Charset.forName("CP852")))
        assertEquals(0x0A, bytes[14].toInt() and 0xFF)
    }
}
