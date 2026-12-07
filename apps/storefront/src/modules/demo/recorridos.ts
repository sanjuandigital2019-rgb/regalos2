import type { DemoState } from "./state"

export type ScreenId =
  | "welcome"
  | "caminos"
  | "catalog"
  | "regaloYa"
  | "asistente"
  | "box"
  | "cart"
  | "personalize"
  | "login"
  | "delivery"
  | "pickupChoice"
  | "pay"
  | "ops"
  | "tracking"
  | "pickupReady"
  | "recipient"
  | "after"

export type DemoStep = {
  screen: ScreenId
  /** Momento del recorrido (los 8 de la presentación) */
  phase: string
  title: string
  /** Qué ve y hace el comprador */
  text: string
  /** Qué pasa por detrás (sistema, puntos, Todo Envío) */
  behind?: string
}

export type Recorrido = {
  id: string
  name: string
  tagline: string
  summary: string
  highlights: string[]
  preset: Partial<DemoState>
  steps: DemoStep[]
}

export const RECORRIDOS: Recorrido[] = [
  {
    id: "experiencia",
    name: "La experiencia en 8 pasos",
    tagline: "El recorrido de la presentación, completo",
    summary: "Entrar, buscar, elegir, alcanzar el envío gratis, armar la caja, personalizar, pagar y enviar con Todo Envío, recibir y volver.",
    highlights: ["Explorar el catálogo", "Envío gratis", "Caja arrastrando", "Envío a domicilio"],
    preset: { camino: "explorar", box: "M", items: ["vela-aromatica-vainilla", "chocolate-premium"], mode: "envio" },
    steps: [
      {
        screen: "welcome",
        phase: "1 · Entrar",
        title: "Chispa da la bienvenida",
        text: "La persona entra, entiende la propuesta y elige cómo empezar. Chispa explica las tres formas de encontrar un regalo y se puede minimizar.",
      },
      {
        screen: "caminos",
        phase: "2 · Buscar",
        title: "Tres caminos, una solución",
        text: "Regalo ya, quiero ayuda o explorar. Todos usan el mismo catálogo y terminan en la misma compra. En este recorrido vamos por “Quiero explorar”.",
      },
      {
        screen: "catalog",
        phase: "3 · Elegir",
        title: "Todo en un mismo catálogo",
        text: "Filtros por ocasión, para quién, gusto, precio y stock. Lo que cuesta menos de $10.000 va dentro de una caja. Ya hay dos productos elegidos: podés cambiarlos.",
        behind: "El buscador indexa productos con etiquetas de ocasión, destinatario, edad, género, intereses, tipo, precio y disponibilidad.",
      },
      {
        screen: "cart",
        phase: "4 · Alcanzar el envío gratis",
        title: "Un beneficio que impulsa la elección",
        text: "Chispa muestra cuánto falta para el envío gratis en San Juan y sugiere sumar un producto, sin presionar ni ocultar el costo normal.",
        behind: "El monto mínimo es de ejemplo. El costo real del envío sale de la tarifa de Todo Envío según la distancia.",
      },
      {
        screen: "box",
        phase: "5 · Armar la caja",
        title: "La persona la construye",
        text: "Arrastrá productos a la caja (o tocalos). La barra muestra cuánto lugar queda; si no entra, pasa sola a la caja que alcanza. Se ve el stock en tiempo real.",
        behind: "El sistema controla capacidad, stock de cada punto y el precio total mientras se arma.",
      },
      {
        screen: "personalize",
        phase: "6 · Personalizar",
        title: "Una caja única",
        text: "Cinta, relleno y dedicatoria. La IA mejora lo que escribiste o te escribe una nueva. Vista previa de la caja y de la tarjeta antes de confirmar.",
      },
      {
        screen: "login",
        phase: "7 · Pagar y enviar",
        title: "Ingresar para pagar",
        text: "Mirar y armar es libre. Para pagar se ingresa con Google: así quedan guardados pedidos, direcciones y personas importantes. El carrito no se pierde.",
      },
      {
        screen: "delivery",
        phase: "7 · Pagar y enviar",
        title: "Dónde y cuándo, con Todo Envío",
        text: "Elegí la dirección en el mapa (o una de ejemplo), el día y la franja. Sale del punto más cercano y el costo se calcula con el recorrido real por calles.",
        behind: "Tarifa Todo Envío: hasta 3 km tramo fijo ($1.000 a $2.500); desde 3,1 km, $800 por km de día y $900 de noche (21 a 2 h).",
      },
      {
        screen: "pay",
        phase: "7 · Pagar y enviar",
        title: "Revisar y pagar",
        text: "Se revisan regalo, dedicatoria, entrega y total. Mercado Pago confirma y recién ahí se crea el pedido. En la demo el pago es simulado.",
      },
      {
        screen: "ops",
        phase: "7 · Pagar y enviar",
        title: "De la confirmación a la entrega",
        text: "Pago aprobado, punto con stock, caja armada con su QR y envío creado en Todo Envío, que se lo ofrece al repartidor más cercano.",
        behind: "RegalarIA llama a la API de Todo Envío (POST /api/orders/external) con la dirección, el destinatario y el valor; recibe el código de seguimiento.",
      },
      {
        screen: "tracking",
        phase: "7 · Pagar y enviar",
        title: "Seguimiento en vivo",
        text: "El repartidor va al punto, retira la caja y la lleva. El comprador ve el mapa en vivo y quien recibe da el código de 4 números para confirmar.",
        behind: "Son los mismos estados de Todo Envío: ofertado, en camino al punto, recogido, en camino y entregado.",
      },
      {
        screen: "recipient",
        phase: "8 · Recibir y volver",
        title: "El destinatario descubre el mensaje",
        text: "Escanea el QR de la tarjeta y lee la dedicatoria. No se registra y nunca ve el precio.",
      },
      {
        screen: "after",
        phase: "8 · Recibir y volver",
        title: "La emoción continúa",
        text: "RegalarIA confirma la entrega, agradece una sola vez, guarda la fecha y permite programar el próximo regalo.",
      },
    ],
  },
  {
    id: "regalo-ya",
    name: "Regalo ya, a domicilio",
    tagline: "Rápido: hoy y a la puerta con Todo Envío",
    summary: "Presupuesto, lo que hay en stock ahora, dirección en el mapa con el costo real de Todo Envío, pago y el repartidor en vivo hasta la puerta.",
    highlights: ["Stock de hoy", "Costo por km", "Mapa en vivo", "Código de entrega"],
    preset: { camino: "ya", box: "S", items: ["taza-ceramica", "chocolate-premium"], mode: "envio", slot: "tarde", day: "hoy" },
    steps: [
      {
        screen: "regaloYa",
        phase: "Elegir",
        title: "Necesito un regalo ya",
        text: "Se pone un presupuesto y aparece solo lo que hay ahora en el punto más cercano, ordenado por precio. Va en una caja chica con tarjeta.",
        behind: "Solo se muestran productos con stock real en el punto, para no prometer lo que no se puede armar hoy.",
      },
      {
        screen: "delivery",
        phase: "Entrega",
        title: "Dirección, franja y costo del envío",
        text: "Marcá en el mapa adónde va. Se calcula el recorrido real desde el punto más cercano y el precio con la tarifa de Todo Envío. Probá la franja de noche: cambia la tarifa.",
        behind: "Tarifa Todo Envío: hasta 3 km tramo fijo; desde 3,1 km, $800/km de día y $900/km de 21 a 2 h. El destino tiene que estar dentro de la zona de cobertura.",
      },
      {
        screen: "personalize",
        phase: "Personalizar",
        title: "Dedicatoria en un toque",
        text: "Si no hay tiempo, “Escribime una” y la IA la redacta. Se puede editar antes de pagar.",
      },
      {
        screen: "login",
        phase: "Pagar",
        title: "Ingresar con Google",
        text: "Un toque y seguís. El carrito queda igual.",
      },
      {
        screen: "pay",
        phase: "Pagar",
        title: "Pagar con Mercado Pago",
        text: "Total con el envío de Todo Envío incluido y a la vista. Pago simulado.",
      },
      {
        screen: "ops",
        phase: "Preparar",
        title: "El punto arma y Todo Envío busca repartidor",
        text: "Se asigna el punto, se arma la caja y RegalarIA crea el envío en Todo Envío automáticamente.",
        behind: "POST /api/orders/external con la API key de RegalarIA: Todo Envío calcula el precio, genera el código TE- y el código de entrega, y ofrece el viaje al repartidor más cercano.",
      },
      {
        screen: "tracking",
        phase: "Entregar",
        title: "El repartidor en el mapa",
        text: "Se ve cómo va al punto, retira y llega a la puerta. Al entregar, quien recibe dice el código de 4 números.",
      },
      {
        screen: "recipient",
        phase: "Recibir",
        title: "El QR con el mensaje",
        text: "Quien recibe escanea y lee la dedicatoria, sin precio.",
      },
      {
        screen: "after",
        phase: "Volver",
        title: "Aviso de llegada y próximos regalos",
        text: "Mail de “tu regalo llegó”, agradecimiento a las 24 h y la fecha guardada para el año que viene.",
      },
    ],
  },
  {
    id: "con-ayuda-retiro",
    name: "Con ayuda y lo paso a buscar",
    tagline: "Chispa sugiere y retirás en el punto, sin costo de envío",
    summary: "Preguntas simples, sugerencias con motivo, caja armada, elegir el punto de retiro en el mapa según stock, pagar y retirar con un código QR.",
    highlights: ["Asistente", "Sugerencias", "Mapa de puntos", "Retiro sin costo"],
    preset: {
      camino: "ayuda",
      box: "M",
      // Las sugerencias por defecto del asistente, por si se avanza sin tocarlas
      items: ["vela-aromatica-vainilla", "suculenta-maceta", "alfajores-artesanales"],
      mode: "retiro",
      point: "centro",
      day: "hoy",
    },
    steps: [
      {
        screen: "asistente",
        phase: "Buscar",
        title: "Soy nuevo y quiero ayuda",
        text: "Chispa pregunta para quién es, la ocasión, qué le gusta y el presupuesto. Si algo no lo sabés, lo salteás. Sugiere tres productos y explica por qué.",
        behind: "Las sugerencias salen de las etiquetas del catálogo; con IA activa, Chispa redacta el motivo de cada una.",
      },
      {
        screen: "box",
        phase: "Armar",
        title: "La caja con lo sugerido",
        text: "Las sugerencias ya están en la caja. Podés cambiar el tamaño, sumar extras como el globo o sacar lo que no te guste.",
      },
      {
        screen: "cart",
        phase: "Elegir entrega",
        title: "Retirarlo: sin costo de envío",
        text: "En el carrito elegís retirarlo en un punto. El envío no se cobra. Si cambiás de idea, pasás a envío a domicilio con un botón.",
      },
      {
        screen: "personalize",
        phase: "Personalizar",
        title: "Cinta, relleno y dedicatoria",
        text: "Escribí algo corto y tocá “Mejorá lo que escribí”: la IA corrige y completa sin cambiar lo que quisiste decir.",
      },
      {
        screen: "pickupChoice",
        phase: "Retiro",
        title: "Elegí el punto en el mapa",
        text: "Se ven los puntos de San Juan y cuál tiene todo lo de tu caja. Si a uno le falta un producto, no se puede elegir.",
        behind: "Cada punto tiene su propio stock; el pedido se reserva en el punto elegido.",
      },
      {
        screen: "login",
        phase: "Pagar",
        title: "Ingresar con Google",
        text: "Para pagar y recibir el aviso de “listo para retirar”.",
      },
      {
        screen: "pay",
        phase: "Pagar",
        title: "Pagar sin envío",
        text: "Total sin costo de envío. Pago simulado con Mercado Pago.",
      },
      {
        screen: "ops",
        phase: "Preparar",
        title: "El punto arma tu caja",
        text: "Se reserva el stock en el punto, se arma la caja con la tarjeta y el QR, y te avisamos cuando está lista.",
      },
      {
        screen: "pickupReady",
        phase: "Retirar",
        title: "Listo para retirar",
        text: "Te llega el código de retiro. Vas al punto, lo mostrás y te llevás la caja. Con “Cómo llegar” abrís el mapa.",
      },
      {
        screen: "recipient",
        phase: "Regalar",
        title: "Cuando lo entregás vos",
        text: "Quien recibe escanea el QR y lee tu mensaje, aunque se lo hayas dado en mano.",
      },
      {
        screen: "after",
        phase: "Volver",
        title: "Programar el próximo",
        text: "La persona queda en “Personas importantes” con su fecha. Te avisamos antes y podés dejar el regalo del año que viene programado.",
      },
    ],
  },
]

export const recorridoById = (id: string) => RECORRIDOS.find((r) => r.id === id)
