package io.github.harshalgala.interestcalculator.page

import android.content.ActivityNotFoundException
import android.net.Uri
import android.webkit.ValueCallback
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts

/** For a file field on the page: Android's own screen to choose a file, so the app can read only that one. */
class FilePicker(activity: ComponentActivity) {
    private var answer: ValueCallback<Array<Uri>>? = null
    private val pick = activity.registerForActivityResult(ActivityResultContracts.OpenDocument()) { file ->
        answer?.onReceiveValue(file?.let { arrayOf(it) }) // null: nothing was chosen
        answer = null
    }

    /** False if the phone has no such screen. */
    fun open(types: List<String>, answer: ValueCallback<Array<Uri>>): Boolean {
        this.answer?.onReceiveValue(null)
        this.answer = answer
        return try {
            pick.launch(types.ifEmpty { listOf("*/*") }.toTypedArray())
            true
        } catch (_: ActivityNotFoundException) {
            this.answer = null
            false
        }
    }
}
