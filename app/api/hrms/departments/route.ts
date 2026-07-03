import { NextResponse } from "next/server"

// Departments are now managed via HRMS Roles (/api/hrms/roles)
// This endpoint is kept for backward compatibility — redirects to roles
export async function GET() {
  return NextResponse.json({
    success: false,
    error: "Departments have been replaced by HRMS Roles. Use /api/hrms/roles instead.",
    redirectTo: "/api/hrms/roles",
  }, { status: 410 })
}

export async function POST() {
  return NextResponse.json({
    success: false,
    error: "Departments have been replaced by HRMS Roles. Use /api/hrms/roles instead.",
    redirectTo: "/api/hrms/roles",
  }, { status: 410 })
}
