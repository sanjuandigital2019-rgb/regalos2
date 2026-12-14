import { DELIVERY_STATUS_LABELS, type DeliveryStatus } from "@server/domain/delivery-status"

export const money = (n: number | null | undefined) => `$${Math.round(n ?? 0).toLocaleString("es-AR")}`

export const dateTime = (d: Date | string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—"

export const day = (iso: string | null | undefined) =>
  iso
    ? new Date(`${iso}T12:00:00-03:00`).toLocaleDateString("es-AR", {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
    : "—"

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: "Esperando pago",
  paid: "Pagado",
  canceled: "Cancelado",
  expired: "Venció sin pagar",
  refunded: "Devuelto",
}

const TONES: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
  grey: "bg-grey-10 text-grey-70",
  blue: "bg-blue-100 text-blue-800",
}

export function Badge({ children, tone = "grey" }: { children: React.ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
}

const DELIVERY_TONES: Record<DeliveryStatus, keyof typeof TONES> = {
  scheduled: "blue",
  received: "amber",
  preparing: "amber",
  ready_for_pickup: "amber",
  shipped: "blue",
  delivered: "green",
  problem: "red",
  cancelled: "grey",
}

export const DeliveryBadge = ({ status }: { status: DeliveryStatus }) => (
  <Badge tone={DELIVERY_TONES[status]}>{DELIVERY_STATUS_LABELS[status]}</Badge>
)

export const OrderBadge = ({ status }: { status: string }) => (
  <Badge
    tone={status === "paid" ? "green" : status === "pending_payment" ? "amber" : status === "refunded" ? "red" : "grey"}
  >
    {ORDER_STATUS_LABELS[status] ?? status}
  </Badge>
)

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-2xl text-grey-90">{title}</h1>
      {children}
    </div>
  )
}

export function Card({
  title,
  children,
  className = "",
}: {
  title?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`mb-6 rounded-large border border-grey-20 bg-white p-5 ${className}`}>
      {title && <h2 className="mb-4 text-base font-semibold text-grey-90">{title}</h2>}
      {children}
    </section>
  )
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-grey-70">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs text-grey-50">{hint}</span>}
    </label>
  )
}

export function Check({
  name,
  label,
  defaultChecked,
  value,
}: {
  name: string
  label: string
  defaultChecked?: boolean
  value?: string
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-grey-70">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="h-4 w-4" />
      {label}
    </label>
  )
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="py-6 text-center text-sm text-grey-50">{children}</p>
)
