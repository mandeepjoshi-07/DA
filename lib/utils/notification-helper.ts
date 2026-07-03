import { NotificationService } from "@/lib/services/notification.service"

export interface NotificationContext {
    companyId: string
    userId: string
    userRole?: string
}

export class NotificationHelper {
    /**
     * Send notification to all company users with specific roles
     */
    static async notifyCompanyUsers(
        companyId: string,
        title: string,
        message: string,
        type: "info" | "success" | "warning" | "error" = "info",
        actionUrl?: string,
        metadata?: any,
        targetRoles: string[] = ["admin", "manager", "user"]
    ) {
        try {
            // Get all users in the company with target roles
            const { prisma } = await import("@/lib/db")

            const users = await prisma.user.findMany({
                where: {
                    companyId,
                    role: { in: targetRoles },
                    isActive: true,
                },
                select: { id: true },
            })

            // Create notifications for all users
            const notifications = await Promise.all(
                users.map(user =>
                    NotificationService.createNotification({
                        companyId,
                        userId: user.id,
                        title,
                        message,
                        type,
                        actionUrl,
                        metadata,
                    })
                )
            )

            return {
                success: true,
                notificationCount: notifications.filter(n => n.success).length,
            }
        } catch (error) {
            console.error("Error notifying company users:", error)
            return { success: false, error: "Failed to send notifications" }
        }
    }

    /**
     * Send notification to specific user
     */
    static async notifyUser(
        companyId: string,
        userId: string,
        title: string,
        message: string,
        type: "info" | "success" | "warning" | "error" = "info",
        actionUrl?: string,
        metadata?: any
    ) {
        return NotificationService.createNotification({
            companyId,
            userId,
            title,
            message,
            type,
            actionUrl,
            metadata,
        })
    }

    /**
     * Send project-related notifications
     */
    static async notifyProjectAction(
        context: NotificationContext,
        projectId: string,
        projectName: string,
        action: "created" | "updated" | "deleted" | "completed",
        notifyTeamMembers: boolean = true
    ) {
        const notifications = []

        // Notify the user who performed the action
        const userNotification = await NotificationService.createProjectNotification(
            context.companyId,
            context.userId,
            projectId,
            action,
            projectName
        )
        notifications.push(userNotification)

        // Notify team members if requested
        if (notifyTeamMembers && action !== "deleted") {
            try {
                const { prisma } = await import("@/lib/db")

                // Get project team members
                const project = await prisma.project.findUnique({
                    where: { id: projectId },
                    select: {
                        projectManager: {
                            select: { id: true },
                        },
                    },
                })

                if (project?.projectManager) {
                    if (project.projectManager.id !== context.userId) {
                        const notification = await NotificationService.createProjectNotification(
                            context.companyId,
                            project.projectManager.id,
                            projectId,
                            action,
                            projectName
                        )
                        notifications.push(notification)
                    }
                }
            } catch (error) {
                console.error("Error notifying team members:", error)
            }
        }

        return notifications
    }

    /**
     * Send inventory-related notifications
     */
    static async notifyInventoryAction(
        context: NotificationContext,
        itemId: string,
        itemName: string,
        action: "low_stock" | "out_of_stock" | "restocked",
        quantity?: number,
        notifyManagers: boolean = true
    ) {
        const notifications = []

        // Notify the user
        try {
            const userNotification = await NotificationService.createInventoryNotification(
                context.companyId,
                context.userId,
                itemId,
                action,
                itemName,
                quantity
            )
            if (userNotification.success) {
                notifications.push(userNotification)
            }
        } catch (error) {
            console.error("Failed to create inventory notification:", error)
            // Continue with other notifications even if this one fails
        }

        // Notify managers for critical inventory events
        if (notifyManagers && (action === "low_stock" || action === "out_of_stock")) {
            const managerNotifications = await this.notifyCompanyUsers(
                context.companyId,
                "Inventory Alert",
                `${action === "low_stock" ? "Low stock" : "Out of stock"}: ${itemName}${quantity ? ` (${quantity} remaining)` : ""}`,
                action === "out_of_stock" ? "error" : "warning",
                `/inventory`,
                { itemId, action, quantity },
                ["admin", "manager"]
            )
            notifications.push(managerNotifications)
        }

        return notifications
    }

