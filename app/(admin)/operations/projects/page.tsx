"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Eye, Thermometer, Plus, Edit, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useFormatting } from "@/lib/hooks/use-formatting"
import api from "@/lib/axios"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"

interface DuctProject {
  id: string
  name: string
  description?: string
  unitSystem: string
  status: string
  createdAt: string
  updatedAt: string
  company?: {
    id: string
    name: string
  }
  creator?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  _count: {
    ductCalculations: number
    heatCalculations: number
  }
}

interface PaginationData {
  page: number
  limit: number
  total: number
  pages: number
}

export default function OperationsProjectsPage() {
  const router = useRouter()
  const { formatDate } = useFormatting()
  const [projects, setProjects] = useState<DuctProject[]>([])
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  })
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("active") // Updated default value
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingProject, setEditingProject]     = useState<DuctProject | null>(null)
  const [deleteProjectId, setDeleteProjectId]   = useState<string | null>(null)

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    unitSystem: "SI",
    status: "active",
  })

  // Reset form function
  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      unitSystem: "SI",
      status: "active",
    })
  }

  const fetchProjects = async (page = 1, search = "", status = "") => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
        ...(search && { search }),
        ...(status && { status }),
      })

      const response = await api.get(`/api/operations/duct-projects?${params}`)
      if (response.status !== 200) throw new Error("Failed to fetch projects")

      const data = response.data
      setProjects(data.ductProjects)
      setPagination(data.pagination)
    } catch (error) {
      console.error("Error fetching projects:", error)
      toast.error("Failed to fetch projects")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects(pagination.page, searchTerm, statusFilter)
  }, [pagination.page, searchTerm, statusFilter])

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await api.post("/api/operations/duct-projects", formData)

      if (response.status !== 200) throw new Error("Failed to create project")

      toast.success("Project created successfully")
      setIsCreateModalOpen(false)
      setFormData({ name: "", description: "", unitSystem: "SI", status: "active" })
      fetchProjects()
    } catch (error) {
      console.error("Error creating project:", error)
      toast.error("Failed to create project")
    }
  }

  const handleEditProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingProject) return

    try {
      const response = await api.post(`/api/operations/duct-projects/${editingProject.id}/update`, formData)

      if (response.status !== 200) throw new Error("Failed to update project")

      toast.success("Project updated successfully")
      setIsEditModalOpen(false)
      setEditingProject(null)
      setFormData({ name: "", description: "", unitSystem: "SI", status: "active" })
      fetchProjects()
    } catch (error) {
      console.error("Error updating project:", error)
      toast.error("Failed to update project")
    }
  }

  const handleDeleteProject = async (id: string) => {
    setDeleteProjectId(null)
    try {
      const response = await api.post(`/api/operations/duct-projects/${id}/delete`)

      if (response.status !== 200) throw new Error("Failed to delete project")

      toast.success("Project deleted successfully")
      fetchProjects()
    } catch (error) {
      console.error("Error deleting project:", error)
      toast.error("Failed to delete project")
    }
  }

  const openEditModal = (project: DuctProject) => {
    setEditingProject(project)
    setFormData({
      name: project.name,
      description: project.description || "",
      unitSystem: project.unitSystem,
      status: project.status,
    })
    setIsEditModalOpen(true)
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      completed: "secondary",
      archived: "outline",
    }
    return <Badge variant={variants[status] || "default"}>{status}</Badge>
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6 flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">Operations Projects</h1>
          <p className="text-muted-foreground">Manage duct projects and calculations</p>
        </div>
        <Dialog open={isCreateModalOpen} onOpenChange={(open) => {
          setIsCreateModalOpen(open)
          if (!open) {
            resetForm()
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Create Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Duct Project</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <Label htmlFor="name">Project Name <span className="text-red-500">*</span></Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="unitSystem">Unit System</Label>
                <select 
                  value={formData.unitSystem} 
                  onChange={(e) => setFormData({ ...formData, unitSystem: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="SI">SI (Metric)</option>
                  <option value="Imperial">Imperial</option>
                </select>
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <select 
                  value={formData.status} 
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Create Project</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <div className="flex-1">
          <Input
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}  className="w-48 flex h-10 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
<option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
</select>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="text-center py-8">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-muted-foreground">No projects found</p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{project.name}</CardTitle>
                    <CardDescription>{project.description}</CardDescription>
                  </div>
                  {getStatusBadge(project.status)}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span>Unit System:</span>
                    <span>{project.unitSystem}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Duct Calculations:</span>
                    <span>{project._count.ductCalculations}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Heat Calculations:</span>
                    <span>{project._count.heatCalculations}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Created:</span>
                    <span>{formatDate(project.createdAt)}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => router.push(`/premium-calculator?projectId=${project.id}`)}
                    className="flex-1"
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    Duct Calc
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/premium-calculator/space?projectId=${project.id}`)}
                    className="flex-1"
                  >
                    <Thermometer className="w-4 h-4 mr-1" />
                    Heat Calc
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openEditModal(project)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteProjectId(project.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex justify-center mt-6">
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={pagination.page === 1}
              onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
            >
              Previous
            </Button>
            <span className="flex items-center px-4">
              Page {pagination.page} of {pagination.pages}
            </span>
            <Button
              variant="outline"
              disabled={pagination.page === pagination.pages}
              onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => {
        setIsEditModalOpen(open)
        if (!open) {
          resetForm()
          setEditingProject(null)
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Duct Project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditProject} className="space-y-4">
            <div>
              <Label htmlFor="edit-name">Project Name <span className="text-red-500">*</span></Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="edit-unitSystem">Unit System</Label>
              <select 
                value={formData.unitSystem} 
                onChange={(e) => setFormData({ ...formData, unitSystem: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="SI">SI (Metric)</option>
                <option value="Imperial">Imperial</option>
              </select>
            </div>
            <div>
              <Label htmlFor="edit-status">Status</Label>
              <select 
                value={formData.status} 
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Update Project</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteProjectId}
        title="Delete Project"
        message="Are you sure you want to delete this project? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => { if (deleteProjectId) handleDeleteProject(deleteProjectId) }}
        onCancel={() => setDeleteProjectId(null)}
      />
    </div>
  )
}
