import { ImageResponse } from "next/og"

export const OG_SIZE = { width: 1200, height: 630 }

const WINE = "#6e1f30"
const BRASS = "#9a7f3f"

/** Imagen que se ve al compartir el link: el moño de la marca y el eslogan. */
export function renderShareImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f1f2ef",
          fontFamily: "Georgia, serif",
          padding: 64,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 72 }}>
          <svg width="340" height="340" viewBox="0 0 64 64">
            <g
              fill="none"
              stroke={WINE}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M32 33 C 21 8, 3 15, 6 31 C 9 47, 23 52, 32 33 Z" />
              <path d="M32 33 C 43 8, 61 15, 58 31 C 55 47, 41 52, 32 33 Z" />
              <path d="M31 36 L24 58" />
              <path d="M33 36 L40 58" />
            </g>
            <circle cx="32" cy="33" r="4.4" fill={BRASS} />
          </svg>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 560 }}>
            <div
              style={{
                fontSize: 30,
                letterSpacing: 10,
                textTransform: "uppercase",
                color: "#586065",
              }}
            >
              Regalos
            </div>
            <div
              style={{
                fontSize: 84,
                lineHeight: 1.05,
                color: "#14181b",
                marginTop: 18,
                display: "flex",
                flexWrap: "wrap",
              }}
            >
              <span>El regalo justo,&nbsp;</span>
              <span style={{ color: WINE, fontStyle: "italic" }}>sin vueltas.</span>
            </div>
            <div style={{ fontSize: 30, color: "#586065", marginTop: 28 }}>
              Lo armamos y lo llevamos a la puerta.
            </div>
          </div>
        </div>
      </div>
    ),
    OG_SIZE
  )
}
