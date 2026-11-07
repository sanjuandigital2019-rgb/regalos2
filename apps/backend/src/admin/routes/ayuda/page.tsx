import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Lifebuoy } from "@medusajs/icons"
import { Container, Heading, StatusBadge, Text } from "@medusajs/ui"
import { HELP_SECTIONS, HelpStatus } from "../../lib/help-content"

const STATUS: Record<HelpStatus, { label: string; color: "green" | "orange" | "grey" }> = {
  ok: { label: "Funciona", color: "green" },
  conectar: { label: "Programado, falta conectar", color: "orange" },
  pend: { label: "Pendiente", color: "grey" },
}

const AyudaPage = () => {
  return (
    <div className="flex flex-col gap-y-4">
      <Container className="flex flex-col gap-y-2">
        <Heading level="h1">Ayuda</Heading>
        <Text className="text-ui-fg-subtle">
          Todo lo que hace el sistema, sección por sección, con el estado de cada función. Funciona: listo y probado.
          Programado, falta conectar: está hecho y se activa conectando la cuenta real. Pendiente: todavía no está hecho.
        </Text>
        <nav className="flex flex-wrap gap-x-4 gap-y-1 pt-2" aria-label="Secciones de ayuda">
          {HELP_SECTIONS.map((section) => (
            <a key={section.id} href={`#ayuda-${section.id}`} className="text-ui-fg-interactive txt-small-plus">
              {section.title}
            </a>
          ))}
        </nav>
      </Container>
      {HELP_SECTIONS.map((section) => (
        <Container key={section.id} id={`ayuda-${section.id}`} className="flex flex-col gap-y-4">
          <div className="flex flex-col gap-y-1">
            <Heading level="h2">{section.title}</Heading>
            <Text className="text-ui-fg-subtle">{section.intro}</Text>
          </div>
          <div className="flex flex-col divide-y">
            {section.items.map((item) => (
              <div key={item.title} className="flex flex-col gap-y-1 py-3">
                <div className="flex flex-wrap items-center gap-x-2">
                  <Text weight="plus">{item.title}</Text>
                  <StatusBadge color={STATUS[item.status].color}>{STATUS[item.status].label}</StatusBadge>
                </div>
                <Text className="text-ui-fg-subtle">{item.text}</Text>
              </div>
            ))}
          </div>
        </Container>
      ))}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Ayuda",
  icon: Lifebuoy,
})

export default AyudaPage
