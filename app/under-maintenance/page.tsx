import type { Metadata } from "next"
import Image from "next/image"

export const metadata: Metadata = {
  title: "Under Maintenance — DuctArchitect",
  description: "We are currently performing scheduled maintenance. We'll be back shortly.",
}

export default function MaintenancePage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)" }}>
      <div className="max-w-lg w-full text-center space-y-8">

        {/* Logo on white pill */}
        <div className="flex justify-center">
          <div className="bg-white rounded-2xl px-8 py-4 shadow-lg inline-block">
            <Image
              src="/logo.png"
              alt="DuctArchitect"
              width={180}
              height={54}
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* Animated gear */}
        <div className="flex justify-center">
          <div className="relative">
            <svg
              className="w-24 h-24 text-blue-400 animate-spin"
              style={{ animationDuration: "8s" }}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-5 h-5 bg-blue-400 rounded-full animate-ping opacity-40" />
            </div>
          </div>
        </div>

        {/* Text */}
        <div className="space-y-3">
          <h1 className="text-4xl font-bold text-white tracking-tight">
            Under Maintenance
          </h1>
          <p className="text-blue-200 text-lg leading-relaxed">
            We are performing scheduled maintenance to improve your experience.
            We&apos;ll be back online shortly.
          </p>
        </div>

        {/* Status card */}
        <div className="rounded-2xl p-6 space-y-4" style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)" }}>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">Status</span>
            <span className="flex items-center gap-2 text-amber-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block" />
              Maintenance in progress
            </span>
          </div>
          <div className="w-full rounded-full h-1.5" style={{ background: "rgba(255,255,255,0.1)" }}>
            <div className="h-1.5 rounded-full" style={{ width: "60%", background: "linear-gradient(90deg, #3b82f6, #60a5fa)" }} />
          </div>
          <p className="text-slate-400 text-xs text-center">Estimated downtime: a few minutes</p>
        </div>

        {/* Contact */}
        <p className="text-slate-400 text-sm">
          Need urgent help?{" "}
          <a href="mailto:support@ductarchitect.com" className="text-blue-400 hover:text-blue-300 underline underline-offset-2 transition-colors">
            support@ductarchitect.com
          </a>
        </p>

        <p className="text-slate-600 text-xs">
          &copy; {new Date().getFullYear()} DuctArchitect. All rights reserved.
        </p>
      </div>
    </div>
  )
}
