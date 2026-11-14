import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Logo from "@modules/common/components/logo"

const Hero = () => {
  return (
    <section className="w-full border-b border-ui-border-base bg-ui-bg-base">
      <div className="content-container grid gap-10 py-16 small:grid-cols-[minmax(0,1fr)_280px] small:items-center small:py-28">
        <div className="flex flex-col gap-6">
          <span className="brand-eyebrow">Regalos con inteligencia</span>
          <h1 className="font-display text-5xl small:text-7xl leading-[1.02] text-ui-fg-base max-w-[15ch]">
            Regalar bien, <span className="text-ui-fg-interactive">sin complicaciones</span>.
          </h1>
          <p className="max-w-md text-ui-fg-subtle text-large-regular">
            Te ayudamos a encontrar el regalo justo, lo armamos en el punto más
            cercano y lo llevamos a la puerta en la franja que elijas.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <LocalizedClientLink href="/armar-caja" className="brand-btn">
              Armar una caja
            </LocalizedClientLink>
            <LocalizedClientLink href="/store" className="brand-btn-ghost">
              Ver el catálogo
            </LocalizedClientLink>
          </div>
        </div>
        <div className="hidden small:flex items-center justify-center aspect-square rounded-[32px] bg-[var(--brand-primary-soft)]">
          <Logo size={150} />
        </div>
      </div>
    </section>
  )
}

export default Hero
