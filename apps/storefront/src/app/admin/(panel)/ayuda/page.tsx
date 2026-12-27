import { staffPage } from "../../_components/guard"
import { Card, PageTitle } from "../../_components/ui"

const GUARDIAN = [
  [
    "Qué hacer cada día",
    "En Entregas, la vista “Para hacer” muestra lo que hay que preparar y llevar. Entrá a cada pedido para ver qué armar, la dedicatoria y la dirección.",
  ],
  [
    "Los estados",
    "Programado → Pedido recibido → Preparando → Listo para retirar → Enviado → Entregado. Se avanza de a un paso. Los programados pasan solos a “Pedido recibido” el día de la entrega.",
  ],
  [
    "Al enviar",
    "Para marcarlo como Enviado hay que cargar la mensajería. En ese momento se descuenta del stock del punto lo que el pedido tenía reservado.",
  ],
  [
    "Si algo sale mal",
    "Elegí Problema y contá qué pasó: el equipo lo ve en la campana. Cuando se resuelve, volvé al estado en que estaba o cancelá la entrega.",
  ],
  ["Al entregar", "Al marcarlo como Entregado, el comprador recibe un mail avisando que el regalo llegó."],
  ["QR del regalo", "Imprimilo desde el pedido y pegalo en la caja: quien lo recibe ve la dedicatoria, sin precios."],
]

const ADMIN = [
  [
    "Productos",
    "Creá el producto, guardalo y después subí las fotos. La primera foto es la portada. En Borrador no se ve en la tienda. Un producto ya vendido no se borra: pasa a borrador.",
  ],
  [
    "Stock",
    "Cada punto tiene su stock. Cargá ingresos, ajustes, transferencias o una planilla CSV. Lo reservado es de pedidos pagados que todavía no salieron. Con mínimos cargados, la campana avisa cuando algo baja de ese número.",
  ],
  [
    "Pedidos y devoluciones",
    "Un pedido queda Esperando pago hasta que Mercado Pago confirma; si no se paga en 30 minutos vence y libera el stock. Desde el pedido se puede devolver todo o una parte por Mercado Pago.",
  ],
  [
    "Mercado Pago",
    "Ahí se vincula la cuenta que cobra las ventas, y se ve si falta algo para vender. La conexión se renueva sola; si hay que volver a vincularla, avisa la campana.",
  ],
  [
    "Envíos",
    "Hay una sola tarifa activa: base + precio por km, con recargos por día, horario o feriado, y un aumento cuando la franja está casi llena.",
  ],
  [
    "Puntos aliados",
    "Cada punto tiene dirección (para calcular la distancia), horario y cuántos pedidos puede preparar por franja.",
  ],
  [
    "Cajas y combos",
    "La caja física es un producto del catálogo (precio y stock). Los combos son cajas ya armadas que se ofrecen en la tienda.",
  ],
  [
    "Equipo",
    "Administrador ve todo; Guardián solo Entregas y esta ayuda. Quitarle el acceso a alguien cierra sus sesiones al instante.",
  ],
]

export default async function HelpPage() {
  const staff = await staffPage(false)
  const sections: [string, string[][]][] = [["Entregas", GUARDIAN]]
  if (staff.role === "admin") sections.push(["Administración", ADMIN])
  return (
    <>
      <PageTitle title="Ayuda" />
      {sections.map(([title, items]) => (
        <Card key={title} title={title}>
          <dl className="flex flex-col gap-4">
            {items.map(([t, text]) => (
              <div key={t}>
                <dt className="font-medium text-grey-90">{t}</dt>
                <dd className="text-sm text-grey-60">{text}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </>
  )
}
