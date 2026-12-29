import { Metadata } from "next"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const metadata: Metadata = {
  title: "Política de privacidad | RegalarIA",
  description: "Qué datos usa RegalarIA en la web y en la app, para qué y cómo borrarlos.",
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-y-3">
    <h2 className="text-large-semi">{title}</h2>
    {children}
  </section>
)

export default function PrivacyPage() {
  const contact = process.env.CONTACT_EMAIL?.trim()
  return (
    <div className="content-container flex max-w-3xl flex-col gap-y-8 py-12 text-base-regular">
      <header className="flex flex-col gap-y-2">
        <h1 className="text-2xl-semi">Política de privacidad</h1>
        <p className="text-ui-fg-subtle">
          Vale para la tienda web y la app de RegalarIA. Última actualización: 29 de diciembre de 2026.
        </p>
      </header>
      <Section title="Qué datos usamos">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Tu cuenta:</strong> nombre, apellido, email, teléfono y contraseña (la guardamos cifrada, nadie puede
            leerla). Si ingresás con Google, recibimos tu nombre y tu email.
          </li>
          <li>
            <strong>Tus compras:</strong> productos, dirección de entrega, datos de quien recibe, dedicatorias e
            indicaciones para la entrega.
          </li>
          <li>
            <strong>Tus recordatorios:</strong> las personas y fechas importantes que elijas cargar.
          </li>
          <li>
            <strong>Datos técnicos:</strong> la dirección IP, para frenar intentos de ingreso abusivos, y las cookies
            necesarias para mantener tu sesión y tu carrito.
          </li>
        </ul>
        <p>
          Los datos de tu tarjeta los carga y los guarda Mercado Pago: nosotros nunca los vemos. No usamos publicidad ni
          seguimiento de terceros, y no pedimos tu ubicación.
        </p>
      </Section>
      <Section title="Para qué los usamos">
        <p>
          Para preparar, cobrar y entregar tus pedidos, avisarte cómo van, responder devoluciones y recordarte las fechas
          que cargaste. No vendemos tus datos.
        </p>
      </Section>
      <Section title="Con quién se comparten">
        <p>Solo con los servicios que hacen funcionar la tienda, y solo lo que cada uno necesita:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Mercado Pago, para cobrar y devolver pagos.</li>
          <li>Vercel y Supabase, donde funciona la tienda y se guardan los datos.</li>
          <li>Resend, para mandar los emails.</li>
          <li>Georef (Estado argentino) o Google Maps, para ubicar la dirección de entrega.</li>
          <li>Google, si elegís ingresar con tu cuenta de Google.</li>
          <li>
            DeepSeek, si usás la ayuda con inteligencia artificial: recibe el texto que escribís para sugerirte una
            dedicatoria o un regalo.
          </li>
          <li>Quien prepara y entrega tu pedido, que ve la dirección y el teléfono de quien recibe.</li>
        </ul>
        <p>Algunos de estos servicios guardan datos fuera de la Argentina.</p>
      </Section>
      <Section title="La cámara y las fotos en la app">
        <p>
          La app solo accede a la foto que elijas o saques cuando tocás un botón para subirla. Hoy ese botón lo usa el
          equipo de RegalarIA para cargar productos.
        </p>
      </Section>
      <Section title="Cuánto tiempo los guardamos y cómo borrarlos">
        <p>
          Guardamos tu cuenta mientras la uses. Podés{" "}
          <LocalizedClientLink href="/eliminar-cuenta" className="underline">
            eliminar tu cuenta
          </LocalizedClientLink>{" "}
          cuando quieras. Los pedidos se conservan por obligaciones contables y para resolver reclamos.
        </p>
        <p>
          Podés pedir acceso, corrección o eliminación de tus datos según la Ley 25.326. La Agencia de Acceso a la
          Información Pública, órgano de control de esa ley, atiende las denuncias y reclamos por su incumplimiento.
        </p>
      </Section>
      {contact && (
        <Section title="Contacto">
          <p>
            Escribinos a{" "}
            <a href={`mailto:${contact}`} className="underline">
              {contact}
            </a>
            .
          </p>
        </Section>
      )}
    </div>
  )
}
