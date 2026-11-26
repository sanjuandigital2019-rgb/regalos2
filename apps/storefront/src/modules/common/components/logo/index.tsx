/* eslint-disable @next/next/no-img-element -- los logos son SVG livianos y fijos: no hace falta optimizarlos */

/** Sobre fondo claro va en ciruela; sobre ciruela, en marfil. Los destellos siempre son amarillos. */
export type LogoTone = "ciruela" | "marfil"

type LogoProps = {
  size?: number
  tone?: LogoTone
  className?: string
}

/** El regalo con circuitos y los cuatro destellos: el regalo y la inteligencia que ayuda a elegirlo. */
export default function Logo({ size = 36, tone = "ciruela", className }: LogoProps) {
  return (
    <img
      src={`/brand/regalaria-icono-${tone}.svg`}
      width={size}
      height={size}
      alt="RegalarIA"
      className={className}
    />
  )
}

// Proporción del logo horizontal (viewBox 1410 x 445)
const HORIZONTAL_RATIO = 1410 / 445

type BrandLogoProps = {
  /** Alto en píxeles; el ancho sale solo */
  height?: number
  tone?: LogoTone
  className?: string
}

/** Logo completo: el regalo y "RegalarIA", con "IA" en amarillo. */
export function BrandLogo({ height = 36, tone = "ciruela", className }: BrandLogoProps) {
  return (
    <img
      src={`/brand/regalaria-horizontal-${tone}.svg`}
      height={height}
      width={Math.round(height * HORIZONTAL_RATIO)}
      alt="RegalarIA"
      className={className}
    />
  )
}

/** Nombre de la marca en texto: "Regalar" + "IA" destacado, que también se lee "regalaría". */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      Regalar<b>IA</b>
    </span>
  )
}
