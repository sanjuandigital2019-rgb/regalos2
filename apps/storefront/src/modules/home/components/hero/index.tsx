import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Logo from "@modules/common/components/logo"

const PROMISES = ["Entrega en el día", "Dedicatoria con IA", "QR con tu mensaje"]

const Hero = () => {
  return (
    <section className="brand-plum w-full overflow-hidden">
      <div className="content-container grid gap-12 py-16 small:grid-cols-[minmax(0,1fr)_420px] small:items-center small:py-28">
        <div className="flex flex-col gap-7">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[rgba(245,230,210,0.25)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-ivory)]">
            <span className="h-2 w-2 rounded-full bg-[var(--brand-accent)]" />
            Regalos con inteligencia
          </span>
          <h1 className="font-display text-5xl small:text-7xl leading-[1.02] text-[var(--brand-ivory)] max-w-[14ch]">
            Regalar bien, <span className="text-[var(--brand-accent)]">sin complicaciones</span>.
          </h1>
          <p className="max-w-md text-[rgba(245,230,210,0.82)] text-lg leading-relaxed">
            Te ayudamos a encontrar el regalo justo, lo armamos en el punto más
            cercano y lo llevamos a la puerta en la franja que elijas.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <LocalizedClientLink href="/armar-caja" className="brand-btn-accent">
              Armar una caja
              <span aria-hidden>→</span>
            </LocalizedClientLink>
            <LocalizedClientLink href="/store" className="brand-btn-ivory">
              Ver el catálogo
            </LocalizedClientLink>
            <LocalizedClientLink href="/demo" className="inline-flex items-center gap-2 px-2 py-3 text-[15px] font-semibold text-[var(--brand-accent)] hover:underline">
              ▶ Ver cómo funciona
            </LocalizedClientLink>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-[rgba(245,230,210,0.75)]">
            {PROMISES.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path d="M3 8.5l3 3 7-7" fill="none" stroke="var(--brand-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative hidden small:flex items-center justify-center">
          <div
            aria-hidden
            className="absolute h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(254,194,3,0.22),transparent_65%)]"
          />
          <div className="brand-float relative flex aspect-square w-[340px] items-center justify-center rounded-[48px] border border-[rgba(245,230,210,0.18)] bg-[rgba(245,230,210,0.06)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)] backdrop-blur-sm">
            <Logo size={250} tone="marfil" />
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
