import { Metadata } from "next"

import LoginTemplate from "@modules/account/templates/login-template"

export const metadata: Metadata = {
  title: "Ingresar | RegalarIA",
  description: "Ingresá a tu cuenta de RegalarIA.",
}

export default function Login() {
  return <LoginTemplate />
}
