import { redirect } from "next/navigation"

/** Mi RegalarIA ahora es la sección de personas y fechas de la cuenta */
export default async function MyRegalarIAPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  redirect(`/${countryCode}/account/personas`)
}
