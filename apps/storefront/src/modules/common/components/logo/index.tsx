type LogoProps = {
  size?: number
  className?: string
}

// Moño de regalo con una chispa en el nudo: el regalo y la inteligencia que ayuda a elegirlo
export default function Logo({ size = 36, className }: LogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="RegalarIA"
      className={className}
    >
      <g
        fill="none"
        stroke="var(--brand-primary)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M32 33 C 23 13, 7 14, 8 27 C 9 39, 23 40, 32 33 Z" />
        <path d="M32 33 C 41 13, 57 14, 56 27 C 55 39, 41 40, 32 33 Z" />
        <path d="M29 38 L 23 56" />
        <path d="M35 38 L 41 56" />
      </g>
      <path
        d="M32 21 C 33.2 28.5, 35 30.5, 42.5 32 C 35 33.5, 33.2 35.5, 32 43 C 30.8 35.5, 29 33.5, 21.5 32 C 29 30.5, 30.8 28.5, 32 21 Z"
        fill="var(--brand-accent)"
        stroke="var(--brand-paper)"
        strokeWidth="3"
        paintOrder="stroke"
      />
    </svg>
  )
}

/** Nombre de la marca: "Regalar" + "IA" destacado, que también se lee "regalaría". */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      Regalar<b>IA</b>
    </span>
  )
}
