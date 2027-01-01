package com.lifeverse.lifeverse

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewAssetLoader.PathHandler
import androidx.webkit.WebViewCompat
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory
import java.io.File
import java.io.IOException
import java.io.InputStream

private const val ORIGIN = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}"
private const val FILES = "web"

/** The list of the screens inside the app. `app/lib/screens/screens.dart` compares it. */
fun packedScreens(context: Context): String? = try {
    context.assets.open("$FILES/update.json").bufferedReader().use { it.readText() }
} catch (_: IOException) {
    null
}

// What the page's styles need.
private const val OLDEST_CHROME = 111
private const val TOO_OLD = "<body style='background:#152357;color:#f7f3e6;font:18px sans-serif;" +
    "padding:25vh 24px'>LIFEVERSE needs a newer version of Android System WebView. Please update " +
    "it in the Play Store, then open LIFEVERSE again."

/**
 * Shows the website, whose files are inside the app or in a downloaded folder. They are served under an https address of
 * their own, which the camera needs, and no other page can open here.
 *
 * What the page asks for goes to Dart, `app/lib/web/web_bridge.dart`, and the answer back.
 */
class WebPageFactory(private val activity: MainActivity, messenger: BinaryMessenger) :
    PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    private val channel = MethodChannel(messenger, "lifeverse/web")
    private var page: WebPage? = null

    init {
        channel.setMethodCallHandler(::onCall)
    }

    override fun create(context: Context?, viewId: Int, args: Any?): PlatformView =
        WebPage(activity, channel, args as String?).also { page = it }

    private fun onCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "send" -> {
                page?.send(call.arguments as String)
                result.success(null)
            }
            "show" -> {
                page?.show(call.arguments as String?)
                result.success(null)
            }
            "saveFile" ->
                activity.saveFile(call.argument("name")!!, call.argument("text")!!, result)
            else -> result.notImplemented()
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private class WebPage(
    private val activity: MainActivity,
    private val channel: MethodChannel,
    folder: String?,
) : PlatformView {
    private val web = WebView(activity)
    private val client = PageClient(activity, folder?.let(::File))
    private var reply: JavaScriptReplyProxy? = null

    init {
        web.setBackgroundColor(Color.rgb(21, 35, 87))
        web.isVerticalScrollBarEnabled = false
        // Flutter already makes room for the keyboard and tells the page about the edges.
        ViewCompat.setOnApplyWindowInsetsListener(web) { _, _ -> WindowInsetsCompat.CONSUMED }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webViewClient = client
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) =
                activity.allowCamera(request, "$ORIGIN/")

            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams,
            ): Boolean {
                activity.choosePicture(callback)
                return true
            }

            /** Otherwise a large play button shows until the camera starts. */
            override fun getDefaultVideoPoster(): Bitmap =
                Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
        }
        val isDebuggable = activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        WebView.setWebContentsDebuggingEnabled(isDebuggable)
        if (chromeVersion() >= OLDEST_CHROME) {
            WebViewCompat.addWebMessageListener(web, "lifeverseApp", setOf(ORIGIN)) {
                    _, message, _, isMainFrame, proxy ->
                if (isMainFrame) onMessage(message.data, proxy)
            }
            web.loadUrl("$ORIGIN/")
        } else {
            web.loadData(TOO_OLD, "text/html", "utf-8")
        }
    }

    private fun chromeVersion(): Int = WebViewCompat.getCurrentWebViewPackage(activity)
        ?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0

    private fun onMessage(text: String?, proxy: JavaScriptReplyProxy) {
        reply = proxy
        channel.invokeMethod("call", text, object : MethodChannel.Result {
            override fun success(result: Any?) = proxy.postMessage(result as String)
            override fun error(code: String, message: String?, details: Any?) = Unit
            override fun notImplemented() = Unit
        })
    }

    fun send(text: String) {
        reply?.postMessage(text)
    }

    /** Starts again with the files of another folder, or with those inside the app. */
    fun show(folder: String?) {
        client.folder = folder?.let(::File)
        reply = null
        web.loadUrl("$ORIGIN/")
    }

    override fun getView(): View = web

    override fun dispose() {
        reply = null
        web.destroy()
    }
}

private class PageClient(private val activity: MainActivity, @Volatile var folder: File?) :
    WebViewClient() {
    private val files = WebViewAssetLoader.Builder()
        .addPathHandler("/", PathHandler(::open))
        .build()

    /** An address without a file, such as /tasks, is a screen of the same page. */
    private fun open(path: String): WebResourceResponse? {
        val name = if (path.substringAfterLast('/').contains('.')) path else "index.html"
        return try {
            WebResourceResponse(mimeType(name), "utf-8", read(name))
        } catch (_: IOException) {
            null
        }
    }

    /** A downloaded folder has only the files that differ from those inside the app. */
    private fun read(name: String): InputStream {
        val file = folder?.let { File(it, name) }
        val isInside = file != null && file.canonicalFile.startsWith(folder!!.canonicalFile)
        return if (isInside && file.isFile) file.inputStream() else activity.assets.open("$FILES/$name")
    }

    // The browser runs scripts and WebAssembly only with exactly these types.
    private fun mimeType(name: String) = when (val extension = name.substringAfterLast('.')) {
        "js", "mjs" -> "text/javascript"
        "wasm" -> "application/wasm"
        "svg" -> "image/svg+xml"
        else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension)
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
        files.shouldInterceptRequest(request.url)

    /** Everything else opens in the user's browser. */
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val address = request.url
        if ("${address.scheme}://${address.authority}" == ORIGIN) return false
        if (address.scheme == "https" || address.scheme == "http") openInBrowser(address)
        return true
    }

    private fun openInBrowser(address: Uri) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, address))
        } catch (_: ActivityNotFoundException) {
            // A phone without a browser cannot open links.
        }
    }

    /** Android may stop the page to free memory. Without this, the whole app would stop with it. */
    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        activity.recreate()
        return true
    }
}
