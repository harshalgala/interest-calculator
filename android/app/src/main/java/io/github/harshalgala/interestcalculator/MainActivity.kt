package io.github.harshalgala.interestcalculator

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.content.edit
import androidx.core.graphics.ColorUtils
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/**
 * Shows the web app from web/public, which is packed inside the app.
 *
 * The pages are served at the website's own address. Nothing is fetched from there, but links made
 * by "Copy link", the Summary PDF and account emails point to the real site without any changes.
 */
class MainActivity : ComponentActivity() {
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var bridge: PageBridge

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = PageBridge(this, ::showTheme)
        if (!webViewIsNewEnough()) {
            askForNewerWebView()
            return
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG) // chrome://inspect
        root = FrameLayout(this)
        setContentView(root)
        // Start in the colours the page had last time; it sends its own as soon as it is ready.
        showTheme(getPreferences(MODE_PRIVATE).getInt(BACKGROUND, getColor(R.color.page)))
        // Keep the page clear of the status bar, the navigation bar, the camera and the keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        addWebView()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // The page closes what is open or goes to the Dashboard. If it did neither, leave.
                web.evaluateJavascript("window.Native ? window.Native.back() : false") { if (it != "true") finish() }
            }
        })
    }

    override fun onDestroy() {
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }

    // JavaScript: only the app's own files are ever loaded. RequiresFeature: see webViewIsNewEnough().
    @SuppressLint("SetJavaScriptEnabled", "RequiresFeature")
    private fun addWebView() {
        val assets = WebViewAssetLoader.AssetsPathHandler(this)
        val files = WebViewAssetLoader.Builder()
            .setDomain(SITE.host!!)
            .addPathHandler(SITE.path!!) { path -> assets.handle(path.ifEmpty { "index.html" }) }
            .build()
        web = WebView(this).apply {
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
                    openOutside(request.url)
                    return true
                }

                // Android stopped the page to free memory. Everything typed is stored, so start it again.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    root.removeView(view)
                    view.destroy()
                    addWebView()
                    return true
                }
            }
            webChromeClient = Dialogs()
        }
        WebViewCompat.addWebMessageListener(web, "AndroidApp", setOf("https://${SITE.host}"), bridge.attach(web))
        root.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        web.loadUrl(SITE.toString())
    }

    /** The page can be light on a dark phone and the other way round, so it says what it looks like. */
    private fun showTheme(background: Int) {
        root.setBackgroundColor(background)
        val dark = ColorUtils.calculateLuminance(background) < 0.5
        val bars = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark } // light or dark clock and icons
        enableEdgeToEdge(bars, bars)
        getPreferences(MODE_PRIVATE).edit { putInt(BACKGROUND, background) }
    }

    private fun openOutside(url: Uri) {
        try {
            // Its own task: otherwise tapping this app's icon later could bring back the browser.
            startActivity(Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: ActivityNotFoundException) {
            // No browser: stay where we are.
        }
    }

    private fun webViewIsNewEnough(): Boolean {
        val version = WebViewCompat.getCurrentWebViewPackage(this)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0
        return version >= OLDEST_WEBVIEW && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
    }

    private fun askForNewerWebView() {
        val app = WebViewCompat.getCurrentWebViewPackage(this)?.packageName ?: "com.google.android.webview"
        AlertDialog.Builder(this)
            .setTitle(R.string.app_name)
            .setMessage(R.string.old_webview)
            .setPositiveButton(R.string.update) { _, _ -> openOutside("https://play.google.com/store/apps/details?id=$app".toUri()) }
            .setNegativeButton(android.R.string.cancel, null)
            .setOnDismissListener { finish() }
            .show()
    }

    /** confirm() and prompt() from the page, without the "the page at … says" title. */
    private inner class Dialogs : WebChromeClient() {
        private fun ask(message: String, result: JsResult, field: EditText? = null) {
            AlertDialog.Builder(this@MainActivity)
                .setMessage(message)
                .apply {
                    if (field != null) {
                        val side = (20 * resources.displayMetrics.density).toInt()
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
            ask(message, result, EditText(this@MainActivity).apply { setText(value); isSingleLine = true; selectAll() })
            return true
        }
    }

    private companion object {
        /** Where the website lives. The packed files answer for this address. */
        val SITE: Uri = "https://harshalgala.github.io/interest-calculator/".toUri()

        /** The page's styles need color-mix(), from Chrome 111. */
        const val OLDEST_WEBVIEW = 111
        const val BACKGROUND = "background"
    }
}
