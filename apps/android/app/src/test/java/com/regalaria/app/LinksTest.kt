package com.regalaria.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LinksTest {
    private val links = Links("https://regalaria.vercel.app")

    @Test
    fun `la tienda y el panel quedan en la app`() {
        assertEquals(Destination.APP, links.destination("https://regalaria.vercel.app/ar/cart?error=a|b"))
        assertEquals(Destination.APP, links.destination("https://regalaria.vercel.app/admin/pedidos"))
    }

    @Test
    fun `Mercado Pago y Google van al navegador`() {
        assertEquals(Destination.BROWSER, links.destination("https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=1"))
        assertEquals(Destination.BROWSER, links.destination("https://auth.mercadopago.com.ar/authorization?a=b"))
        assertEquals(Destination.BROWSER, links.destination("https://accounts.google.com/o/oauth2/v2/auth"))
    }

    @Test
    fun `telefono, mapas y seguimiento van a otras apps`() {
        for (url in listOf("tel:+541112345678", "mailto:a@b.com", "https://www.google.com/maps/search/?api=1&query=1,2")) {
            assertEquals(Destination.OTHER_APP, links.destination(url))
        }
    }

    @Test
    fun `no abre esquemas peligrosos`() {
        for (url in listOf("intent://x#Intent;end", "file:///data/a", "javascript:alert(1)", "content://a/b", "")) {
            assertEquals(Destination.BLOCKED, links.destination(url))
        }
    }

    @Test
    fun `desde afuera solo entran direcciones de la tienda`() {
        val own = "https://regalaria.vercel.app/api/payment-return?order=order_1"
        assertEquals(own, links.fromOutside(own))
        for (url in listOf(
            null,
            "http://regalaria.vercel.app/ar",
            "https://regalaria.vercel.app.evil.com/ar",
            "https://regalaria.vercel.app@evil.com/ar",
            "https://yo@regalaria.vercel.app/ar",
            "https://regalaria.vercel.app\\@evil.com/ar",
            "https://regalaria.vercel.app:444/ar",
            "javascript:alert(1)",
        )) {
            assertNull(url, links.fromOutside(url))
        }
        assertEquals("https://regalaria.vercel.app/admin", links.fromPath("/admin"))
        assertNull(links.fromPath("//evil.com"))
        assertNull(links.fromPath("@evil.com"))
    }

    @Test
    fun `cada pantalla tiene su barra`() {
        assertEquals(Area.STORE, links.area("https://regalaria.vercel.app/ar"))
        assertEquals(Area.NONE, links.area("https://regalaria.vercel.app/ar/experiencia"))
        assertEquals(Area.NONE, links.area("https://regalaria.vercel.app/ar/checkout?step=review"))
        assertEquals(Area.STAFF, links.area("https://regalaria.vercel.app/admin/entregas/1"))
        assertEquals(Area.STORE, links.area("https://regalaria.vercel.app/admin/ingresar"))
        assertEquals(Area.STORE, links.area("https://regalaria.vercel.app/administracion"))
    }
}
