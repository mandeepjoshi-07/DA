import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { z } from "zod"

const geocodeSchema = z.object({
  address: z.string().min(1, "Address is required")
})

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Check if user is a worker
    if (user.role !== "worker") {
      return NextResponse.json(
        { success: false, error: "Worker access required" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = geocodeSchema.parse(body)
    const { address } = validatedData

    // For demo purposes, we'll use a mock geocoding service
    // In production, you would integrate with Google Maps API, OpenStreetMap, or similar
    const mockGeocoding = {
      latitude: 28.6139 + (Math.random() - 0.5) * 0.1, // Delhi area with some randomness
      longitude: 77.2090 + (Math.random() - 0.5) * 0.1,
      formattedAddress: address,
      accuracy: "APPROXIMATE"
    }

    // In production, replace this with actual geocoding service:
    /*
    const geocodingResponse = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${process.env.GOOGLE_MAPS_API_KEY}`
    )
    const geocodingData = await geocodingResponse.json()
    
    if (geocodingData.status !== 'OK' || !geocodingData.results.length) {
      return NextResponse.json(
        { success: false, error: "Address not found" },
        { status: 404 }
      )
    }
    
    const location = geocodingData.results[0].geometry.location
    const formattedAddress = geocodingData.results[0].formatted_address
    */

    return NextResponse.json({
      success: true,
      data: {
        coordinates: {
          latitude: mockGeocoding.latitude,
          longitude: mockGeocoding.longitude
        },
        formattedAddress: mockGeocoding.formattedAddress,
        accuracy: mockGeocoding.accuracy
      }
    })
  } catch (error) {
    console.error("Geocoding error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: error.errors[0].message,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
