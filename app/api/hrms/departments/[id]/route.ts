import { NextResponse } from "next/server"

// Departments have been replaced by HRMS Roles
export async function GET() {
  return NextResponse.json({
    success: false,
    error: "Departments have been replaced by HRMS Roles. Use /api/hrms/roles instead.",
  }, { status: 410 })
}

export async function POST() {
  return NextResponse.json({
    success: false,
    error: "Departments have been replaced by HRMS Roles. Use /api/hrms/roles instead.",
  }, { status: 410 })
}
