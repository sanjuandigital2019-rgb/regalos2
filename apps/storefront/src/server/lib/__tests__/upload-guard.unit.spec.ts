import { MAX_UPLOAD_FILE_BYTES, uploadProblem } from "../upload-guard"

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")])

const file = (originalname: string, mimetype: string, buffer: Buffer, size = buffer.length) => ({
  originalname,
  mimetype,
  buffer,
  size,
})

describe("uploadProblem", () => {
  it("acepta JPG, PNG y WebP reales", () => {
    expect(uploadProblem(file("a.png", "image/png", PNG))).toBeNull()
    expect(uploadProblem(file("a.JPG", "image/jpeg", JPG))).toBeNull()
    expect(uploadProblem(file("a.jpeg", "image/jpeg", JPG))).toBeNull()
    expect(uploadProblem(file("a.webp", "image/webp", WEBP))).toBeNull()
  })

  it("rechaza SVG, HTML y archivos disfrazados", () => {
    expect(uploadProblem(file("a.svg", "image/svg+xml", Buffer.from("<svg/>")))).toContain("no es una foto válida")
    expect(uploadProblem(file("a.png", "image/png", Buffer.from("<html>")))).toContain("no es una foto válida")
    // El contenido es PNG pero el nombre dice otra cosa
    expect(uploadProblem(file("a.html", "image/png", PNG))).toContain("no es una foto válida")
    expect(uploadProblem(file("a.png", "image/jpeg", PNG))).toContain("no es una foto válida")
  })

  it("rechaza fotos de mas de 8 MB", () => {
    expect(uploadProblem(file("grande.png", "image/png", PNG, MAX_UPLOAD_FILE_BYTES + 1))).toContain("pesa más de 8 MB")
  })
})
