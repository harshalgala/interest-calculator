package io.github.harshalgala.interestcalculator

import android.app.AlertDialog
import android.graphics.Color
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebView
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
import androidx.webkit.WebViewCompat
import io.github.harshalgala.interestcalculator.bridge.PageBridge
import io.github.harshalgala.interestcalculator.page.FilePicker
import io.github.harshalgala.interestcalculator.page.createPage
import io.github.harshalgala.interestcalculator.page.openOutside
import io.github.harshalgala.interestcalculator.page.webViewIsNewEnough

/** The app's one screen: the page, its colours, and the back button. */
class MainActivity : ComponentActivity() {
    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var bridge: PageBridge
    private lateinit var picker: FilePicker

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = PageBridge(this, ::showTheme)
        picker = FilePicker(this)
        if (!webViewIsNewEnough(this)) {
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
        addPage()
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

    private fun addPage() {
        web = createPage(this, bridge, picker) { stopped ->
            root.removeView(stopped)
            stopped.destroy()
            addPage()
        }
        root.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }

    /** The page can be light on a dark phone and the other way round, so it says what it looks like. */
    private fun showTheme(background: Int) {
        root.setBackgroundColor(background)
        val dark = ColorUtils.calculateLuminance(background) < 0.5
        val bars = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark } // light or dark clock and icons
        enableEdgeToEdge(bars, bars)
        getPreferences(MODE_PRIVATE).edit { putInt(BACKGROUND, background) }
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

    private companion object {
        const val BACKGROUND = "background"
    }
}
