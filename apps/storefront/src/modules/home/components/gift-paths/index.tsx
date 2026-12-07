import { Heading, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type GiftPath = {
  href: string
  title: string
  description: string
  cta: string
  badge?: string
}

const PATHS: GiftPath[] = [
  {
    href: "/regalo-ya",
    title: "Necesito un regalo ya",
    description:
      "Lo que tiene stock ahora en nuestros puntos, ordenado por precio. La franja de entrega la elegís al pagar.",
    cta: "Ver lo que hay ahora",
  },
  {
    href: "/asistente",
    title: "Soy nuevo y quiero ayuda",
    description:
      "Respondés unas preguntas sobre la persona, la ocasión y tu presupuesto, y te sugerimos regalos.",
    cta: "Empezar el asistente",
  },
  {
    href: "/store",
    title: "Quiero explorar",
    description:
      "Todo el catálogo con filtros por categoría, precio y ocasión, y cajas para armar a tu gusto.",
    cta: "Ir al catálogo",
  },
]

const ICONS = ["⚡", "✦", "❖"]

const GiftPaths = () => {
  return (
    <section className="relative z-10 bg-[var(--brand-paper)] py-12 small:py-16" aria-labelledby="caminos">
      <div className="content-container flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <span className="brand-eyebrow">Empezá por acá</span>
          <Heading level="h2" id="caminos" className="font-serif-xp text-4xl font-semibold text-[var(--brand-ink)] small:text-5xl">
            ¿Cómo querés encontrar tu regalo?
          </Heading>
        </div>
        <ul className="grid grid-cols-1 gap-5 small:grid-cols-3">
          {PATHS.map((path, i) => (
            <li key={path.title}>
              <LocalizedClientLink
                href={path.href}
                className="brand-plum-dots group relative flex h-full flex-col gap-4 overflow-hidden rounded-[28px] p-7 shadow-[0_30px_60px_-35px_rgba(43,10,36,0.8)] transition duration-300 hover:-translate-y-1.5"
                data-testid={`gift-path-${path.href}`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-accent)] text-2xl text-[var(--brand-primary)] transition group-hover:rotate-6" aria-hidden>
                  {ICONS[i]}
                </span>
                <Heading level="h3" className="font-serif-xp text-3xl font-semibold text-[var(--brand-ivory)]">
                  {path.title}
                </Heading>
                <Text className="flex-1 text-[rgba(245,230,210,0.8)]">{path.description}</Text>
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[var(--brand-ivory)] px-5 py-2.5 text-sm font-bold text-[var(--brand-primary)] group-hover:bg-[var(--brand-accent)]">
                  {path.cta} <span aria-hidden>→</span>
                </span>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default GiftPaths
