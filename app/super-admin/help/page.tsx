"use client"

import type React from "react"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  HelpCircle,
  Book,
  MessageSquare,
  Phone,
  Mail,
  ExternalLink,
  Search,
  FileText,
  Video,
  Users,
  Settings,
  Database,
  Shield,
  Zap,
  Send,
  CheckCircle,
} from "lucide-react"

export default function SuperAdminHelpPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [supportTicket, setSupportTicket] = useState({
    subject: "",
    priority: "medium",
    description: "",
  })
  const [ticketSubmitted, setTicketSubmitted] = useState(false)

  const faqData = [
    {
      category: "User Management",
      icon: <Users className="h-4 w-4" />,
      questions: [
        {
          question: "How do I create a new tenant account?",
          answer:
            "Navigate to the Tenants section, click 'Add New Tenant', fill in the required information including company details, subscription plan, and admin user credentials. The system will automatically send welcome emails and setup instructions.",
        },
        {
          question: "How can I suspend or reactivate a tenant account?",
          answer:
            "Go to the Tenants page, find the specific tenant, and use the status toggle in the Actions column. Suspended accounts will lose access immediately but retain their data. You can reactivate them at any time.",
        },
        {
          question: "What happens when I delete a tenant?",
          answer:
            "Deleting a tenant permanently removes all their data, users, and subscription information. This action cannot be undone. Consider suspending the account first if you're unsure.",
        },
      ],
    },
    {
      category: "System Settings",
      icon: <Settings className="h-4 w-4" />,
      questions: [
        {
          question: "How do I configure email settings?",
          answer:
            "Go to Settings > Email Configuration. Enter your SMTP server details, test the connection, and configure email templates. Make sure to test with a sample email before saving.",
        },
        {
          question: "How can I update platform-wide settings?",
          answer:
            "Access Settings > Platform Configuration. Here you can modify registration settings, trial periods, session timeouts, and other global platform parameters.",
        },
        {
          question: "How do I manage API rate limits?",
          answer:
            "Navigate to Settings > API Configuration. You can set rate limits per minute/hour, configure CORS settings, and manage API key requirements.",
        },
      ],
    },
    {
      category: "Database & Backup",
      icon: <Database className="h-4 w-4" />,
      questions: [
        {
          question: "How do I perform a manual backup?",
          answer:
            "Go to Database > Backup Management. Click 'Create Backup', select full or incremental backup, and choose your storage location. Monitor the progress in the backup logs.",
        },
        {
          question: "How can I restore from a backup?",
          answer:
            "In Database > Backup Management, select the backup file you want to restore from, choose the restoration scope (full system or specific tenants), and confirm the restoration process.",
        },
        {
          question: "What's the backup retention policy?",
          answer:
            "By default, daily backups are kept for 30 days, weekly backups for 12 weeks, and monthly backups for 12 months. You can modify these settings in the backup configuration.",
        },
      ],
    },
    {
      category: "Security",
      icon: <Shield className="h-4 w-4" />,
      questions: [
        {
          question: "How do I enable two-factor authentication for all users?",
          answer:
            "Go to Settings > Security Configuration and enable 'Require 2FA for all users'. Existing users will be prompted to set up 2FA on their next login.",
        },
        {
          question: "How can I view security audit logs?",
          answer:
            "Navigate to Analytics > Security Logs. You can filter by user, action type, IP address, and date range to investigate security events.",
        },
        {
          question: "What should I do if I detect suspicious activity?",
          answer:
            "Immediately suspend the affected account, review the audit logs, change passwords if necessary, and contact our security team if you suspect a breach.",
        },
      ],
    },
  ]

  const quickLinks = [
    {
      title: "Platform Documentation",
      description: "Complete guide to platform features and administration",
      icon: <Book className="h-5 w-5" />,
      url: "#",
      external: true,
    },
    {
      title: "Video Tutorials",
      description: "Step-by-step video guides for common tasks",
      icon: <Video className="h-5 w-5" />,
      url: "#",
      external: true,
    },
    {
      title: "API Documentation",
      description: "Technical documentation for developers",
      icon: <FileText className="h-5 w-5" />,
      url: "#",
      external: true,
    },
    {
      title: "System Status",
      description: "Check current system status and uptime",
      icon: <Zap className="h-5 w-5" />,
      url: "#",
      external: true,
    },
  ]

  const contactOptions = [
    {
      method: "Emergency Support",
      description: "24/7 support for critical issues",
      contact: "+1 (555) 911-HELP",
      icon: <Phone className="h-5 w-5 text-red-600" />,
      available: "24/7",
    },
    {
      method: "Technical Support",
      description: "General technical assistance",
      contact: "support@ductarchitect.com",
      icon: <Mail className="h-5 w-5 text-blue-600" />,
      available: "Mon-Fri 9AM-6PM PST",
    },
    {
      method: "Live Chat",
      description: "Real-time chat with support team",
      contact: "Available in platform",
      icon: <MessageSquare className="h-5 w-5 text-green-600" />,
      available: "Mon-Fri 9AM-6PM PST",
    },
  ]

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Simulate ticket submission
    await new Promise((resolve) => setTimeout(resolve, 1000))
    setTicketSubmitted(true)
    setSupportTicket({ subject: "", priority: "medium", description: "" })
  }

  const filteredFAQ = faqData
    .map((category) => ({
      ...category,
      questions: category.questions.filter(
        (q) =>
          q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.answer.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    }))
    .filter((category) => category.questions.length > 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Help & Support</h1>
          <p className="text-muted-foreground">
            Get help with platform administration and find answers to common questions
          </p>
        </div>
        <Badge variant="secondary" className="bg-blue-100 text-blue-800">
          Super Admin Help Center
        </Badge>
      </div>

      <Tabs defaultValue="faq" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="faq" className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            FAQ
          </TabsTrigger>
          <TabsTrigger value="guides" className="flex items-center gap-2">
            <Book className="h-4 w-4" />
            Guides
          </TabsTrigger>
          <TabsTrigger value="support" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Support
          </TabsTrigger>
          <TabsTrigger value="contact" className="flex items-center gap-2">
            <Phone className="h-4 w-4" />
            Contact
          </TabsTrigger>
        </TabsList>

        <TabsContent value="faq" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Frequently Asked Questions</CardTitle>
              <CardDescription>Find quick answers to common platform administration questions</CardDescription>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search FAQ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {filteredFAQ.map((category, categoryIndex) => (
                  <div key={categoryIndex}>
                    <div className="flex items-center gap-2 mb-4">
                      {category.icon}
                      <h3 className="text-lg font-semibold">{category.category}</h3>
                    </div>
                    <Accordion type="single" collapsible className="w-full">
                      {category.questions.map((faq, faqIndex) => (
                        <AccordionItem key={faqIndex} value={`${categoryIndex}-${faqIndex}`}>
                          <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                          <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guides" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {quickLinks.map((link, index) => (
              <Card key={index} className="hover:shadow-md transition-shadow cursor-pointer">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {link.icon}
                    {link.title}
                    {link.external && <ExternalLink className="h-4 w-4" />}
                  </CardTitle>
                  <CardDescription>{link.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full bg-transparent">
                    Access Resource
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="support" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Submit Support Ticket</CardTitle>
              <CardDescription>Create a support ticket for technical assistance</CardDescription>
            </CardHeader>
            <CardContent>
              {ticketSubmitted ? (
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Your support ticket has been submitted successfully. You'll receive a confirmation email shortly
                    with your ticket number.
                  </AlertDescription>
                </Alert>
              ) : (
                <form onSubmit={handleTicketSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <Input
                      id="subject"
                      value={supportTicket.subject}
                      onChange={(e) => setSupportTicket((prev) => ({ ...prev, subject: e.target.value }))}
                      placeholder="Brief description of the issue"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="priority">Priority</Label>
                    <select
                      id="priority"
                      value={supportTicket.priority}
                      onChange={(e) => setSupportTicket((prev) => ({ ...prev, priority: e.target.value }))}
                      className="w-full p-2 border border-gray-300 rounded-md"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={supportTicket.description}
                      onChange={(e) => setSupportTicket((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Detailed description of the issue, including steps to reproduce..."
                      rows={5}
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full">
                    <Send className="h-4 w-4 mr-2" />
                    Submit Ticket
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {contactOptions.map((option, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {option.icon}
                    {option.method}
                  </CardTitle>
                  <CardDescription>{option.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="font-medium">{option.contact}</p>
                  <Badge variant="outline">{option.available}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Additional Resources</CardTitle>
              <CardDescription>Other ways to get help and stay informed</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button variant="outline" className="justify-start bg-transparent">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Community Forum
                </Button>
                <Button variant="outline" className="justify-start bg-transparent">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Knowledge Base
                </Button>
                <Button variant="outline" className="justify-start bg-transparent">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Release Notes
                </Button>
                <Button variant="outline" className="justify-start bg-transparent">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Training Materials
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
