import type { Metadata } from "next"
import { Footer } from '@/components/footer'
import { PublicHeader } from '@/components/public-header'
import { Card, CardContent } from '@/components/ui/card'
import { FileText } from 'lucide-react'
import React from 'react'

export const metadata: Metadata = {
  title: "Refund Policy | Duct Architect",
  description: "Understand Duct Architect's refund policy and the conditions under which refunds are issued for subscription payments.",
  alternates: { canonical: "https://ductarchitect.com/refund-policy" },
  openGraph: {
    title: "Refund Policy | Duct Architect",
    description: "Understand Duct Architect's refund policy and the conditions under which refunds are issued for subscription payments.",
    url: "https://ductarchitect.com/refund-policy",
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
                Refund Policy
              </h1>
            </div>
          </section>

          {/* Refund Policy Content */}
          <section className='py-12 sm:py-16 md:py-20 bg-gray-50'>
            <div className='max-w-4xl mx-auto px-4 sm:px-6 lg:px-8'>
              <Card className='border-0 shadow-xl'>
                <CardContent className='p-6 sm:p-8 md:p-10'>
                  <div className='flex items-start space-x-4 mb-6'>
                    <div>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        Thank you for choosing Duct Architect. We’re committed
                        to providing high-quality software and continuous
                        support to help you manage and optimize your ducting
                        projects efficiently. Please read our refund policy
                        carefully before making any purchase or subscription.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        1. No Refund Policy
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        All payments made for subscriptions, plans, or one-time
                        purchases on Duct Architect are non-refundable. Once a
                        payment is processed, it cannot be cancelled, refunded,
                        or transferred—regardless of whether the service is used
                        or not.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        2. Free Trial & Demo
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        To ensure that you are fully satisfied before making a
                        purchase, we offer a free plan/demo version of Duct
                        Architect. We encourage all users to explore the
                        platform and evaluate its features before upgrading to a
                        paid plan.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        3. Subscription Management
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        You can cancel your subscription at any time from your
                        account settings. Cancellation will stop future
                        renewals, but no refunds will be issued for the
                        remaining period of an active subscription.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        4. Exceptional Cases
                      </h3>
                      <p className='text-gray-600 leading-relaxed mb-4'>
                        In rare circumstances such as duplicate payments or
                        technical billing errors, our team will review the case
                        and issue a refund at our sole discretion.
                      </p>

                      <h3 className='font-semibold text-gray-800 mb-2'>
                        5. Contact Us
                      </h3>
                      <p className='text-gray-600 leading-relaxed'>
                        If you believe a billing or technical error has
                        occurred, please contact our support team within 7 days
                        of the transaction at{' '}
                        <a
                          className='text-blue-600 underline'
                          href='mailto:support@ductarchitect.com'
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
