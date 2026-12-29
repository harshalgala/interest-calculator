package io.github.harshalgala.interestcalculator.bridge

import android.util.Base64
import org.json.JSONObject
import java.io.File

/** A file made by the page. */
class PageFile(val name: String, val type: String, val bytes: ByteArray) {
    constructor(request: JSONObject) : this(
        name = File(request.getString("name")).name, // never a path
        type = request.getString("type"),
        bytes = Base64.decode(request.getString("data"), Base64.DEFAULT),
    )
}
