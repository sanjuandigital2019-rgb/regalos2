import { ImageResponse } from "next/og"

import { LOGO_HORIZONTAL_MARFIL, svgDataUri } from "./brand-svg"

export const OG_SIZE = { width: 1200, height: 630 }

const PLUM = "#4E023F"
const IVORY = "#F5E6D2"
const YELLOW = "#FEC203"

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

/** Imagen que se ve al compartir el link: el logo sobre ciruela y el eslogan. */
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
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: PLUM,
          backgroundImage: `radial-gradient(circle at 85% 15%, rgba(254,194,3,0.22), transparent 45%)`,
          fontFamily: "Outfit",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={svgDataUri(LOGO_HORIZONTAL_MARFIL)} width={760} height={240} alt="" />
        <div
          style={{
            display: "flex",
            fontSize: 54,
            fontWeight: 700,
            letterSpacing: -1,
            color: IVORY,
            marginTop: 44,
          }}
        >
          <span>Regalar bien,&nbsp;</span>
          <span style={{ color: YELLOW }}>sin complicaciones.</span>
        </div>
        <div style={{ fontSize: 28, fontWeight: 500, color: IVORY, opacity: 0.7, marginTop: 18 }}>
          Regalos con inteligencia.
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts }
  )
}
