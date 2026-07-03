import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, workSessionId, latitude, longitude, accuracy, altitude, speed, heading, companyId } = body;

    // Validate required fields
    if (!userId || !workSessionId || !latitude || !longitude || !companyId) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Verify the work session exists and is active
    const workSession = await prisma.workSession.findFirst({
      where: {
        id: workSessionId,
        workerId: userId,
        status: 'active'
      }
    });

    if (!workSession) {
      return NextResponse.json(
        { success: false, error: 'Active work session not found' },
        { status: 404 }
      );
    }

    // Create location log
    const locationLog = await prisma.locationLog.create({
      data: {
        userId,
        workSessionId,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        accuracy: accuracy ? parseFloat(accuracy) : null,
        altitude: altitude ? parseFloat(altitude) : null,
        speed: speed ? parseFloat(speed) : null,
        heading: heading ? parseFloat(heading) : null,
        companyId,
        timestamp: new Date()
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        id: locationLog.id,
        timestamp: locationLog.timestamp
      }
    });

  } catch (error) {
    console.error('Error tracking location via Socket.IO:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const workSessionId = searchParams.get('workSessionId');
    const userId = searchParams.get('userId');
    const companyId = searchParams.get('companyId');

    if (!workSessionId || !userId || !companyId) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    // Get location logs for the work session
    const locationLogs = await prisma.locationLog.findMany({
      where: {
        workSessionId,
        userId,
        companyId
      },
      orderBy: {
        timestamp: 'desc'
      },
      take: 100 // Limit to last 100 entries
    });

    return NextResponse.json({
      success: true,
      data: {
        locationLogs,
        count: locationLogs.length
      }
    });

  } catch (error) {
    console.error('Error fetching location logs:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}
