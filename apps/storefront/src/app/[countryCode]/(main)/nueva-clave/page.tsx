import { Metadata } from "next"

import ResetPasswordForm from "@modules/account/components/reset-password"

export const metadata: Metadata = {
  title: "Nueva contraseña | RegalarIA",
  robots: { index: false },
}

export default async function NewPasswordPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams
  return (
    <div className="content-container flex justify-center py-16">
      <ResetPasswordForm token={typeof token === "string" ? token.slice(0, 200) : ""} />
    </div>
  )
}
