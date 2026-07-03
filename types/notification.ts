export interface Notification {
  id: string
  title: string
  message: string
  type: "info" | "success" | "warning" | "error"
  isRead: boolean
  actionUrl?: string
  metadata?: string
  createdAt: Date
  companyId: string
  userId?: string
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
}

export interface NotificationCreateInput {
  title: string
  message: string
  type?: "info" | "success" | "warning" | "error"
  actionUrl?: string
  metadata?: any
  userId?: string
}

export interface NotificationUpdateInput {
  title?: string
  message?: string
  type?: "info" | "success" | "warning" | "error"
  isRead?: boolean
  actionUrl?: string
  metadata?: any
}

export interface NotificationFilters {
  userId?: string
  companyId: string
  isRead?: boolean
  type?: string
  startDate?: Date
  endDate?: Date
}

export interface NotificationPagination {
  page: number
  limit: number
  totalCount: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export interface NotificationResponse {
  success: boolean
  data?: {
    notifications: Notification[]
    unreadCount: number
    pagination: NotificationPagination
  }
  error?: string
}

export interface SingleNotificationResponse {
  success: boolean
  data?: Notification
  error?: string
}

export interface NotificationActionResponse {
  success: boolean
  message?: string
  error?: string
}

export interface NotificationCountResponse {
  success: boolean
  data?: number
  error?: string
}

// Predefined notification templates
export interface ProjectNotificationData {
  projectId: string
  action: "created" | "updated" | "deleted" | "completed"
  projectName: string
}

export interface InventoryNotificationData {
  itemId: string
  action: "low_stock" | "out_of_stock" | "restocked"
  itemName: string
  quantity?: number
}

export interface MaintenanceNotificationData {
  maintenanceId: string
  action: "scheduled" | "due" | "completed" | "overdue"
  itemName: string
  dueDate?: Date
}

export interface InvoiceNotificationData {
  invoiceId: string
  action: "created" | "paid" | "overdue" | "sent"
  invoiceNumber: string
  amount?: number
}

// UI Component Props
export interface NotificationItemProps {
  notification: Notification
  onRead: (id: string) => void
  onDismiss: (id: string) => void
  onClick: (notification: Notification) => void
}

export interface NotificationDropdownProps {
  notifications: Notification[]
  unreadCount: number
  onMarkAllRead: () => void
  onRefresh: () => void
  loading?: boolean
}
