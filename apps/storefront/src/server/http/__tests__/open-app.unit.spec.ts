import { NextRequest } from "next/server"

import { openAppPage } from "../open-app"

const request = (agent: string) =>
  new NextRequest('https://tienda.test/api/payment-return?order=order_1&status="><script>', {
    headers: { "user-agent": agent },
  })
const CHROME = "Mozilla/5.0 (Linux; Android 15; Pixel) Chrome/140 Mobile"

describe("openAppPage", () => {
  it("en el navegador del telefono ofrece volver a la app con la misma direccion", async () => {
    const page = openAppPage(request(CHROME), "/ar/cart")
    const html = await page!.text()
    expect(html).toContain("intent://tienda.test/api/payment-return?order=order_1&amp;status=")
    expect(html).toContain("package=com.regalaria.app;end")
    expect(html).toContain('href="/ar/cart"')
    expect(html).not.toContain("<script>")
  })

  it("no aparece en una computadora ni dentro de la app", () => {
    expect(openAppPage(request("Mozilla/5.0 (Windows NT 10.0) Chrome/140"), "/")).toBeNull()
    expect(openAppPage(request(`${CHROME} RegalarIA-Android/1.0.0`), "/")).toBeNull()
  })
})
