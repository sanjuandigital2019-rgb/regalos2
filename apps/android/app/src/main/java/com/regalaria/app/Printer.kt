package com.regalaria.app

import android.app.Activity
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient

/** Imprime (o guarda en PDF) un HTML con el servicio de impresion del telefono. */
class Printer(private val activity: Activity) {
    // El WebView tiene que seguir vivo mientras Android arma las hojas
    private var page: WebView? = null

    fun print(title: String, html: String) {
        page?.destroy()
        page = WebView(activity).apply {
            settings.javaScriptEnabled = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = object : WebViewClient() {
                private var sent = false

                override fun onPageFinished(view: WebView, url: String?) {
                    if (sent || activity.isFinishing) return
                    sent = true
                    val manager = activity.getSystemService(PrintManager::class.java)
                    val paper = PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()
                    manager.print(title, view.createPrintDocumentAdapter(title), paper)
                }
            }
            loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
        }
    }

    fun release() {
        page?.destroy()
        page = null
    }
}
