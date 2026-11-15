type ChispaProps = { size?: number; className?: string }

/** Chispa, la mascota de RegalarIA: una cajita de regalo simpática con un moño y una chispa. */
export default function Chispa({ size = 56, className }: ChispaProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="Chispa, la guía de RegalarIA"
      className={className}
    >
      {/* sombra */}
      <ellipse cx="32" cy="59" rx="17" ry="3" fill="#13201a" opacity="0.12" />
      {/* cuerpo */}
      <rect x="11" y="27" width="42" height="29" rx="9" fill="#1e6b45" />
      <rect x="11" y="27" width="42" height="9" rx="4.5" fill="#154f33" />
      <rect x="29" y="27" width="6" height="29" fill="#ef7b5a" opacity="0.9" />
      {/* moño */}
      <g fill="none" stroke="#ef7b5a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 26 C 26 14, 15 15, 17 22 C 19 28, 28 28, 32 26 Z" />
        <path d="M32 26 C 38 14, 49 15, 47 22 C 45 28, 36 28, 32 26 Z" />
      </g>
      <circle cx="32" cy="26" r="3" fill="#ef7b5a" />
      {/* cara */}
      <circle cx="23.5" cy="43" r="4.2" fill="#fff" />
      <circle cx="40.5" cy="43" r="4.2" fill="#fff" />
      <circle cx="24.4" cy="43.6" r="2.1" fill="#13201a" />
      <circle cx="41.4" cy="43.6" r="2.1" fill="#13201a" />
      <path d="M27.5 50 Q 32 54 36.5 50" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      {/* chispa */}
      <path
        d="M55 8 C 55.6 11.4, 56.6 12.4, 60 13 C 56.6 13.6, 55.6 14.6, 55 18 C 54.4 14.6, 53.4 13.6, 50 13 C 53.4 12.4, 54.4 11.4, 55 8 Z"
        fill="#ef7b5a"
      />
    </svg>
  )
}
