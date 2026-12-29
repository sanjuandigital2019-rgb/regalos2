package com.regalaria.app

import org.json.JSONObject

/** Lo que la web le avisa a la app. El otro lado esta en apps/storefront/src/lib/app.ts */
sealed interface AppMessage {
    data class Cart(val count: Int) : AppMessage
    data class Staff(val isAdmin: Boolean) : AppMessage
    data class Print(val title: String, val html: String) : AppMessage

    companion object {
        fun parse(text: String?): AppMessage? = runCatching {
            val json = JSONObject(text ?: return null)
            when (json.getString("type")) {
                "cart" -> Cart(json.getInt("count").coerceAtLeast(0))
                "staff" -> Staff(json.getString("role") == "admin")
                "print" -> Print(json.getString("title"), json.getString("html"))
                else -> null
            }
        }.getOrNull()
    }
}
