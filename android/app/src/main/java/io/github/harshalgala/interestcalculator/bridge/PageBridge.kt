package io.github.harshalgala.interestcalculator.bridge

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.core.graphics.toColorInt
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import org.json.JSONObject

/**
 * Does what a page in a WebView can't: save, share and print, and add to the calendar.
 * The other half is web/public/js/native.js. A request is { id, action, … } and its answer { id, ok }.
 */
class PageBridge(private val activity: ComponentActivity, private val onTheme: (background: Int) -> Unit) {
    private val saver = FileSaver(activity)

    fun attach(web: WebView) = WebViewCompat.WebMessageListener { _, message, _, isMainFrame, reply ->
        val request = message.data?.let(::JSONObject)
        if (isMainFrame && request != null) handle(web, request, reply)
    }

    @SuppressLint("RequiresFeature") // MainActivity checks for it before anything is loaded
    private fun handle(web: WebView, request: JSONObject, reply: JavaScriptReplyProxy) {
        val answer = { ok: Boolean -> reply.postMessage(JSONObject().put("id", request.getInt("id")).put("ok", ok).toString()) }
        when (request.getString("action")) {
            "save" -> saver.save(PageFile(request), answer)
            "share" -> answer(activity.share(PageFile(request)))
            "calendar" -> answer(activity.open(PageFile(request)) || activity.share(PageFile(request))) // no calendar app: offer to send it
            "print" -> answer(print(web, request.getString("name")))
            "copy" -> answer(copy(request.getString("text")))
            "theme" -> {
                onTheme(request.getString("background").toColorInt())
                answer(true)
            }
        }
    }

    private fun print(web: WebView, name: String): Boolean {
        activity.getSystemService(PrintManager::class.java)
            .print(name, web.createPrintDocumentAdapter(name), PrintAttributes.Builder().build())
        return true
    }

    private fun copy(text: String): Boolean {
        activity.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText(null, text))
        return true
    }
}
