import { ImageResponse } from "next/og"

export const OG_SIZE = { width: 1200, height: 630 }

const GREEN = "#1e6b45"
const GREEN_SOFT = "#e3efe5"
const CORAL = "#ef7b5a"
const PAPER = "#f5f7f2"
const INK = "#13201a"
const MUTED = "#56635c"

/** Trae Outfit de Google Fonts; si no se puede, la imagen usa la letra por defecto. */
async function loadOutfit(weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Outfit:wght@${weight}`
    ).then((r) => r.text())
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1]
    return url ? await fetch(url).then((r) => r.arrayBuffer()) : null
  } catch {
    return null
  }
}

/** Imagen que se ve al compartir el link: el moño con la chispa, el nombre y el eslogan. */
export async function renderShareImage() {
  const [regular, bold] = await Promise.all([loadOutfit(500), loadOutfit(700)])
  const fonts = [
    ...(regular ? [{ name: "Outfit", data: regular, weight: 500 as const }] : []),
    ...(bold ? [{ name: "Outfit", data: bold, weight: 700 as const }] : []),
  ]

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: PAPER,
          padding: 64,
          fontFamily: "Outfit",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 64 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 360,
              height: 360,
              borderRadius: 64,
              background: GREEN_SOFT,
            }}
          >
            <svg width="290" height="290" viewBox="0 0 64 64">
              <g
                fill="none"
                stroke={GREEN}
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
                fill={CORAL}
                stroke={GREEN_SOFT}
                strokeWidth="3"
              />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 600 }}>
            <div
              style={{
                display: "flex",
                fontSize: 104,
                fontWeight: 700,
                letterSpacing: -3,
                lineHeight: 1,
                color: INK,
              }}
            >
              <span>Regalar</span>
              <span style={{ color: GREEN }}>IA</span>
            </div>
            <div
              style={{
                fontSize: 50,
                fontWeight: 500,
                lineHeight: 1.15,
                color: INK,
                marginTop: 30,
                display: "flex",
                flexWrap: "wrap",
              }}
            >
              <span>Regalar bien,&nbsp;</span>
              <span style={{ color: GREEN }}>sin complicaciones.</span>
            </div>
            <div style={{ fontSize: 30, fontWeight: 500, color: MUTED, marginTop: 26 }}>
              Regalos con inteligencia.
            </div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts }
  )
}
