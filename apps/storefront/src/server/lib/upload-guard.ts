/**
 * Reglas para las fotos que se suben desde el panel. Sin limites un archivo
 * enorme tira el servidor, y un SVG o un HTML subido como "foto" podria
 * ejecutar codigo al abrirse. Solo pasan imagenes de verdad.
 *
 * Vercel corta los pedidos de mas de 4,5 MB: el panel achica la foto en el
 * navegador antes de subirla y manda una por vez.
 */

export const MAX_UPLOAD_FILE_BYTES = 4 * 1024 * 1024
export const MAX_UPLOAD_FILES = 10
/** Lo que puede pesar el pedido entero: los archivos mas el armado del formulario */
export const MAX_UPLOAD_REQUEST_BYTES = MAX_UPLOAD_FILES * MAX_UPLOAD_FILE_BYTES + 64 * 1024

export const UPLOAD_TYPES_LABEL = "JPG, PNG, WebP o AVIF"

type ImageType = { mime: string; extensions: string[]; matches: (b: Buffer) => boolean }

const ascii = (b: Buffer, start: number, text: string) =>
  b.length >= start + text.length && b.toString("latin1", start, start + text.length) === text

const IMAGE_TYPES: ImageType[] = [
  {
    mime: "image/jpeg",
    extensions: ["jpg", "jpeg"],
    matches: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: "image/png",
    extensions: ["png"],
    matches: (b) =>
      b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  { mime: "image/webp", extensions: ["webp"], matches: (b) => ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP") },
  {
    mime: "image/avif",
    extensions: ["avif"],
    matches: (b) => ascii(b, 4, "ftyp") && (ascii(b, 8, "avif") || ascii(b, 8, "avis")),
  },
]

export type UploadedFile = { originalname: string; mimetype: string; size: number; buffer?: Buffer }

/** Devuelve el problema de un archivo, o null si es una imagen permitida */
export function uploadProblem(file: UploadedFile): string | null {
  const name = file.originalname || "El archivo"
  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    return `${name} pesa más de ${MAX_UPLOAD_FILE_BYTES / 1024 / 1024} MB. Achicala antes de subirla.`
  }
  const extension = name.toLowerCase().split(".").pop() ?? ""
  const type = IMAGE_TYPES.find((t) => t.mime === file.mimetype.toLowerCase())
  // El tipo que dice el navegador, la extension y el contenido real tienen que coincidir
  if (!type || !type.extensions.includes(extension) || !file.buffer || !type.matches(file.buffer)) {
    return `${name} no es una foto válida. Subí ${UPLOAD_TYPES_LABEL}.`
  }
  return null
}
