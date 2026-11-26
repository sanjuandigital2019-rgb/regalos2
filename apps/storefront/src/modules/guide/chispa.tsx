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
      <ellipse cx="32" cy="59" rx="17" ry="3" fill="#2b0a24" opacity="0.14" />
      {/* cuerpo */}
      <rect x="11" y="27" width="42" height="29" rx="9" fill="#4e023f" />
      <rect x="11" y="27" width="42" height="9" rx="4.5" fill="#36012b" />
      <rect x="29" y="27" width="6" height="29" fill="#fec203" opacity="0.9" />
      {/* moño */}
      <g fill="none" stroke="#fec203" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 26 C 26 14, 15 15, 17 22 C 19 28, 28 28, 32 26 Z" />
        <path d="M32 26 C 38 14, 49 15, 47 22 C 45 28, 36 28, 32 26 Z" />
      </g>
      <circle cx="32" cy="26" r="3" fill="#fec203" />
      {/* cara */}
      <circle cx="23.5" cy="43" r="4.2" fill="#f5e6d2" />
      <circle cx="40.5" cy="43" r="4.2" fill="#f5e6d2" />
      <circle cx="24.4" cy="43.6" r="2.1" fill="#2b0a24" />
      <circle cx="41.4" cy="43.6" r="2.1" fill="#2b0a24" />
      <path d="M27.5 50 Q 32 54 36.5 50" fill="none" stroke="#f5e6d2" strokeWidth="2.2" strokeLinecap="round" />
      {/* chispa */}
      <path
        d="M55 8 C 55.6 11.4, 56.6 12.4, 60 13 C 56.6 13.6, 55.6 14.6, 55 18 C 54.4 14.6, 53.4 13.6, 50 13 C 53.4 12.4, 54.4 11.4, 55 8 Z"
        fill="#fec203"
      />
    </svg>
  )
}
