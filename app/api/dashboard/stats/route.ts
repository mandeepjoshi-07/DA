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

    // Get all projects for the user's company
    const projects = await prisma.project.findMany({
      where: {
        companyId: user.companyId || undefined,
      },
      include: {
        projectManager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    // Count active projects (status: in_progress, active, INPROGRESS, In Progress)
    const activeProjects = projects.filter(project => {
      const status = project.status?.toLowerCase();
      return (
        status === 'in_progress' ||
        status === 'active' ||
        status === 'inprogress' ||
        status === 'in progress' ||
        status === 'progress'
      );
    });

    // Count projects by status
    const statusCounts = projects.reduce((acc, project) => {
      const status = project.status?.toLowerCase() || 'unknown';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Count projects by priority
    const priorityCounts = projects.reduce((acc, project) => {
      const priority = project.priority?.toLowerCase() || 'unknown';
      acc[priority] = (acc[priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Count projects by type
    const typeCounts = projects.reduce((acc, project) => {
      const type = project.projectType?.toLowerCase() || 'unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Get recent projects (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentProjects = projects.filter(project => 
      project.createdAt >= thirtyDaysAgo
    );

    // Get projects starting this week
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    const projectsStartingThisWeek = projects.filter(project => {
      if (!project.startDate) return false;
      const startDate = new Date(project.startDate);
      return startDate >= startOfWeek && startDate < endOfWeek;
    });

    // Get overdue projects (past end date and not completed)
    const overdueProjects = projects.filter(project => {
      if (!project.endDate) return false;
      const endDate = new Date(project.endDate);
      const status = project.status?.toLowerCase();
      const isCompleted = status === 'completed' || status === 'finished' || status === 'done';
      return endDate < now && !isCompleted;
    });

    // Calculate completion rate
    const completedProjects = projects.filter(project => {
      const status = project.status?.toLowerCase();
      return status === 'completed' || status === 'finished' || status === 'done';
    });

    const completionRate = projects.length > 0 
      ? Math.round((completedProjects.length / projects.length) * 100) 
      : 0;

    // Get project manager stats
    const projectManagerStats = projects.reduce((acc, project) => {
      if (project.projectManager) {
        const managerId = project.projectManager.id;
        if (!acc[managerId]) {
          acc[managerId] = {
            id: managerId,
            name: `${project.projectManager.firstName} ${project.projectManager.lastName}`,
            email: project.projectManager.email,
            totalProjects: 0,
            activeProjects: 0,
          };
        }
        acc[managerId].totalProjects++;
        
        const status = project.status?.toLowerCase();
        if (status === 'in_progress' || status === 'active' || status === 'inprogress' || status === 'in progress') {
          acc[managerId].activeProjects++;
        }
      }
      return acc;
    }, {} as Record<string, any>);

    const stats = {
      totalProjects: projects.length,
      activeProjects: activeProjects.length,
      completedProjects: completedProjects.length,
      recentProjects: recentProjects.length,
      projectsStartingThisWeek: projectsStartingThisWeek.length,
      overdueProjects: overdueProjects.length,
      completionRate,
      statusCounts,
      priorityCounts,
      typeCounts,
      projectManagerStats: Object.values(projectManagerStats),
      activeProjectsList: activeProjects.map(project => ({
        id: project.id,
        name: project.name,
        status: project.status,
        priority: project.priority,
        projectType: project.projectType,
        startDate: project.startDate,
        endDate: project.endDate,
        projectManager: project.projectManager,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })),
    };

    return NextResponse.json({
      success: true,
      data: stats,
      message: 'Dashboard stats retrieved successfully',
    });

  } catch (error) {
    console.error('Dashboard stats error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: 'Failed to retrieve dashboard stats',
      },
      { status: 500 }
    );
  }
}