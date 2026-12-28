"use client"

import { useEffect, useImperativeHandle, useRef, useState } from "react"

import { useSound } from "../sound"
import type { GiftStage, StageConfig } from "./stage"

export type BoxStageHandle = {
  stage: () => GiftStage | null
}

type Props = {
  config: StageConfig
  /** Cinta puesta mientras se mira la caja cerrada */
  tied?: boolean
  onSlotClick?: (slot: number) => void
  onReady?: () => void
  /** El navegador no puede dibujar 3D: se muestra la caja dibujada */
  onFallback?: () => void
  className?: string
  ref?: React.Ref<BoxStageHandle>
}

/**
 * La caja 3D. Three.js se carga recién cuando aparece en pantalla, así no pesa en el resto.
 * Si el navegador no puede dibujar 3D, se muestra una caja dibujada.
 */
export default function BoxStage({ config, tied = true, onSlotClick, onReady, onFallback, className, ref }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<GiftStage | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading")
  const sound = useSound()
  const handlers = useRef({ onSlotClick, onReady, onFallback, play: sound.play })
  handlers.current = { onSlotClick, onReady, onFallback, play: sound.play }
  const first = useRef({ config, tied })

  useImperativeHandle(ref, () => ({ stage: () => stage.current }), [])

  useEffect(() => {
    let alive = true
    const fallback = () => {
      if (!alive) return
      setState("fallback")
      handlers.current.onFallback?.()
    }
    import("./stage").then(({ GiftStage, webglAvailable }) => {
      if (!alive || !host.current) return
      if (!webglAvailable()) {
        fallback()
        return
      }
      try {
        const s = new GiftStage(host.current, first.current.config, {
          onSlotClick: (i) => handlers.current.onSlotClick?.(i),
          onSound: (n) => handlers.current.play(n),
        })
        s.setTied(first.current.tied)
        stage.current = s
        setState("ready")
        handlers.current.onReady?.()
      } catch {
        fallback()
      }
    }, fallback)
    return () => {
      alive = false
      stage.current?.dispose()
      stage.current = null
    }
  }, [])

  // Cambió el tamaño, la terminación o la cinta: se rearma la caja (cerrada y vacía)
  const key = `${config.box}|${config.finish}|${config.ribbon}|${config.filling}`
  const lastKey = useRef(key)
  useEffect(() => {
    if (state !== "ready" || !stage.current || key === lastKey.current) return
    lastKey.current = key
    void stage.current.configure(config, tied)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state])

  return (
    <div className={`relative ${className ?? ""}`}>
      <div ref={host} className="absolute inset-0" aria-label="Caja de regalo en 3D: arrastrá para girarla" role="img" />
      {state === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="xp-loader" aria-label="Cargando la caja" />
        </div>
      )}
      {state === "fallback" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <svg viewBox="0 0 120 110" width="160" aria-hidden>
            <rect x="14" y="44" width="92" height="60" rx="6" fill="#4e023f" />
            <rect x="8" y="30" width="104" height="22" rx="5" fill="#6a0d56" />
            <rect x="54" y="30" width="12" height="74" fill="#e4b43a" />
            <path d="M60 30c-14-20-34-14-26-2 4 6 18 4 26 2zM60 30c14-20 34-14 26-2-4 6-18 4-26 2z" fill="#e4b43a" />
          </svg>
          <p className="max-w-xs text-sm text-[var(--brand-muted)]">Tu navegador no muestra la caja en 3D, pero podés seguir armando el regalo igual.</p>
        </div>
      )}
    </div>
  )
}
