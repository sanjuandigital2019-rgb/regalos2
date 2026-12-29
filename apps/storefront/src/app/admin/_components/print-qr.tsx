"use client"

import { sendToApp } from "@lib/app"

/** Abre una ventana con el QR solo, lista para imprimir. */
export function PrintQr({ svg, orderNumber }: { svg: string; orderNumber: number }) {
  const print = () => {
    const title = `QR del pedido ${orderNumber}`
    const html =
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title>` +
      `<style>body{font-family:sans-serif;text-align:center;padding:24px}svg{width:280px;height:280px}</style></head>` +
      `<body>${svg}<p>Escaneame: hay un mensaje para vos</p></body></html>`
    // La app imprime con el servicio de impresion del telefono
    if (sendToApp({ type: "print", title, html })) return
    const win = window.open("", "_blank", "width=420,height=560")
    if (!win) return
    win.document.write(html)
    win.document.close()
    win.focus()
    win.print()
  }
  return (
    <button type="button" onClick={print} className="adm-btn-light mt-3 w-full">
      Imprimir QR
    </button>
  )
}
