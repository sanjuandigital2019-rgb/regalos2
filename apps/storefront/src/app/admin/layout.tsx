import type { Metadata } from "next"

import "./admin.css"

export const metadata: Metadata = {
  title: "Panel | RegalarIA",
  robots: { index: false, follow: false },
}

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-grey-5 font-sans">{children}</div>
}
