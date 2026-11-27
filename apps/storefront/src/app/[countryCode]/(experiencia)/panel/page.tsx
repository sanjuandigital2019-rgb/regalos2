import { Metadata } from "next"

import AdminPanel from "@modules/experience/admin-panel"

export const metadata: Metadata = {
  title: "Panel | RegalarIA",
  robots: { index: false, follow: false },
}

export default function PanelPage() {
  return <AdminPanel />
}
