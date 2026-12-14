import { redirect } from "next/navigation"

import { staffPage } from "../_components/guard"

export default async function AdminHome() {
  const staff = await staffPage(false)
  redirect(staff.role === "admin" ? "/admin/pedidos" : "/admin/entregas")
}
