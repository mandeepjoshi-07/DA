"use client"

import { useRecentProjects } from "@/hooks/use-recent-projects"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Clock, Building2, AlertCircle } from "lucide-react"
import Link from "next/link"

export function RecentProjectsTest() {
  const { projects, loading, error } = useRecentProjects(5)

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-red-600">Error Loading Projects</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{error}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Recent Projects
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 border rounded-lg">
                <Skeleton className="h-8 w-8" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-5 w-16" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No projects found. Create your first project to get started.
          </p>
        ) : (
          <div className="space-y-2">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={project.url}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                {project.priority === "high" ? (
                  <AlertCircle className="h-5 w-5 text-red-500" />
                ) : (
                  <Building2 className="h-5 w-5 text-blue-500" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{project.name}</div>
                  <div className="text-sm text-muted-foreground truncate">
                    {project.clientName}
                  </div>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {project.status == "Pending" ? "Pending" : project.status}
                </Badge>
              </Link>
            ))}
            <Link
              href="/projects"
              className="block text-center text-sm text-muted-foreground hover:text-foreground py-2"
            >
              View all projects →
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
