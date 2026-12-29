package com.regalaria.app

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.net.http.SslError
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup.LayoutParams
import android.webkit.CookieManager
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.net.toUri
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.get
import androidx.core.view.isVisible
import androidx.core.view.size
import androidx.core.view.updatePadding
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.regalaria.app.databinding.ActivityMainBinding

/**
 * La app es nativa por fuera (barra de abajo, inicio, impresion, camara, pagos en
 * el navegador) y por dentro muestra la misma tienda y el mismo panel que la web.
 * Asi hay un solo sistema: cuentas, carrito, pedidos y stock son siempre los mismos.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var ui: ActivityMainBinding
    private val links = Links(BuildConfig.BASE_URL)
    private val files = FilePicker(this)
    private val printer = Printer(this)

    private var web: WebView? = null
    private var area: Area? = null
    private var menuRes = 0
    private var staffIsAdmin = false
    private var cartCount = 0

    private var ready = false
    private var offline = false
    private var paying = false
    private var insets: WindowInsetsCompat? = null

    private val back = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            web?.goBack()
        }
    }

    private val network = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            runOnUiThread { if (offline) retry() }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        ui = ActivityMainBinding.inflate(layoutInflater)
        setContentView(ui.root)

        val start = SystemClock.elapsedRealtime()
        splash.setKeepOnScreenCondition { !ready && SystemClock.elapsedRealtime() - start < SPLASH_LIMIT_MS }

        ViewCompat.setOnApplyWindowInsetsListener(ui.root) { _, value ->
            insets = value
            layoutBars()
            WindowInsetsCompat.CONSUMED
        }
        ui.retry.setOnClickListener { retry() }
        ui.tabs.setOnItemSelectedListener { open(it.itemId) }
        ui.tabs.setOnItemReselectedListener { open(it.itemId) }
        onBackPressedDispatcher.addCallback(this, back)
        getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(network)

        paying = savedInstanceState?.getBoolean(KEY_PAYING) ?: false
        val first = savedInstanceState?.getString(KEY_URL)?.let(links::fromOutside) ?: requested(intent)
        showArea(first ?: links.url(HOME))
        if (createWeb()) web?.loadUrl(first ?: links.url(HOME))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val url = requested(intent) ?: return
        // Volvio del navegador con la direccion de vuelta: esa pagina ya resuelve el pago
        paying = false
        load(url)
    }

    override fun onResume() {
        super.onResume()
        web?.onResume()
        if (paying) {
            // Cerro la ventana de pago a mano: se le pregunta a la tienda si el pago entro
            paying = false
            load(links.url("/api/payment-return"))
        }
    }

    override fun onPause() {
        // La sesion y el carrito viven en las cookies: se guardan ya, por si Android cierra la app
        CookieManager.getInstance().flush()
        web?.onPause()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(KEY_URL, web?.url)
        outState.putBoolean(KEY_PAYING, paying)
    }

    override fun onDestroy() {
        getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(network)
        printer.release()
        ui.webContainer.removeAllViews()
        web?.destroy()
        web = null
        super.onDestroy()
    }

    /** Direccion con la que se abrio la app: un link de la tienda o un acceso directo. */
    private fun requested(intent: Intent?): String? =
        links.fromOutside(intent?.dataString) ?: links.fromPath(intent?.getStringExtra(EXTRA_PATH))

    private fun load(url: String) {
        offline = false
        web?.loadUrl(url)
    }

    private fun retry() {
        offline = false
        if (web == null) recreate() else web?.reload()
    }

    // ---------------------------------------------------------------- barras

    private fun open(item: Int): Boolean {
        val path = when (item) {
            R.id.tab_home, R.id.tab_store -> HOME
            R.id.tab_gift -> "/ar/experiencia"
            R.id.tab_cart -> "/ar/cart"
            R.id.tab_account -> "/ar/account"
            R.id.tab_deliveries -> "/admin/entregas"
            R.id.tab_orders -> "/admin/pedidos"
            R.id.tab_products -> "/admin/productos"
            R.id.tab_help -> "/admin/ayuda"
            else -> return false
        }
        load(links.url(path))
        // La marca de la barra la pone la pagina al cargar, asi nunca muestra algo que no se abrio
        return false
    }

    private fun showArea(url: String?) {
        val next = links.area(url)
        area = next
        val menu = when {
            next == Area.STAFF && staffIsAdmin -> R.menu.tabs_admin
            next == Area.STAFF -> R.menu.tabs_guardian
            else -> R.menu.tabs_store
        }
        if (menu != menuRes) {
            menuRes = menu
            ui.tabs.menu.clear()
            ui.tabs.inflateMenu(menu)
            showCartCount()
        }
        markTab(links.path(url))
        // La experiencia es oscura hasta abajo de todo
        val dark = Links.under(links.path(url), "/ar/experiencia")
        ui.content.setBackgroundColor(getColor(if (dark) R.color.experience else R.color.brand_paper))
        WindowInsetsControllerCompat(window, ui.root).isAppearanceLightNavigationBars = !dark
        layoutBars()
    }

    private fun markTab(path: String) {
        val current = TABS.firstOrNull { (_, roots) -> roots.any { Links.under(path, it) } }?.first
            ?: R.id.tab_home.takeIf { path == HOME }
        val menu = ui.tabs.menu
        // Sin grupo exclusivo se puede dejar la barra sin ninguna marcada
        menu.setGroupCheckable(0, true, false)
        for (i in 0 until menu.size) {
            val item = menu[i]
            item.isChecked = item.itemId == current
        }
        menu.setGroupCheckable(0, true, true)
    }

    private fun showCartCount() {
        if (ui.tabs.menu.findItem(R.id.tab_cart) == null) return
        if (cartCount == 0) {
            ui.tabs.removeBadge(R.id.tab_cart)
        } else {
            ui.tabs.getOrCreateBadge(R.id.tab_cart).apply {
                number = cartCount
                backgroundColor = getColor(R.color.brand_accent)
                badgeTextColor = getColor(R.color.brand_ink)
            }
        }
    }

    /** Deja lugar para la barra de estado, la de navegacion, el recorte de la camara y el teclado. */
    private fun layoutBars() {
        val value = insets ?: return
        val bars = value.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        val keyboard = value.getInsets(WindowInsetsCompat.Type.ime()).bottom
        val showTabs = area != Area.NONE && keyboard == 0
        ui.root.updatePadding(left = bars.left, top = bars.top, right = bars.right)
        ui.tabs.isVisible = showTabs
        ui.tabs.updatePadding(bottom = bars.bottom)
        ui.content.updatePadding(bottom = if (showTabs) 0 else maxOf(bars.bottom, keyboard))
    }

    // ---------------------------------------------------------------- la tienda

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWeb(): Boolean {
        val view = try {
            WebView(this)
        } catch (_: RuntimeException) {
            // Sin el componente WebView de Android (se esta actualizando o esta desactivado)
            ready = true
            showOffline(true)
            Toast.makeText(this, R.string.no_webview, Toast.LENGTH_LONG).show()
            return false
        }
        val debuggable = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        WebView.setWebContentsDebuggingEnabled(debuggable)
        view.id = R.id.web
        view.setBackgroundColor(getColor(R.color.brand_paper))
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString RegalarIA-Android/${BuildConfig.VERSION_NAME}"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, false)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            // Solo la tienda puede hablarle a la app, y solo desde la pagina principal
            WebViewCompat.addWebMessageListener(view, "RegalarIAApp", setOf(links.origin)) { _, message, _, isMain, _ ->
                if (isMain) receive(AppMessage.parse(message.data))
            }
        }
        view.webViewClient = Client()
        view.webChromeClient = Chrome()
        ui.webContainer.addView(view, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        web = view
        return true
    }

    private fun receive(message: AppMessage?) {
        when (message) {
            is AppMessage.Cart -> {
                cartCount = message.count
                showCartCount()
            }
            is AppMessage.Staff -> {
                staffIsAdmin = message.isAdmin
                showArea(web?.url)
            }
            is AppMessage.Print -> printer.print(message.title, message.html)
            null -> Unit
        }
    }

    private fun showOffline(visible: Boolean) {
        offline = visible
        ui.offline.isVisible = visible
    }

    private fun openBrowser(url: String) {
        val current = links.path(web?.url)
        val colors = CustomTabColorSchemeParams.Builder()
            .setToolbarColor(getColor(R.color.brand_primary))
            .build()
        val tab = CustomTabsIntent.Builder().setDefaultColorSchemeParams(colors).setShowTitle(true).build()
        // Con el navegador elegido, la app de Mercado Pago no se queda con el link y la vuelta funciona siempre
        CustomTabsClient.getPackageName(this, null)?.let { tab.intent.setPackage(it) }
        CookieManager.getInstance().flush()
        if (start { tab.launchUrl(this, url.toUri()) }) {
            paying = Links.under(current, "/ar/checkout")
        }
    }

    private fun openOther(url: String) {
        val intent = Intent(Intent.ACTION_VIEW, url.toUri()).addCategory(Intent.CATEGORY_BROWSABLE)
        start { startActivity(intent) }
    }

    private fun start(launch: () -> Unit): Boolean = try {
        launch()
        true
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show()
        false
    }

    private inner class Client : WebViewClient() {
        private var failed = false

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (!request.isForMainFrame) return false
            val url = request.url.toString()
            when (links.destination(url)) {
                Destination.APP -> return false
                Destination.BROWSER -> openBrowser(url)
                Destination.OTHER_APP -> openOther(url)
                Destination.BLOCKED -> Unit
            }
            return true
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
            failed = false
            ui.progress.isVisible = true
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
            // Tambien se llama cuando la tienda cambia de pantalla sin recargar
            back.isEnabled = view.canGoBack()
            showArea(url)
        }

        override fun onPageCommitVisible(view: WebView, url: String?) {
            ready = true
            if (!failed) showOffline(false)
        }

        override fun onPageFinished(view: WebView, url: String?) {
            ready = true
            ui.progress.visibility = View.INVISIBLE
            back.isEnabled = view.canGoBack()
            if (!failed) showOffline(false)
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) fail()
        }

        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            if (links.path(error.url) == links.path(view.url)) fail()
        }

        private fun fail() {
            failed = true
            ready = true
            showOffline(true)
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // El telefono se quedo sin memoria (por ejemplo en el 3D): se rehace la pagina en vez de cerrar la app
            val url = view.url
            ui.webContainer.removeView(view)
            view.destroy()
            web = null
            if (createWeb()) web?.loadUrl(links.fromOutside(url) ?: links.url(HOME))
            return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onProgressChanged(view: WebView, progress: Int) {
            ui.progress.setProgressCompat(progress, true)
        }

        override fun onShowFileChooser(
            view: WebView,
            callback: ValueCallback<Array<Uri>>,
            params: FileChooserParams,
        ): Boolean = files.open(params, callback)

        override fun onJsAlert(view: WebView, url: String, message: String, result: JsResult) =
            dialog(message, result, cancelable = false)

        override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult) =
            dialog(message, result, cancelable = true)

        private fun dialog(message: String, result: JsResult, cancelable: Boolean): Boolean {
            if (isFinishing) return false
            val builder = MaterialAlertDialogBuilder(this@MainActivity)
                .setMessage(message)
                .setPositiveButton(R.string.accept) { _, _ -> result.confirm() }
                .setOnCancelListener { result.cancel() }
            if (cancelable) builder.setNegativeButton(R.string.cancel) { _, _ -> result.cancel() }
            builder.show()
            return true
        }
    }

    private companion object {
        const val HOME = "/ar"
        const val EXTRA_PATH = "path"
        const val KEY_URL = "url"
        const val KEY_PAYING = "paying"
        const val SPLASH_LIMIT_MS = 4000L

        val TABS = listOf(
            R.id.tab_gift to listOf("/ar/experiencia", "/ar/armar-caja", "/ar/asistente", "/ar/regalo-ya"),
            R.id.tab_cart to listOf("/ar/cart"),
            R.id.tab_account to listOf("/ar/account", "/ar/mi-regalaria", "/ar/eliminar-cuenta"),
            R.id.tab_deliveries to listOf("/admin/entregas"),
            R.id.tab_orders to listOf("/admin/pedidos"),
            R.id.tab_products to listOf("/admin/productos", "/admin/categorias"),
            R.id.tab_help to listOf("/admin/ayuda"),
        )
    }
}
