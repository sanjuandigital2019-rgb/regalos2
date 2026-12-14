import "server-only"

import { redirect } from "next/navigation"

import { currentStaff } from "@server/auth/current"

/** Para las paginas del panel: sin sesion va a ingresar; el Guardian solo ve Entregas y Ayuda. */
export async function staffPage(adminOnly = true) {
  const staff = await currentStaff()
  if (!staff) redirect("/admin/ingresar")
  if (adminOnly && staff.role !== "admin") redirect("/admin/entregas")
  return staff
}
