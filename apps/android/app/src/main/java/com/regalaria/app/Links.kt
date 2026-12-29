package com.regalaria.app

import java.net.URI

/** A donde va un link que se toca dentro de la app. */
enum class Destination {
    /** Es de la tienda: se abre en la app. */
    APP,

    /** Mercado Pago y Google: en el navegador, que es donde el cliente tiene su sesion y sus tarjetas. */
    BROWSER,

    /** Mapas, telefono, mail, WhatsApp, seguimiento del envio: en la app del telefono que corresponda. */
    OTHER_APP,

    BLOCKED,
}

/** Que barra de abajo corresponde a una pantalla. */
enum class Area { STORE, STAFF, NONE }

/** Reglas de navegacion. Sin nada de Android, para poder probarlas solas. */
class Links(baseUrl: String) {
    private val base = URI(baseUrl)
    val origin = "${base.scheme}://${base.authority}"

    fun url(path: String) = origin + path

    fun destination(url: String): Destination {
        val scheme = url.substringBefore(':', "").lowercase()
        if (scheme in PHONE_SCHEMES) return Destination.OTHER_APP
        if (scheme != "http" && scheme != "https") return Destination.BLOCKED
        val uri = parse(url) ?: return Destination.BLOCKED
        val host = uri.host?.lowercase() ?: return Destination.BLOCKED
        return when {
            isOwn(uri) -> Destination.APP
            BROWSER_DOMAINS.any { host == it || host.endsWith(".$it") } -> Destination.BROWSER
            else -> Destination.OTHER_APP
        }
    }

    /** Direccion que pide abrir otra app o un acceso directo. Solo de la tienda; si no, null. */
    fun fromOutside(url: String?): String? =
        url?.takeIf { value -> parse(value)?.let(::isOwn) == true }

    fun fromPath(path: String?): String? =
        path?.takeIf { it.startsWith("/") && !it.startsWith("//") }?.let { fromOutside(url(it)) }

    fun path(url: String?): String = url?.let(::parse)?.takeIf(::isOwn)?.path.orEmpty()

    fun area(url: String?): Area {
        val path = path(url)
        return when {
            // Pantallas con su propia navegacion a pantalla completa
            under(path, "/ar/experiencia") || under(path, "/ar/checkout") -> Area.NONE
            under(path, "/admin/ingresar") || under(path, "/admin/nueva-clave") -> Area.STORE
            under(path, "/admin") -> Area.STAFF
            else -> Area.STORE
        }
    }

    private fun isOwn(uri: URI) =
        uri.scheme.equals(base.scheme, true) && uri.userInfo == null &&
            uri.host.equals(base.host, true) && port(uri) == port(base)

    // La parte despues de ? puede traer caracteres que URI no acepta y no hace falta para decidir
    private fun parse(url: String): URI? =
        runCatching { URI(url.substringBefore('#').substringBefore('?')) }.getOrNull()

    private fun port(uri: URI) = if (uri.port != -1) uri.port else if (uri.scheme == "https") 443 else 80

    companion object {
        private val PHONE_SCHEMES = setOf("tel", "mailto", "sms", "smsto", "geo", "whatsapp")
        private val BROWSER_DOMAINS = setOf(
            "mercadopago.com", "mercadopago.com.ar", "mercadolibre.com", "mercadolibre.com.ar",
            "mlstatic.com", "accounts.google.com",
        )

        fun under(path: String, root: String) = path == root || path.startsWith("$root/")
    }
}
