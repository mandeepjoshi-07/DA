import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Count active projects (status: in_progress, active, INPROGRESS, In Progress)
    const activeProjectsCount = await prisma.project.count({
      where: {
        companyId: user.companyId || undefined,
        status: {
          in: [
            'in_progress',
            'active', 
            'INPROGRESS',
            'In Progress',
            'in progress',
            'progress'
          ],
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        activeProjectsCount,
      },
      message: 'Active projects count retrieved successfully',
    });

  } catch (error) {
    console.error('Active projects count error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: 'Failed to retrieve active projects count',
      },
      { status: 500 }
    );
  }
}
