import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata = {
  title: "Associate Portal - DuctArchitect",
  description: "Associate portal for project management and location tracking",
}

export default function WorkerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="worker-portal">
      {children}
    </div>
  )
}
