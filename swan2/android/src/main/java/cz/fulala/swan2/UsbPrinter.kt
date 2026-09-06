package cz.fulala.swan2

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbDeviceConnection
import android.hardware.usb.UsbEndpoint
import android.hardware.usb.UsbInterface
import android.hardware.usb.UsbManager
import android.os.Build

/**
 * USB thermal printer service. Manages the connection lifecycle to a USB
 * receipt printer and sends raw ESC/POS bytes.
 *
 * This is the only Android-specific class in the project. All rendering
 * logic lives in :core. This class just moves bytes over USB.
 */
class UsbPrinter(private val context: Context) {

    private val usbManager: UsbManager =
        context.getSystemService(Context.USB_SERVICE) as UsbManager

    private var device: UsbDevice? = null
    private var connection: UsbDeviceConnection? = null
    private var endpointOut: UsbEndpoint? = null

    private val lock = Any()

    companion object {
        private const val ACTION_USB_PERMISSION = "cz.fulala.swan2.USB_PERMISSION"
        private const val USB_CLASS_PRINTER = 7
    }

    fun autoConnect() {
        synchronized(lock) {
            if (endpointOut != null && connection != null) return
            val printer = findPrinterDevice() ?: run {
                device = null; connection = null; endpointOut = null; return
            }
            device = printer
            if (!usbManager.hasPermission(printer)) {
                requestPermission(printer)
                return
            }
            openDevice(printer)
        }
    }

    fun printBytes(data: ByteArray): Boolean {
        synchronized(lock) {
            val conn = connection ?: return false
            val ep = endpointOut ?: return false
            return conn.bulkTransfer(ep, data, data.size, 5000) >= 0
        }
    }

    fun status(): String = synchronized(lock) {
        if (endpointOut != null && connection != null) "ready" else "no-printer"
    }

    fun deviceName(): String = synchronized(lock) {
        device?.deviceName ?: "Not connected"
    }

    fun disconnect() {
        synchronized(lock) {
            connection?.close()
            connection = null
            endpointOut = null
            device = null
        }
    }

    private fun findPrinterDevice(): UsbDevice? =
        usbManager.deviceList.values.firstOrNull { isPrinter(it) }

    private fun isPrinter(d: UsbDevice): Boolean {
        for (i in 0 until d.interfaceCount) {
            if (d.getInterface(i).interfaceClass == USB_CLASS_PRINTER) return true
        }
        if (d.interfaceCount == 0 && d.deviceClass == UsbConstants.USB_CLASS_VENDOR_SPEC) return true
        return false
    }

    private fun openDevice(d: UsbDevice) {
        val conn = usbManager.openDevice(d) ?: return
        for (i in 0 until d.interfaceCount) {
            val iface: UsbInterface = d.getInterface(i)
            if (iface.interfaceClass == USB_CLASS_PRINTER ||
                iface.interfaceClass == UsbConstants.USB_CLASS_VENDOR_SPEC
            ) {
                conn.claimInterface(iface, true)
                for (e in 0 until iface.endpointCount) {
                    val ep = iface.getEndpoint(e)
                    if (ep.direction == UsbConstants.USB_DIR_OUT) {
                        connection = conn
                        endpointOut = ep
                        return
                    }
                }
            }
        }
        conn.close()
    }

    private fun requestPermission(d: UsbDevice) {
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            PendingIntent.FLAG_MUTABLE
        } else 0
        val pi = PendingIntent.getBroadcast(context, 0, Intent(ACTION_USB_PERMISSION), flags)
        registerPermissionReceiver()
        usbManager.requestPermission(d, pi)
    }

    private var receiver: BroadcastReceiver? = null

    private fun registerPermissionReceiver() {
        if (receiver != null) return
        receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                if (intent?.action != ACTION_USB_PERMISSION) return
                synchronized(lock) {
                    if (intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)) {
                        val d = device ?: return@synchronized
                        openDevice(d)
                    }
                }
            }
        }
        val filter = IntentFilter(ACTION_USB_PERMISSION)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            context.registerReceiver(receiver, filter)
        }
    }
}
