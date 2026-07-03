"use client"

import React, { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ChevronDown, ChevronRight, Edit2, Trash2, Plus, UserPlus, Loader2 } from "lucide-react"
import type { ItemMaintenance, MaintenanceTask } from "@/lib/validations/maintenance.validation"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { formatStatusText } from "@/lib/utils"

interface ItemMaintenanceTableProps {
  itemMaintenances: ItemMaintenance[]
  onEdit?: (index: number, itemMaintenance: ItemMaintenance) => void
  onDelete?: (index: number) => void
  onAddTask?: (itemMaintenanceIndex: number) => void
  onEditTask?: (itemMaintenanceIndex: number, taskIndex: number, task: MaintenanceTask) => void
  onDeleteTask?: (itemMaintenanceIndex: number, taskIndex: number) => void
  onAssignTask?: (itemMaintenanceIndex: number, taskIndex: number, task: MaintenanceTask) => void
  onUpdateTaskStatus?: (itemMaintenanceIndex: number, taskIndex: number, status: "pending" | "in_progress" | "completed") => void
  users?: Array<{ id: string; firstName: string; lastName: string }>
  readOnly?: boolean
  updatingTaskStatus?: { itemMaintenanceIndex: number; taskIndex: number } | null
}

export function ItemMaintenanceTable({
  itemMaintenances,
  onEdit,
  onDelete,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onAssignTask,
  onUpdateTaskStatus,
  users = [],
  readOnly = false,
  updatingTaskStatus,
}: ItemMaintenanceTableProps) {
  const { formatDate } = usePreferences()
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set())

  const toggleRow = (index: number) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(index)) {
      newExpanded.delete(index)
    } else {
      newExpanded.add(index)
    }
    setExpandedRows(newExpanded)
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "completed":
        return "default"
      case "in_progress":
        return "secondary"
      case "scheduled":
        return "outline"
      default:
        return "outline"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800"
      case "in_progress":
        return "bg-blue-100 text-blue-800"
      case "scheduled":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="border rounded-md overflow-x-auto">
      <Table className="min-w-full">
        <TableHeader>
          <TableRow>
            <TableHead className="w-12"></TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Start Date</TableHead>
            <TableHead>End Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Tasks</TableHead>
            {!readOnly && <TableHead className="text-right">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {itemMaintenances.length === 0 ? (
            <TableRow>
              <TableCell colSpan={readOnly ? 7 : 8} className="text-center text-muted-foreground py-8">
                No item maintenance schedules found. Select a maintenance template to generate schedules.
              </TableCell>
            </TableRow>
          ) : (
            itemMaintenances.map((itemMaintenance, index) => {
              const isExpanded = expandedRows.has(index)
              const tasks = itemMaintenance.tasks || []
              const parsedTasks = Array.isArray(tasks) ? tasks : []

              return (
                <React.Fragment key={itemMaintenance.id || index}>
                  <TableRow className="cursor-pointer hover:bg-gray-50">
                    <TableCell>
                      {parsedTasks.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            toggleRow(index)
                          }}
                          className="h-6 w-6 p-0"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{itemMaintenance.name}</TableCell>
                    <TableCell>
                      {itemMaintenance.startDate
                        ? (() => {
                            try {
                              return formatDate(new Date(itemMaintenance.startDate))
                            } catch {
                              return itemMaintenance.startDate
                            }
                          })()
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {itemMaintenance.noEndDate
                        ? "No End Date"
                        : itemMaintenance.endDate
                          ? (() => {
                              try {
                                return formatDate(new Date(itemMaintenance.endDate))
                              } catch {
                                return itemMaintenance.endDate
                              }
                            })()
                          : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(itemMaintenance.status)} className={getStatusColor(itemMaintenance.status)}>
                        {formatStatusText(itemMaintenance.status) || "pending"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {itemMaintenance.priority ? (
                        <Badge variant="outline">{itemMaintenance.priority}</Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{parsedTasks.length} task(s)</Badge>
                    </TableCell>
                    {!readOnly && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {/* {onEdit && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                onEdit(index, itemMaintenance)
                              }}
                              title="Edit item maintenance"
                              className="hover:bg-gray-100"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                          )} */}
                          {onDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                onDelete(index)
                              }}
                              title="Delete item maintenance"
                              className="hover:bg-red-50"
                              disabled={itemMaintenances.length <= 1}
                            >
                              <Trash2 className={`h-4 w-4 ${itemMaintenances.length <= 1 ? "text-gray-400" : "text-red-600"}`} />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                  {isExpanded && parsedTasks.length > 0 && (
                    <TableRow>
                      <TableCell colSpan={readOnly ? 7 : 8} className="bg-gray-50 p-0">
                        <div className="p-4">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-semibold text-sm">Tasks</h4>
                            {!readOnly && onAddTask && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onAddTask(index)}
                              >
                                <Plus className="mr-2 h-4 w-4" />
                                Add Task
                              </Button>
                            )}
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Task Name</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Assigned To</TableHead>
                                <TableHead>Due Date</TableHead>
                                <TableHead>Status</TableHead>
                                {!readOnly && <TableHead className="text-right">Actions</TableHead>}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {parsedTasks.map((task: MaintenanceTask, taskIndex: number) => {
                                const assignedUser = users.find((u) => u.id === task.assignedTo)
                                const getStatusBadgeVariant = (status: string) => {
                                  switch (status) {
                                    case "completed":
                                      return "default"
                                    case "in_progress":
                                      return "secondary"
                                    default:
                                      return "outline"
                                  }
                                }
                                const getStatusColor = (status: string) => {
                                  switch (status) {
                                    case "completed":
                                      return "bg-green-100 text-green-800"
                                    case "in_progress":
                                      return "bg-blue-100 text-blue-800"
                                    default:
                                      return "bg-gray-100 text-gray-800"
                                  }
                                }
                                return (
                                  <TableRow key={taskIndex}>
                                    <TableCell className="font-medium">{task.name}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline">{task.category || "-"}</Badge>
                                    </TableCell>
                                    <TableCell>
                                      {assignedUser
                                        ? `${assignedUser.firstName} ${assignedUser.lastName}`
                                        : "-"}
                                    </TableCell>
                                    <TableCell>
                                      {task.dueDate
                                        ? formatDate(new Date(task.dueDate))
                                        : "-"}
                                    </TableCell>
                                    <TableCell>
                                      <Badge variant={getStatusBadgeVariant(task.status || "pending")} className={getStatusColor(task.status || "pending")}>
                                        {task.status === "in_progress" ? "In Progress" : task.status === "completed" ? "Completed" : "Pending"}
                                      </Badge>
                                    </TableCell>
                                    {!readOnly && (
                                      <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                          {onUpdateTaskStatus && (
                                            (() => {
                                              const isUpdating = updatingTaskStatus?.itemMaintenanceIndex === index &&
                                                updatingTaskStatus?.taskIndex === taskIndex

                                              return (
                                                <Select
                                                  value={task.status || "pending"}
                                                  onValueChange={(value: "pending" | "in_progress" | "completed") => {
                                                    onUpdateTaskStatus(index, taskIndex, value)
                                                  }}
                                                  disabled={isUpdating}
                                                >
                                                  <SelectTrigger className="h-8 w-[120px]">
                                                    <SelectValue>
                                                      {isUpdating ? (
                                                        <div className="flex items-center gap-2">
                                                          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                                          <span className="text-xs text-muted-foreground">Updating...</span>
                                                        </div>
                                                      ) : (
                                                        <span>
                                                          {formatStatusText(task.status) || task.status === "in_progress" ? "In Progress" : task.status === "completed" ? "Completed" : "Pending"}
                                                        </span>
                                                      )}
                                                    </SelectValue>
                                                  </SelectTrigger>
                                                  <SelectContent>
                                                    <SelectItem value="pending">Pending</SelectItem>
                                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                                    <SelectItem value="completed">Completed</SelectItem>
                                                  </SelectContent>
                                                </Select>
                                              )
                                            })()
                                          )}
                                          {onAssignTask && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                e.preventDefault()
                                                onAssignTask(index, taskIndex, task)
                                              }}
                                              title="Assign task"
                                              className="hover:bg-gray-100"
                                            >
                                              <UserPlus className="h-4 w-4" />
                                            </Button>
                                          )}
                                          {/* {onEditTask && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                e.preventDefault()
                                                onEditTask(index, taskIndex, task)
                                              }}
                                              title="Edit task"
                                              className="hover:bg-gray-100"
                                            >
                                              <Edit2 className="h-4 w-4" />
                                            </Button>
                                          )} */}
                                          {onDeleteTask && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                e.preventDefault()
                                                onDeleteTask(index, taskIndex)
                                              }}
                                              title="Delete task"
                                              className="hover:bg-red-50"
                                            >
                                              <Trash2 className="h-4 w-4 text-red-600" />
                                            </Button>
                                          )}
                                        </div>
                                      </TableCell>
                                    )}
                                  </TableRow>
                                )
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}

