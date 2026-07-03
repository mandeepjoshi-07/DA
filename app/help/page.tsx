import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BookOpen, Video, MessageCircle, Search, Calculator, Users, FileText, Settings, HelpCircle, Play, ExternalLink } from "lucide-react"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"

export default function HelpPage() {
  const helpCategories = [
    {
      icon: Calculator,
      title: "Getting Started",
      description: "Learn the basics of Duct Architect and set up your first project",
      articles: [
        "Creating your first project",
        "Understanding the dashboard",
        "Basic navigation",
        "Account settings",
      ],
    },
    {
      icon: Users,
      title: "User Management",
      description: "Manage team members, roles, and permissions",
      articles: [
        "Adding team members",
        "Setting user roles",
        "Managing permissions",
        "Team collaboration",
      ],
    },
    {
      icon: FileText,
      title: "Projects & Workflows",
      description: "Create and manage HVAC projects efficiently",
      articles: [
        "Creating new projects",
        "Project templates",
        "Workflow stages",
        "Project collaboration",
      ],
    },
    {
      icon: Calculator,
      title: "Calculations",
      description: "Master HVAC calculations and heat load analysis",
      articles: [
        "Heat load calculations",
        "Duct sizing",
        "Air flow analysis",
        "Calculation reports",
      ],
    },
    {
      icon: Settings,
      title: "System Settings",
      description: "Configure your account and system preferences",
      articles: [
        "Company settings",
        "Billing & subscriptions",
        "Integration setup",
        "Security settings",
      ],
    },
    {
      icon: HelpCircle,
      title: "Troubleshooting",
      description: "Common issues and their solutions",
      articles: [
        "Login problems",
        "Calculation errors",
        "Data import issues",
        "Performance optimization",
      ],
    },
  ]

  const quickActions = [
    {
      title: "Video Tutorials",
      description: "Watch step-by-step guides",
      icon: Video,
      href: "/help/videos",
      color: "bg-blue-500",
    },
    {
      title: "Live Chat",
      description: "Get instant help from our team",
      icon: MessageCircle,
      href: "/contact",
      color: "bg-green-500",
    },
    {
      title: "Documentation",
      description: "Comprehensive guides and API docs",
      icon: BookOpen,
      href: "/docs",
      color: "bg-purple-500",
    },
    {
      title: "Contact Support",
      description: "Submit a support ticket",
      icon: MessageCircle,
      href: "/contact",
      color: "bg-orange-500",
    },
  ]

  const youtubeVideos = [
    {
      title: "HVAC Duct Design Fundamentals",
      description: "Learn the basics of duct design, sizing, and layout principles for HVAC systems",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "15:30",
      category: "Duct Design",
      level: "Beginner"
    },
    {
      title: "Duct Sizing Calculations",
      description: "Step-by-step guide to calculating duct sizes using friction loss and velocity methods",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "22:45",
      category: "Calculations",
      level: "Intermediate"
    },
    {
      title: "Ductwork Installation Best Practices",
      description: "Professional tips and techniques for proper ductwork installation and sealing",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "18:20",
      category: "Installation",
      level: "Advanced"
    },
    {
      title: "Air Flow Analysis and Balancing",
      description: "Understanding air flow patterns, pressure drops, and system balancing techniques",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "25:10",
      category: "Analysis",
      level: "Intermediate"
    },
    {
      title: "Duct Material Selection Guide",
      description: "Choosing the right duct materials for different applications and environments",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "12:35",
      category: "Materials",
      level: "Beginner"
    },
    {
      title: "Advanced Duct Calculation Methods",
      description: "Advanced calculation techniques including equal friction and static regain methods",
      thumbnail: "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg", // Replace with actual video thumbnail
      videoId: "dQw4w9WgXcQ", // Replace with actual video ID
      duration: "30:15",
      category: "Calculations",
      level: "Advanced"
    }
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <PublicHeader />

      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            How can we <span className="text-blue-600">help you?</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Find answers to common questions, learn new features, and get the most out of Duct Architect.
          </p>
          
          {/* Search Bar */}
          <div className="max-w-2xl mx-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Search for help articles, tutorials, or features..."
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Quick Actions</h2>
            <p className="text-lg text-gray-600">
              Get help fast with these quick access options
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {quickActions.map((action, index) => (
              <div key={index}>
                <Link href={action.href}>
                  <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardContent className="pt-6 text-center">
                      <div className={`${action.color} w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-4`}>
                        <action.icon className="h-6 w-6 text-white" />
                      </div>
                      <h3 className="font-semibold text-lg mb-2">{action.title}</h3>
                      <p className="text-gray-600 text-sm">{action.description}</p>
                    </CardContent>
                  </Card>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* YouTube Videos Section */}
      <section className="py-16 bg-gradient-to-r from-red-50 to-pink-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center mb-4">
              <Video className="h-8 w-8 text-red-600 mr-3" />
              <h2 className="text-3xl font-bold text-gray-900">YouTube Tutorials</h2>
            </div>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Watch our comprehensive video tutorials on duct design and calculations. 
              Learn from industry experts with step-by-step guides.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            {youtubeVideos.map((video, index) => (
              <Card key={index} className="overflow-hidden hover:shadow-xl transition-all duration-300 group">
                <div className="relative">
                  <img 
                    src={video.thumbnail} 
                    alt={video.title}
                    className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-300 flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <div className="bg-red-600 text-white rounded-full p-4 shadow-lg">
                        <Play className="h-6 w-6" />
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-3 right-3 bg-black bg-opacity-75 text-white px-2 py-1 rounded text-sm font-medium">
                    {video.duration}
                  </div>
                  <div className="absolute bottom-3 left-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      video.level === 'Beginner' ? 'bg-green-100 text-green-800' :
                      video.level === 'Intermediate' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {video.level}
                    </span>
                  </div>
                </div>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-blue-600 bg-blue-100 px-2 py-1 rounded">
                      {video.category}
                    </span>
                    <ExternalLink className="h-4 w-4 text-gray-400" />
                  </div>
                  <h3 className="font-bold text-lg mb-3 line-clamp-2 group-hover:text-red-600 transition-colors">
                    {video.title}
                  </h3>
                  <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                    {video.description}
                  </p>
                  <a
                    href={`https://www.youtube.com/watch?v=${video.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-red-600 hover:text-red-700 font-medium text-sm transition-colors"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Watch on YouTube
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
          
          <div className="text-center mt-12">
            <a
              href="https://www.youtube.com/channel/your-channel-id"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center bg-red-600 hover:bg-red-700 text-white font-semibold px-8 py-3 rounded-lg transition-colors"
            >
              <Video className="h-5 w-5 mr-2" />
              Visit Our YouTube Channel
              <ExternalLink className="h-4 w-4 ml-2" />
            </a>
          </div>
        </div>
      </section>

      {/* Help Categories */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Help Categories</h2>
            <p className="text-lg text-gray-600">
              Browse help articles by category
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            {helpCategories.map((category, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <category.icon className="h-12 w-12 text-blue-600 mb-4" />
                  <CardTitle>{category.title}</CardTitle>
                  <CardDescription className="text-base">{category.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {category.articles.map((article, articleIndex) => (
                      <li key={articleIndex}>
                        <Link 
                          href={`/help/${category.title.toLowerCase().replace(/\s+/g, '-')}/${article.toLowerCase().replace(/\s+/g, '-')}`}
                          className="text-blue-600 hover:text-blue-800 text-sm block py-1"
                        >
                          {article}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Articles */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Popular Help Articles</h2>
            <p className="text-lg text-gray-600">
              Most frequently viewed help content
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {[
              "How to create your first HVAC project",
              "Understanding heat load calculations",
              "Setting up team collaboration",
              "Importing data from Excel",
              "Configuring email notifications",
              "Troubleshooting common issues",
            ].map((article, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-lg mb-3">{article}</h3>
                  <Link 
                    href={`/help/article/${index + 1}`}
                    className="text-blue-600 hover:text-blue-800 font-medium"
                  >
                    Read Article →
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Still Need Help */}
      <section className="py-20 bg-blue-600 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Still Need Help?</h2>
          <p className="text-xl mb-8 opacity-90">
            Can't find what you're looking for? Our support team is here to help.
          </p>
          <div className="flex justify-center gap-4">
            <Link href="/contact">
              <Button size="lg" variant="secondary" className="px-8">
                Contact Support
              </Button>
            </Link>
            <Link href="/contact">
              <Button size="lg" variant="outline" className="px-8 bg-transparent border-white text-white hover:bg-white hover:text-blue-600">
                Live Chat
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
