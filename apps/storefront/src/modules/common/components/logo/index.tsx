type LogoProps = {
  size?: number
  className?: string
}

// Lazo de regalo: dos lobulos y un nudo, en bordo y laton
export default function Logo({ size = 36, className }: LogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="Regalos"
      className={className}
    >
      <g
        fill="none"
        stroke="var(--brand-wine)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M32 33 C 21 8, 3 15, 6 31 C 9 47, 23 52, 32 33 Z" />
        <path d="M32 33 C 43 8, 61 15, 58 31 C 55 47, 41 52, 32 33 Z" />
        <path d="M31 36 L24 58" />
        <path d="M33 36 L40 58" />
      </g>
      <circle cx="32" cy="33" r="4.4" fill="var(--brand-brass)" />
    </svg>
  )
}
