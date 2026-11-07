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

const GiftPaths = () => {
  return (
    <section className="content-container py-12 small:py-16" aria-labelledby="caminos">
      <Heading level="h2" id="caminos" className="sr-only">
        Cómo querés encontrar tu regalo
      </Heading>
      <ul className="grid grid-cols-1 small:grid-cols-3 gap-4">
        {PATHS.map((path) => (
          <li key={path.title}>
            <LocalizedClientLink
              href={path.href}
              className="group flex h-full flex-col gap-3 border border-ui-border-base bg-ui-bg-base p-6 transition-shadow hover:shadow-elevation-card-hover"
              data-testid={`gift-path-${path.href}`}
            >
              <div className="flex items-start justify-between gap-2">
                <Heading level="h3" className="text-xl-semi text-ui-fg-base">
                  {path.title}
                </Heading>
                {path.badge && (
                  <span className="shrink-0 rounded-full bg-ui-bg-subtle px-2 py-0.5 text-xsmall-regular text-ui-fg-subtle">
                    {path.badge}
                  </span>
                )}
              </div>
              <Text className="text-ui-fg-subtle flex-1">{path.description}</Text>
              <span className="text-small-plus text-ui-fg-interactive group-hover:underline">
                {path.cta}
              </span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default GiftPaths
