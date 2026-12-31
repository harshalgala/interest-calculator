package io.github.harshalgala.interestcalculator.page

import android.app.Activity
import android.app.AlertDialog
import android.net.Uri
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout

/** confirm() and prompt() from the page, without the "the page at … says" title, and its file fields. */
class PageDialogs(private val activity: Activity, private val files: FilePicker) : WebChromeClient() {
    override fun onShowFileChooser(view: WebView, answer: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean =
        files.open(params.acceptTypes.flatMap { it.split(',') }.map { it.trim() }.filter { '/' in it }, answer)

    private fun ask(message: String, result: JsResult, field: EditText? = null) {
        AlertDialog.Builder(activity)
            .setMessage(message)
            .apply {
                if (field != null) {
                    val side = (20 * activity.resources.displayMetrics.density).toInt()
                    setView(FrameLayout(context).apply { setPadding(side, 0, side, 0); addView(field) })
                }
            }
            .setPositiveButton(android.R.string.ok) { _, _ ->
                if (result is JsPromptResult) result.confirm(field?.text.toString()) else result.confirm()
            }
            .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
            .setOnCancelListener { result.cancel() }
            .show()
    }

    override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
        ask(message, result)
        return true
    }

    override fun onJsPrompt(view: WebView, url: String, message: String, value: String?, result: JsPromptResult): Boolean {
        ask(message, result, EditText(activity).apply { setText(value); isSingleLine = true; selectAll() })
        return true
    }
}
