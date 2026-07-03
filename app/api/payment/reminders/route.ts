import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { PaymentStatus, shouldSendPaymentReminder, getPaymentReminderSchedule } from "@/lib/payment-status"
import { emailService } from "@/lib/services/email.service"
import { getCurrencySymbol } from "@/lib/utils/currency-utils"

export async function POST(request: NextRequest) {
  try {
    // This endpoint can be called by a cron job or manually
    const { userId, companyId } = await request.json()

    const whereClause = userId ? { userId } : companyId ? { companyId } : {}

    // Get all pending payments
    const pendingPayments = await prisma.paymentTracking.findMany({
      where: {
        ...whereClause,
        status: PaymentStatus.PENDING
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true
          }
        },
        company: {
          select: {
            id: true,
            name: true,
            subscriptionPlan: true
          }
        }
      }
    })

    const remindersSent = []

    for (const payment of pendingPayments) {
      // Check if reminder should be sent
      const shouldSend = shouldSendPaymentReminder(
        payment.lastAttempt,
        payment.attemptCount
      )

      if (shouldSend) {
        // Send reminder using centralized email template
        await sendPaymentReminder(payment)
        
        // Update reminder count and next reminder date
        const nextReminderDate = getPaymentReminderSchedule(payment.attemptCount + 1)
        
        await prisma.paymentTracking.update({
          where: { id: payment.id },
          data: {
            attemptCount: { increment: 1 },
            lastAttempt: new Date(),
            // You can add a nextReminderDate field if needed
          }
        })

        remindersSent.push({
          userId: payment.userId,
          companyId: payment.companyId,
          planId: payment.planId,
          amount: payment.amount,
          currency: payment.currency
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: `Sent ${remindersSent.length} payment reminders`,
      data: remindersSent
    })
  } catch (error) {
    console.error("Payment reminder error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}

async function sendPaymentReminder(payment: any) {
 
  const success = await emailService?.sendPaymentReminderEmail({
    to: payment.user.email,
    fullName: `${payment.user.firstName || ''} ${payment.user.lastName || ''}`.trim() || payment.user.email,
    planName: payment.company.subscriptionPlan || 'Selected',
    amount: Number(payment.amount || 0),
    currencyCode: payment.currency || 'USD',
    planId: payment.planId,
  })

  if (!success) {
    // Fallback minimal email if service not configured
    const symbol = getCurrencySymbol(payment.currency || 'USD')
    await emailService?.sendEmail({
      to: payment.user.email,
      subject: `Complete Your ${payment.company.subscriptionPlan} Plan Payment`,
      html: `<p>Hi ${payment.user.firstName},</p><p>You started the process to upgrade to our ${payment.company.subscriptionPlan} plan but haven't completed the payment yet.</p><p><strong>Amount:</strong> ${symbol} ${payment.amount}</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/pricing?plan=${payment.planId}" style="background: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Complete Payment</a></p><p>If you have any questions, please contact our support team.</p>`
    } as any)
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get reminder statistics
    const stats = await prisma.paymentTracking.groupBy({
      by: ['status'],
      _count: {
        id: true
      }
    })

    const pendingReminders = await prisma.paymentTracking.findMany({
      where: {
        status: PaymentStatus.PENDING
      },
      select: {
        id: true,
        userId: true,
        companyId: true,
        planId: true,
        amount: true,
        currency: true,
        attemptCount: true,
        lastAttempt: true,
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true
          }
        }
      },
      orderBy: {
        lastAttempt: 'asc'
      }
    })

    return NextResponse.json({
      success: true,
      data: {
        stats,
        pendingReminders
      }
    })
  } catch (error) {
    console.error("Get reminder stats error:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}
