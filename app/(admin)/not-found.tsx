import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { 
  Home, 
  ArrowLeft, 
  Search, 
  FileQuestion,
  FolderKanban,
  Calculator,
  Settings,
  Users
} from "lucide-react"

export default function DashboardNotFound() {
  const quickActions = [
    {
      title: "Projects",
      description: "View and manage your HVAC projects",
      href: "/projects",
      icon: FolderKanban,
      color: "bg-blue-500 hover:bg-blue-600"
    },
    {
      title: "Calculator",
      description: "Access HVAC calculation tools",
      href: "/premium-calculator",
      icon: Calculator,
      color: "bg-green-500 hover:bg-green-600"
    },
    {
      title: "Users",
      description: "Manage team members and permissions",
      href: "/users",
      icon: Users,
      color: "bg-purple-500 hover:bg-purple-600"
    },
    {
      title: "Settings",
      description: "Configure your account settings",
      href: "/settings",
      icon: Settings,
      color: "bg-gray-500 hover:bg-gray-600"
    }
  ]

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
          <FileQuestion className="h-10 w-10 text-red-600 dark:text-red-400" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Page Not Found
        </h1>
        <p className="text-lg text-muted-foreground max-w-md mx-auto">
          The dashboard page you're looking for doesn't exist or has been moved.
        </p>
      </div>

      {/* Main Actions */}
      <Card className="mb-8">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button asChild size="lg" className="min-w-[160px]">
              <Link href="/dashboard" className="flex items-center gap-2">
                <Home className="h-4 w-4" />
                Dashboard Home
              </Link>
            </Button>
            
            <Button asChild variant="outline" size="lg" className="min-w-[160px]">
              <Link href="/projects" className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4" />
                View Projects
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="text-center">Quick Actions</CardTitle>
          <p className="text-center text-muted-foreground">
            Here are some popular pages you might be looking for
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="group p-4 rounded-lg border border-border hover:border-primary/50 transition-all hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-md text-white ${action.color} transition-colors`}>
                    <action.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                      {action.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {action.description}
                    </p>
                  </div>
                  <ArrowLeft className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors rotate-180" />
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Search Suggestion */}
      <div className="mt-8 text-center">
        <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Search className="h-4 w-4" />
          <span>Try searching for what you need in the sidebar navigation</span>
        </div>
      </div>

      {/* Error Details */}
      <div className="mt-8 text-center">
        <details className="inline-block text-left">
          <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
            Technical Details
          </summary>
          <div className="mt-2 p-3 bg-muted rounded-md text-xs text-muted-foreground">
            <p>Error: 404 - Dashboard Page Not Found</p>
            <p>Location: {typeof window !== 'undefined' ? window.location.pathname : 'Unknown'}</p>
            <p>Timestamp: {new Date().toISOString()}</p>
          </div>
        </details>
      </div>
    </div>
  )
}
