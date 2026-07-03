import type { Metadata } from "next"
import { Footer } from '@/components/footer'
import { PublicHeader } from '@/components/public-header'
import React from 'react'
import { Card, CardContent } from "@/components/ui/card"
import { FileText } from "lucide-react"

export const metadata: Metadata = {
  title: "Cancellation Policy | Duct Architect",
  description: "Learn about Duct Architect's cancellation policy, including how to cancel your subscription and what happens to your data.",
  alternates: { canonical: "https://ductarchitect.com/cancellation-policy" },
  openGraph: {
    title: "Cancellation Policy | Duct Architect",
    description: "Learn about Duct Architect's cancellation policy, including how to cancel your subscription and what happens to your data.",
    url: "https://ductarchitect.com/cancellation-policy",
    type: "website",
    images: [{ url: "https://ductarchitect.com/assets/og-default.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["https://ductarchitect.com/assets/og-default.jpg"] },
}
function page () {
  return (
    <>
      <div className='min-h-screen bg-white'>
        {/* Header */}
        <PublicHeader />

        <main className='overflow-x-hidden'>
          {/* Hero Section */}
          <section className='bg-gradient-to-br from-gray-900 via-gray-800 to-blue-900 text-white py-20'>
            <div className='max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center'>
              <h1 className='text-4xl sm:text-5xl md:text-6xl mb-6'>
                Cancellation Policy
              </h1>
            
            </div>
          </section>

          {/* Cancellation Policy Content */}
          <section className='py-12 sm:py-16 md:py-20 bg-gray-50'>
            <div className='max-w-4xl mx-auto px-4 sm:px-6 lg:px-8'>
              <Card className='border-0 shadow-xl'>
                <CardContent className='p-6 sm:p-8 md:p-10'>
                  <div className='flex items-start space-x-4 mb-6'>
                    <div>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        Thank you for choosing Duct Architect. We value your
                        trust and aim to maintain transparency in our
                        subscription and billing process.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        1. Subscription Cancellation
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        Users can cancel their subscription to Duct Architect at
                        any time through their account dashboard or by
                        contacting our support team at{' '}
                        <a
                          href='mailto:support@ductarchitect.com'
                          className='text-blue-600 underline'
                        >
                          support@ductarchitect.com
                        </a>
                        . Once cancelled, your subscription will remain active
                        until the end of the current billing cycle, and it will
                        not renew automatically thereafter.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        2. No Mid-Term Cancellations
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        Cancellations take effect at the end of the current
                        billing period. We do not provide partial or prorated
                        refunds for unused portions of the subscription term.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        3. Auto-Renewal
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        All subscriptions are set to auto-renew by default to
                        ensure uninterrupted access. If you wish to stop
                        auto-renewal, please cancel your subscription before the
                        renewal date.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        4. Account Termination
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        If you wish to permanently delete your account and all
                        associated data, please email us at{' '}
                        <a
                          href='mailto:support@ductarchitect.com'
                          className='text-blue-600 underline'
                        >
                          support@ductarchitect.com
                        </a>
                        . Once deleted, your account data cannot be recovered.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        5. Assistance
                      </h3>
                      <p className='text-gray-600 leading-relaxed'>
                        For any issues related to cancellations, billing, or
                        account management, our support team is available at{' '}
                        <a
                          href='mailto:support@ductarchitect.com'
                          className='text-blue-600 underline'
                        >
                          support@ductarchitect.com
                        </a>
                        .
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    </>
  )
}

export default page