    /**
     * Send maintenance-related notifications
     */
    static async notifyMaintenanceAction(
        context: NotificationContext,
        maintenanceId: string,
        itemName: string,
        action: "scheduled" | "due" | "completed" | "overdue" | "started",
        dueDate?: Date,
        assignedUserId?: string
    ) {
        const notifications = []

        // Notify the user who performed the action
        const userNotification = await NotificationService.createMaintenanceNotification(
            context.companyId,
            context.userId,
            maintenanceId,
            action,
            itemName,
            dueDate
        )
        notifications.push(userNotification)

        // Notify assigned user if different
        if (assignedUserId && assignedUserId !== context.userId) {
            const assignedNotification = await NotificationService.createMaintenanceNotification(
                context.companyId,
                assignedUserId,
                maintenanceId,
                action,
                itemName,
                dueDate
            )
            notifications.push(assignedNotification)
        }

        // Notify managers for overdue maintenance
        if (action === "overdue") {
            const managerNotifications = await this.notifyCompanyUsers(
                context.companyId,
                "Maintenance Overdue",
                `Maintenance overdue for ${itemName}`,
                "error",
                `/maintenance`,
                { maintenanceId, action, dueDate },
                ["admin", "manager"]
            )
            notifications.push(managerNotifications)
        }

        return notifications
    }

    /**
     * Send invoice-related notifications
     */
    static async notifyInvoiceAction(
        context: NotificationContext,
        invoiceId: string,
        invoiceNumber: string,
        action: "created" | "paid" | "overdue" | "sent",
        amount?: number,
        notifyManagers: boolean = true
    ) {
        const notifications = []

        // Notify the user
        const userNotification = await NotificationService.createInvoiceNotification(
            context.companyId,
            context.userId,
            invoiceId,
            action,
            invoiceNumber,
            amount
        )
        notifications.push(userNotification)

        // Notify managers for important invoice events
        if (notifyManagers && (action === "overdue" || action === "paid")) {
            const managerNotifications = await this.notifyCompanyUsers(
                context.companyId,
                `Invoice ${action === "paid" ? "Payment" : "Overdue"}`,
                `Invoice ${invoiceNumber} ${action === "paid" ? "has been paid" : "is overdue"}${amount ? ` (₹${amount})` : ""}`,
                action === "overdue" ? "warning" : "success",
                `/invoices/${invoiceId}`,
                { invoiceId, action, amount },
                ["admin", "manager"]
            )
            notifications.push(managerNotifications)
        }

        return notifications
    }

    /**
     * Send purchase order notifications
     */
    static async notifyPurchaseOrderAction(
        context: NotificationContext,
        purchaseOrderId: string,
        orderNumber: string,
        action: "created" | "approved" | "received" | "cancelled",
        amount?: number
    ) {
        const title = `Purchase Order ${action.charAt(0).toUpperCase() + action.slice(1)}`
        const message = `Purchase order ${orderNumber} has been ${action}${amount ? ` (₹${amount})` : ""}`

        const type = action === "cancelled" ? "warning" :
            action === "approved" || action === "received" ? "success" : "info"

        return this.notifyCompanyUsers(
            context.companyId,
            title,
            message,
            type,
            `/purchase-orders`,
            { purchaseOrderId, action, amount },
            ["admin", "manager"]
        )
    }

    /**
     * Send supplier notifications
     */
    static async notifySupplierAction(
        context: NotificationContext,
        supplierId: string,
        supplierName: string,
        action: "created" | "updated" | "deactivated"
    ) {
        const title = `Supplier ${action.charAt(0).toUpperCase() + action.slice(1)}`
        const message = `Supplier ${supplierName} has been ${action}`

        const type = action === "deactivated" ? "warning" :
            action === "created" ? "success" : "info"

        return this.notifyCompanyUsers(
            context.companyId,
            title,
            message,
            type,
            `/suppliers`,
            { supplierId, action },
            ["admin", "manager"]
        )
    }

    /**
     * Send workflow notifications
     */
    static async notifyWorkflowAction(
        context: NotificationContext,
        projectId: string,
        projectName: string,
        stageName: string,
        action: "started" | "completed" | "delayed"
    ) {
        const title = `Workflow ${action.charAt(0).toUpperCase() + action.slice(1)}`
        const message = `${stageName} stage ${action} for project ${projectName}`

        const type = action === "delayed" ? "warning" :
            action === "completed" ? "success" : "info"

        return this.notifyProjectAction(
            context,
            projectId,
            projectName,
            "updated"
        )
    }
}
