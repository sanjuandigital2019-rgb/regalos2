type ChispaProps = { size?: number; className?: string }

/** Chispa, la mascota de RegalarIA: una estrellita amarilla con moño ciruela, como en la presentación. */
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
      {/* brillo detrás */}
      <circle cx="32" cy="37" r="22" fill="#fec203" opacity="0.18" />
      {/* estrella */}
      <path
        d="M32 15 C35 28 40 33 55 37 C40 41 35 46 32 60 C29 46 24 41 9 37 C24 33 29 28 32 15 Z"
        fill="#fec203"
        stroke="#fec203"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M32 19 C34 29 37 33 47 36" fill="none" stroke="#fff3c4" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      {/* moño */}
      <g fill="#4e023f">
        <path d="M32 15 C26 8 18 9 20 15 C21 19 28 18 32 15 Z" />
        <path d="M32 15 C38 8 46 9 44 15 C43 19 36 18 32 15 Z" />
        <circle cx="32" cy="15" r="3" />
      </g>
      {/* cara */}
      <ellipse cx="27.5" cy="36" rx="2.6" ry="3.2" fill="#2b0a24" />
      <ellipse cx="36.5" cy="36" rx="2.6" ry="3.2" fill="#2b0a24" />
      <circle cx="28.4" cy="34.8" r="0.9" fill="#fff" />
      <circle cx="37.4" cy="34.8" r="0.9" fill="#fff" />
      <path d="M28.5 42 Q32 45.5 35.5 42" fill="none" stroke="#2b0a24" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="24" cy="41" r="1.8" fill="#f28a6a" opacity="0.5" />
      <circle cx="40" cy="41" r="1.8" fill="#f28a6a" opacity="0.5" />
      {/* destellos */}
      <g stroke="#fec203" strokeWidth="2.4" strokeLinecap="round">
        <path d="M50 8 L48 12" />
        <path d="M56 12 L52 14" />
        <path d="M57 19 L53 19" />
      </g>
    </svg>
  )
}
