package io.github.harshalgala.interestcalculator

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Base64
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.graphics.toColorInt
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import org.json.JSONObject
import java.io.File
import java.io.IOException

/**
 * Does what a page in a WebView can't: save, share, open and print files.
 * The other half is web/public/js/native.js. A request is { id, action, … } and its answer { id, ok }.
 */
class PageBridge(private val activity: ComponentActivity, private val onTheme: (background: Int) -> Unit) {
    // Kept in a file, not in memory: Android may close this app while the person picks a place.
    private val toSave = File(activity.cacheDir, "to-save")
    private var saveAnswer: ((Boolean) -> Unit)? = null
    private val pickPlace = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val place = result.data?.data.takeIf { result.resultCode == Activity.RESULT_OK }
        val saved = place != null && write(place)
        toSave.delete()
        saveAnswer?.invoke(saved)
        saveAnswer = null
    }

    fun attach(web: WebView) = WebViewCompat.WebMessageListener { _, message, _, isMainFrame, reply ->
        val request = message.data?.let(::JSONObject)
        if (isMainFrame && request != null) handle(web, request, reply)
    }

    @SuppressLint("RequiresFeature") // MainActivity checks for it before anything is loaded
    private fun handle(web: WebView, request: JSONObject, reply: JavaScriptReplyProxy) {
        val answer = { ok: Boolean -> reply.postMessage(JSONObject().put("id", request.getInt("id")).put("ok", ok).toString()) }
        when (request.getString("action")) {
            "save" -> save(request, answer)
            "share" -> answer(share(request))
            "open" -> answer(open(request) || share(request)) // no calendar app: offer to send it
            "print" -> answer(print(web, request.getString("name")))
            "copy" -> answer(copy(request.getString("text")))
            "theme" -> {
                onTheme(request.getString("background").toColorInt())
                answer(true)
            }
        }
    }

    private fun bytes(request: JSONObject) = Base64.decode(request.getString("data"), Base64.DEFAULT)

    /** Android's own "save to" screen, so the app needs no access to other files. */
    private fun save(request: JSONObject, answer: (Boolean) -> Unit) {
        saveAnswer?.invoke(false)
        saveAnswer = answer
        toSave.writeBytes(bytes(request))
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(request.getString("type"))
            .putExtra(Intent.EXTRA_TITLE, request.getString("name"))
        try {
            pickPlace.launch(intent)
        } catch (_: ActivityNotFoundException) {
            saveAnswer = null
            answer(share(request))
        }
    }

    private fun write(place: Uri) = try {
        activity.contentResolver.openOutputStream(place, "wt")!!.use { out -> toSave.inputStream().use { it.copyTo(out) } }
        true
    } catch (_: IOException) {
        false
    }

    /** A copy other apps can be given. Only the latest is kept. */
    private fun shared(request: JSONObject): Uri {
        val folder = File(activity.cacheDir, "shared").apply { deleteRecursively(); mkdirs() }
        val file = File(folder, File(request.getString("name")).name).apply { writeBytes(bytes(request)) }
        return FileProvider.getUriForFile(activity, "${activity.packageName}.files", file)
    }

    private fun share(request: JSONObject): Boolean {
        val uri = shared(request)
        return start(
            Intent.createChooser(
                Intent(Intent.ACTION_SEND)
                    .setType(request.getString("type"))
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .apply { clipData = ClipData.newRawUri(null, uri) }
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
                null,
            ),
        )
    }

    private fun open(request: JSONObject) = start(
        Intent(Intent.ACTION_VIEW)
            .setDataAndType(shared(request), request.getString("type"))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
    )

    private fun start(intent: Intent) = try {
        activity.startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        false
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
