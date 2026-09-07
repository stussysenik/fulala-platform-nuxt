package cz.fulala.escpos

import java.nio.charset.Charset

/**
 * Low-level ESC/POS command constants and byte-sequence builders.
 *
 * ESC/POS is the de-facto standard command set for thermal receipt printers.
 * Every 58mm/80mm printer (Epson, ZJ-58, XPrinter, POS892, etc.) speaks it.
 *
 * Reference: EPSON ESC/POS Command Specification.
 */
object EscPos {

    // --- control characters ----------------------------------------------
    const val ESC: Byte = 0x1B
    const val GS: Byte = 0x1D
    const val LF: Byte = 0x0A
    const val NUL: Byte = 0x00

    // --- initialization --------------------------------------------------
    /** ESC @ — initialize printer (clears formatting, resets to defaults). */
    fun init(): ByteArray = byteArrayOf(ESC, 0x40)

    // --- code page --------------------------------------------------------
    /**
     * ESC t n — select character code table.
     * PC852 (Latin-2 / Central European) = 18 — renders čěšřžýáíé correctly.
     * Must be sent after init() and before any text containing diacritics.
     */
    fun codePagePC852(): ByteArray = byteArrayOf(ESC, 0x74, 18)

    // --- alignment -------------------------------------------------------
    /** ESC a n — horizontal alignment (0=left, 1=center, 2=right). */
    fun align(n: Int): ByteArray = byteArrayOf(ESC, 0x61, n.toByte())

    val alignLeft: ByteArray get() = align(0)
    val alignCenter: ByteArray get() = align(1)
    val alignRight: ByteArray get() = align(2)

    // --- text style ------------------------------------------------------
    /** ESC E n — bold (0=off, 1=on). */
    fun bold(on: Boolean): ByteArray = byteArrayOf(ESC, 0x45, if (on) 1 else 0)

    /** GS ! n — character size. n encodes width<<4 | height (0=normal, 1=double). */
    fun size(width: Int = 0, height: Int = 0): ByteArray {
        val n = ((width and 0x07) shl 4) or (height and 0x07)
        return byteArrayOf(GS, 0x21, n.toByte())
    }

    val sizeNormal: ByteArray get() = size(0, 0)
    val sizeDouble: ByteArray get() = size(1, 1)

    // --- paper control ---------------------------------------------------
    /** ESC d n — feed n lines. */
    fun feed(n: Int): ByteArray = byteArrayOf(ESC, 0x64, n.toByte())

    /** GS V m — cut paper (m=0 full cut, 1 partial cut). */
    fun cut(partial: Boolean = true): ByteArray = byteArrayOf(GS, 0x56, if (partial) 1 else 0)

    // --- raw text --------------------------------------------------------
    /**
     * Encode a string + line-feed in PC852 (Central European).
     * Thermal printers do NOT understand raw UTF-8 — sending č/ě/á as UTF-8
     * multi-byte sequences produces mojibake (garbled characters). PC852
     * maps each diacritic to a single byte the printer can render.
     */
    fun text(s: String): ByteArray = s.toByteArray(Charset.forName("CP852")) + LF

    /** Encode a string without a trailing line-feed, in PC852. */
    fun textRaw(s: String): ByteArray = s.toByteArray(Charset.forName("CP852"))
}
