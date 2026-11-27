"use client"

import { useEffect, useRef, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BrandLogo } from "@modules/common/components/logo"
import BoxStage, { BoxStageHandle } from "./box3d/box-stage"
import type { BoxCode, FinishId, RibbonId } from "./catalog"
import { decodeGift, GiftPayload } from "./gift-link"
import { LetterPaper, useHandwriting } from "./letter"
import { useSound } from "./sound"
import { GoldButton, GoldDust } from "./ui"

/** Lo que ve quien recibe el regalo al escanear el QR: la caja se abre y aparece la carta a mano. Sin precios. */
export default function OpenGift({ data }: { data: string }) {
  const [gift, setGift] = useState<GiftPayload | null | undefined>(undefined)
  const [phase, setPhase] = useState<"closed" | "opening" | "letter">("closed")
  const stageRef = useRef<BoxStageHandle>(null)
  const sound = useSound()
  const hand = useHandwriting(() => sound.play("write"))
  const [started, setStarted] = useState(false)

  useEffect(() => {
    decodeGift(data).then(setGift)
  }, [data])

  async function open() {
    if (!gift) return
    setPhase("opening")
    if (!sound.enabled && !sound.asked) sound.enable()
    const st = stageRef.current?.stage()
    if (st) {
      await st.untie()
      await st.open()
      await st.fillInstant(gift.i)
      await st.wait(0.6)
    }
    setPhase("letter")
    sound.play("sparkle")
    setTimeout(() => {
      setStarted(true)
      hand.write(gift.m || "Te mandé este regalo con mucho cariño.")
    }, 700)
  }

  if (gift === undefined) {
    return (
      <div className="xp-theatre flex min-h-screen items-center justify-center">
        <div className="xp-loader" />
      </div>
    )
  }
  if (gift === null) {
    return (
      <div className="xp-theatre flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <BrandLogo height={36} tone="marfil" />
        <p className="max-w-sm text-[rgba(245,230,210,0.8)]">No pudimos leer este regalo. Probá escanear el QR de nuevo.</p>
      </div>
    )
  }

  const valid = (v: string, list: string[]) => list.includes(v)
  const config = {
    box: (valid(gift.b, ["S", "M", "L"]) ? gift.b : "M") as BoxCode,
    finish: (valid(gift.fi, ["ciruela", "marfil", "kraft"]) ? gift.fi : "ciruela") as FinishId,
    ribbon: (valid(gift.r, ["dorado", "ciruela", "natural"]) ? gift.r : "dorado") as RibbonId,
    filling: "#c8a46e",
  }
  const from = gift.f.trim()

  return (
    <div className="xp-theatre relative min-h-screen overflow-hidden">
      <GoldDust />
      <header className="relative z-10 flex justify-center py-6">
        <LocalizedClientLink href="/">
          <BrandLogo height={32} tone="marfil" className="h-8 w-auto" />
        </LocalizedClientLink>
      </header>
      <main className="content-container relative z-10 flex flex-col items-center gap-6 pb-16 text-center">
        <h1 className="font-serif-xp text-4xl font-semibold leading-tight small:text-6xl">
          {gift.t.trim() ? `${gift.t.trim()}, ` : ""}
          <span className="xp-gold-text">te llegó un regalo</span>
        </h1>
        <p className="text-lg text-[rgba(245,230,210,0.75)]">{from ? `Te lo manda ${from}, con todo su cariño.` : "Alguien que te quiere te lo manda."}</p>
        <div className={`relative w-full max-w-3xl transition-all duration-700 ${phase === "letter" ? "h-[260px] small:h-[320px]" : "h-[380px] small:h-[480px]"}`}>
          <BoxStage ref={stageRef} className="h-full w-full" config={config} tied />
        </div>
        {phase === "closed" && (
          <GoldButton onClick={open} className="xp-pop !min-h-[56px] !px-10 !text-lg">
            Abrir mi regalo ✨
          </GoldButton>
        )}
        {phase === "letter" && (
          <div className="xp-rise w-full max-w-2xl text-left">
            <LetterPaper to={gift.t} from={gift.f} text={hand.value ?? (started ? gift.m || "Te mandé este regalo con mucho cariño." : "")} font={gift.ft} caret={hand.writing} audioSeconds={gift.a} placeholder="" />
            {!!gift.a && (
              <p className="mt-4 text-center text-sm text-[rgba(245,230,210,0.7)]">
                Este regalo trae un mensaje de voz de {Math.round(gift.a)} segundos. En la tienda en línea se escucha acá mismo.
              </p>
            )}
            <div className="mt-8 flex justify-center">
              <LocalizedClientLink href="/" className="text-sm font-semibold text-[var(--brand-accent)] hover:underline">
                ¿Querés devolver el gesto? Regalá con RegalarIA →
              </LocalizedClientLink>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
