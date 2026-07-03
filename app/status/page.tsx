import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle, AlertCircle, XCircle, Clock, Activity } from "lucide-react"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"

export default function StatusPage() {
  const systemStatus = {
    overall: "operational",
    lastUpdated: new Date().toISOString(),
    uptime: "99.9%",
  }

  const services = [
    {
      name: "Web Application",
      status: "operational",
      description: "Main web interface and dashboard",
      lastIncident: null,
    },
    {
      name: "API Services",
      status: "operational",
      description: "REST API and backend services",
      lastIncident: null,
    },
    {
      name: "Database",
      status: "operational",
      description: "Primary database and data storage",
      lastIncident: null,
    },
    {
      name: "Email Service",
      status: "operational",
      description: "Email notifications and delivery",
      lastIncident: null,
    },
    {
      name: "File Storage",
      status: "operational",
      description: "Document and file management",
      lastIncident: null,
    },
    {
      name: "Authentication",
      status: "operational",
      description: "User login and security services",
      lastIncident: null,
    },
  ]

  const recentIncidents = [
    {
      id: 1,
      title: "Scheduled Maintenance - Database Optimization",
      status: "resolved",
      date: "2024-01-10",
      description: "Planned maintenance to optimize database performance. All services were restored within the scheduled window.",
      duration: "2 hours",
      affectedServices: ["Database", "API Services"],
    },
    {
      id: 2,
      title: "Email Service Interruption",
      status: "resolved",
      date: "2024-01-05",
      description: "Brief interruption in email delivery due to SMTP provider issues. Service was restored automatically.",
      duration: "45 minutes",
      affectedServices: ["Email Service"],
    },
  ]

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "operational":
        return <CheckCircle className="h-5 w-5 text-green-600" />
      case "degraded":
        return <AlertCircle className="h-5 w-5 text-yellow-600" />
      case "outage":
        return <XCircle className="h-5 w-5 text-red-600" />
      case "maintenance":
        return <Clock className="h-5 w-5 text-blue-600" />
      default:
        return <Activity className="h-5 w-5 text-gray-600" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "operational":
        return "bg-green-100 text-green-800"
      case "degraded":
        return "bg-yellow-100 text-yellow-800"
      case "outage":
        return "bg-red-100 text-red-800"
      case "maintenance":
        return "bg-blue-100 text-blue-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case "operational":
        return "All Systems Operational"
      case "degraded":
        return "Partial System Outage"
      case "outage":
        return "Major System Outage"
      case "maintenance":
        return "Scheduled Maintenance"
      default:
        return "Unknown Status"
    }
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <PublicHeader />

      {/* Status Overview */}
      <section className="py-20 bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            System <span className="text-blue-600">Status</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Real-time status of Duct Architect services and infrastructure
          </p>
          
          {/* Overall Status */}
          <div className="max-w-2xl mx-auto">
            <Card className="border-0 shadow-lg">
              <CardContent className="pt-6">
                <div className="flex items-center justify-center gap-4 mb-4">
                  {getStatusIcon(systemStatus.overall)}
                  <span className={`px-4 py-2 rounded-full text-sm font-medium ${getStatusColor(systemStatus.overall)}`}>
                    {getStatusText(systemStatus.overall)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-6 text-center">
                  <div>
                    <div className="text-2xl font-bold text-gray-900">{systemStatus.uptime}</div>
                    <div className="text-sm text-gray-600">Uptime (30 days)</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-gray-900">
                      {new Date(systemStatus.lastUpdated).toLocaleTimeString()}
                    </div>
                    <div className="text-sm text-gray-600">Last Updated</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Service Status */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Service Status</h2>
            <p className="text-lg text-gray-600">
              Current status of all Duct Architect services
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {services.map((service, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(service.status)}`}>
                      {service.status}
                    </span>
                    {getStatusIcon(service.status)}
                  </div>
                  <CardTitle className="text-lg">{service.name}</CardTitle>
                  <CardDescription className="text-base">{service.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  {service.lastIncident ? (
                    <div className="text-sm text-gray-600">
                      Last incident: {new Date(service.lastIncident).toLocaleDateString()}
                    </div>
                  ) : (
                    <div className="text-sm text-green-600">
                      No incidents reported
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Incidents */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Recent Incidents</h2>
            <p className="text-lg text-gray-600">
              Information about recent service disruptions and maintenance
            </p>
          </div>
          <div className="max-w-4xl mx-auto">
            {recentIncidents.map((incident) => (
              <Card key={incident.id} className="mb-6">
                <CardHeader>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(incident.status)}`}>
                      {incident.status}
                    </span>
                    <span className="text-sm text-gray-500">
                      {new Date(incident.date).toLocaleDateString()}
                    </span>
                  </div>
                  <CardTitle className="text-xl">{incident.title}</CardTitle>
                  <CardDescription className="text-base">{incident.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Duration:</span> {incident.duration}
                    </div>
                    <div>
                      <span className="font-medium">Affected Services:</span>
                      <div className="mt-1">
                        {incident.affectedServices.map((service, index) => (
                          <span key={index} className="inline-block bg-gray-100 px-2 py-1 rounded text-xs mr-2 mb-1">
                            {service}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="font-medium">Status:</span> {incident.status}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Subscribe to Updates */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Stay Informed</h2>
          <p className="text-lg text-gray-600 mb-8 max-w-2xl mx-auto">
            Get notified about service updates, maintenance windows, and incident reports.
          </p>
          <div className="max-w-md mx-auto">
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="Enter your email address"
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <Button>Subscribe</Button>
            </div>
            <p className="text-sm text-gray-500 mt-2">
              Receive updates via email or SMS
            </p>
          </div>
        </div>
      </section>

      {/* Additional Resources */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Need Help?</h2>
            <p className="text-lg text-gray-600">
              Additional resources for support and information
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <Card className="text-center border-0 shadow-lg">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-2">Help Center</h3>
                <p className="text-gray-600 mb-4">Find answers to common questions and troubleshooting guides.</p>
                <Link href="/help">
                  <Button variant="outline">Visit Help Center</Button>
                </Link>
              </CardContent>
            </Card>
            <Card className="text-center border-0 shadow-lg">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-2">Contact Support</h3>
                <p className="text-gray-600 mb-4">Get in touch with our support team for immediate assistance.</p>
                <Link href="/contact">
                  <Button variant="outline">Contact Support</Button>
                </Link>
              </CardContent>
            </Card>
            <Card className="text-center border-0 shadow-lg">
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-2">System Status API</h3>
                <p className="text-gray-600 mb-4">Integrate system status into your own applications.</p>
                <Link href="/api/status">
                  <Button variant="outline">View API</Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-blue-600 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Questions About System Status?</h2>
          <p className="text-xl mb-8 opacity-90">
            Our team is here to help with any questions or concerns.
          </p>
          <div className="flex justify-center gap-4">
            <Link href="/contact">
              <Button size="lg" variant="secondary" className="px-8">
                Contact Support
              </Button>
            </Link>
            <Link href="/help">
              <Button size="lg" variant="outline" className="px-8 bg-transparent border-white text-white hover:bg-white hover:text-blue-600">
                Visit Help Center
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
