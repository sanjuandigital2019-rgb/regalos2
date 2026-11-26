import { BrandLogo } from "@modules/common/components/logo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function GiftLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--brand-primary-soft)]">
      <header className="flex justify-center py-6">
        <LocalizedClientLink href="/" className="flex items-center">
          <BrandLogo height={40} />
        </LocalizedClientLink>
      </header>
      {children}
    </div>
  )
}
