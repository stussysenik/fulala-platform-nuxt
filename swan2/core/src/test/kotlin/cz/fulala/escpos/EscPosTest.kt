package cz.fulala.escpos
import java.nio.charset.Charset

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** Tests for low-level ESC/POS command byte sequences. */
class EscPosTest {

    @Test
    fun init_resetsPrinter() {
        val bytes = EscPos.init()
        assertEquals(listOf(0x1B, 0x40), bytes.map { it.toInt() and 0xFF })
    }

    @Test
    fun align_center_is0x01() {
        val bytes = EscPos.align(1)
        assertEquals(listOf(0x1B, 0x61, 0x01), bytes.map { it.toInt() and 0xFF })
    }

    @Test
    fun align_left_is0x00() {
        val bytes = EscPos.alignLeft
        assertEquals(0x00, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun bold_on_is0x01() {
        val bytes = EscPos.bold(true)
        assertEquals(0x01, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun bold_off_is0x00() {
        val bytes = EscPos.bold(false)
        assertEquals(0x00, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun size_double_is0x11() {
        // width=1, height=1 → (1<<4)|1 = 0x11
        val bytes = EscPos.sizeDouble
        assertEquals(0x11, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun size_normal_is0x00() {
        val bytes = EscPos.sizeNormal
        assertEquals(0x00, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun feed_nLines() {
        val bytes = EscPos.feed(5)
        assertEquals(listOf(0x1B, 0x64, 0x05), bytes.map { it.toInt() and 0xFF })
    }

    @Test
    fun cut_partial_is0x01() {
        val bytes = EscPos.cut(partial = true)
        assertEquals(0x01, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun cut_full_is0x00() {
        val bytes = EscPos.cut(partial = false)
        assertEquals(0x00, bytes[2].toInt() and 0xFF)
    }

    @Test
    fun text_appendsLF() {
        val bytes = EscPos.text("hello")
        assertTrue(bytes.last() == 0x0A.toByte(), "text() should end with LF")
        assertEquals("hello", String(bytes.dropLast(1).toByteArray(), Charset.forName("CP852")))
    }

    @Test
    fun textRaw_noLF() {
        val bytes = EscPos.textRaw("hello")
        assertFalse(bytes.last() == 0x0A.toByte(), "textRaw() should not end with LF")
        assertEquals(5, bytes.size)
    }
}
