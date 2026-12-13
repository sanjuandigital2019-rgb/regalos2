import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import http from "http"

jest.setTimeout(180 * 1000)

const EMAIL = "admin@regalos.test"
const PASSWORD = "regalos-test"

async function adminHeaders(api: any, container: MedusaContainer) {
  const user = await container.resolve(Modules.USER).createUsers({ email: EMAIL })
  await api.post("/auth/user/emailpass/register", { email: EMAIL, password: PASSWORD })
  const auth = container.resolve(Modules.AUTH)
  const [identity] = await auth.listProviderIdentities({ entity_id: EMAIL, provider: "emailpass" })
  await auth.updateAuthIdentities({ id: identity.auth_identity_id!, app_metadata: { user_id: user.id } })
  const { data } = await api.post("/auth/user/emailpass", { email: EMAIL, password: PASSWORD })
  return { headers: { authorization: `Bearer ${data.token}` } }
}

// PNG de 1x1 real
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
)

const form = (name: string, type: string, content: Buffer | string) => {
  const data = new FormData()
  data.append("files", new Blob([typeof content === "string" ? content : new Uint8Array(content)], { type }), name)
  return data
}

/** Declara un archivo enorme y espera la respuesta sin mandarlo: se tiene que cortar antes de leerlo */
function declareHugeUpload(baseURL: string, token: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = new URL("/admin/uploads", baseURL)
    const req = http.request(url, {
      method: "POST",
      headers: {
        authorization: token,
        "content-type": "multipart/form-data; boundary=x",
        "content-length": String(500 * 1024 * 1024),
      },
    })
    req.on("response", (res) => {
      resolve(res.statusCode ?? 0)
      req.destroy()
    })
    req.on("error", reject)
    req.write("--x\r\n")
  })
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (e: any) {
    return { status: e.response?.status, message: e.response?.data?.message as string }
  }
  throw new Error("Se esperaba un error")
}

medusaIntegrationTestRunner({
  inApp: true,
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("el panel sube fotos y rechaza lo que no es una imagen", async () => {
      const admin = await adminHeaders(api, getContainer())

      const ok = await api.post("/admin/uploads", form("taza.png", "image/png", PNG), admin)
      expect(ok.status).toBe(200)
      expect(ok.data.files[0].url).toMatch(/taza.*\.png$/)

      const svg = await errorOf(
        api.post(
          "/admin/uploads",
          form("foto.svg", "image/svg+xml", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
          admin
        )
      )
      expect(svg).toEqual({ status: 400, message: "foto.svg no es una foto válida. Subí JPG, PNG, WebP o AVIF." })

      // Un texto con nombre y tipo de foto tampoco pasa: se mira el contenido
      const fake = await errorOf(api.post("/admin/uploads", form("falsa.png", "image/png", "<html>hola</html>"), admin))
      expect(fake.status).toBe(400)

      // Un archivo de 500 MB se rechaza por lo que declara, sin llegar a memoria
      expect(await declareHugeUpload(api.defaults.baseURL, admin.headers.authorization)).toBe(413)

      // La foto subida queda como imagen del producto
      const { data } = await api.post(
        "/admin/products",
        {
          title: "Taza",
          thumbnail: ok.data.files[0].url,
          images: [{ url: ok.data.files[0].url }],
          options: [{ title: "Presentación", values: ["Única"] }],
          variants: [
            { title: "Taza", options: { Presentación: "Única" }, prices: [{ currency_code: "ars", amount: 7000 }] },
          ],
        },
        admin
      )
      expect(data.product.thumbnail).toBe(ok.data.files[0].url)
    })
  },
})
