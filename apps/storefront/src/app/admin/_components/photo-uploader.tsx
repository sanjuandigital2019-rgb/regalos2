"use client"

import { useRef, useState, useTransition } from "react"

import { uploadProductPhoto } from "../actions"

const MAX_SIDE = 2000
const MAX_BYTES = 4 * 1024 * 1024

/** Achica la foto en el navegador (Vercel no acepta pedidos de mas de 4,5 MB). */
async function shrink(file: File): Promise<File> {
  if (file.size <= 1.5 * 1024 * 1024 && file.type !== "image/png") return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" })
}

export function PhotoUploader({ productId }: { productId: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ ok?: string; error?: string } | null>(null)
  const [pending, start] = useTransition()

  const upload = (files: FileList | null) => {
    if (!files?.length) return
    start(async () => {
      for (const original of Array.from(files).slice(0, 10)) {
        const file = await shrink(original)
        if (file.size > MAX_BYTES) {
          setMessage({ error: `${original.name} pesa demasiado aun achicada. Probá con otra foto.` })
          continue
        }
        const data = new FormData()
        data.set("product_id", productId)
        data.set("file", file)
        const result = await uploadProductPhoto(null, data)
        setMessage(result)
        if (result?.error) break
      }
      if (input.current) input.current.value = ""
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        disabled={pending}
        onChange={(e) => upload(e.target.files)}
        className="text-sm"
      />
      {pending && <span className="text-sm text-grey-50">Subiendo…</span>}
      {!pending && message?.error && <span className="text-sm text-red-700">{message.error}</span>}
      {!pending && message?.ok && <span className="text-sm text-green-700">{message.ok}</span>}
    </div>
  )
}
