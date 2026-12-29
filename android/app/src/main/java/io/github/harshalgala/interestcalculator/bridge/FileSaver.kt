package io.github.harshalgala.interestcalculator.bridge

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import java.io.File
import java.io.IOException

/** Saves with Android's own "save to" screen, so the app needs no access to other files. */
class FileSaver(private val activity: ComponentActivity) {
    // Kept in a file, not in memory: Android may close this app while the person picks a place.
    private val toSave = File(activity.cacheDir, "to-save")
    private var answer: ((Boolean) -> Unit)? = null
    private val pickPlace = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val place = result.data?.data.takeIf { result.resultCode == Activity.RESULT_OK }
        val saved = place != null && write(place)
        toSave.delete()
        answer?.invoke(saved)
        answer = null
    }

    fun save(file: PageFile, answer: (Boolean) -> Unit) {
        this.answer?.invoke(false)
        this.answer = answer
        toSave.writeBytes(file.bytes)
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(file.type)
            .putExtra(Intent.EXTRA_TITLE, file.name)
        try {
            pickPlace.launch(intent)
        } catch (_: ActivityNotFoundException) {
            this.answer = null
            answer(activity.share(file))
        }
    }

    private fun write(place: Uri) = try {
        activity.contentResolver.openOutputStream(place, "wt")!!.use { out -> toSave.inputStream().use { it.copyTo(out) } }
        true
    } catch (_: IOException) {
        false
    }
}
