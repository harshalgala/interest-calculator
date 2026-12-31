package io.github.harshalgala.interestcalculator.page

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.net.toUri
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import io.github.harshalgala.interestcalculator.bridge.PageBridge

/**
 * Where the website lives. The packed files answer for this address: nothing is fetched from there,
 * but links made by "Copy link", the Summary PDF and account emails point to the real site.
 */
private val SITE: Uri = "https://harshalgala.github.io/interest-calculator/".toUri()

/** The page's styles need color-mix(), from Chrome 111. */
private const val OLDEST_WEBVIEW = 111

fun webViewIsNewEnough(context: Context): Boolean {
    val version = WebViewCompat.getCurrentWebViewPackage(context)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0
    return version >= OLDEST_WEBVIEW && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
}

/**
 * The web app from web/public, which is packed inside the app.
 * onStopped: Android stopped the page to free memory. Everything typed is stored, so make a new one.
 */
// JavaScript: only the app's own files are ever loaded. RequiresFeature: see webViewIsNewEnough().
@SuppressLint("SetJavaScriptEnabled", "RequiresFeature")
fun createPage(activity: Activity, bridge: PageBridge, picker: FilePicker, onStopped: (WebView) -> Unit): WebView {
    val assets = WebViewAssetLoader.AssetsPathHandler(activity)
    val files = WebViewAssetLoader.Builder()
        .setDomain(SITE.host!!)
        .addPathHandler(SITE.path!!) { path -> assets.handle(path.ifEmpty { "index.html" }) }
        .build()
    val web = WebView(activity).apply {
        setBackgroundColor(Color.TRANSPARENT)
        alpha = 0f // until the page has its numbers in it
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                files.shouldInterceptRequest(request.url)

            override fun onPageFinished(view: WebView, url: String) {
                view.alpha = 1f
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.toString().startsWith(SITE.toString())) return false
                activity.openOutside(request.url)
                return true
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                onStopped(view)
                return true
            }
        }
        webChromeClient = PageDialogs(activity, picker)
    }
    WebViewCompat.addWebMessageListener(web, "AndroidApp", setOf("https://${SITE.host}"), bridge.attach(web))
    web.loadUrl(SITE.toString())
    return web
}

fun Activity.openOutside(url: Uri) {
    try {
        // Its own task: otherwise tapping this app's icon later could bring back the browser.
        startActivity(Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: ActivityNotFoundException) {
        // No browser: stay where we are.
    }
}
