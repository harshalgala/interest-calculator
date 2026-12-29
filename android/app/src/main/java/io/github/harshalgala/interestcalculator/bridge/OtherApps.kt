package io.github.harshalgala.interestcalculator.bridge

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File

/** Android's share sheet. */
fun Activity.share(file: PageFile): Boolean {
    val uri = shared(file)
    return start(
        Intent.createChooser(
            Intent(Intent.ACTION_SEND)
                .setType(file.type)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .apply { clipData = ClipData.newRawUri(null, uri) }
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
            null,
        ),
    )
}

/** Opens it in the app for its type, such as the calendar. False if there is none. */
fun Activity.open(file: PageFile): Boolean = start(
    Intent(Intent.ACTION_VIEW)
        .setDataAndType(shared(file), file.type)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
)

/** A copy other apps can be given. Only the latest is kept. */
private fun Activity.shared(file: PageFile): Uri {
    val folder = File(cacheDir, "shared").apply { deleteRecursively(); mkdirs() }
    val copy = File(folder, file.name).apply { writeBytes(file.bytes) }
    return FileProvider.getUriForFile(this, "$packageName.files", copy)
}

private fun Activity.start(intent: Intent) = try {
    startActivity(intent)
    true
} catch (_: ActivityNotFoundException) {
    false
}
