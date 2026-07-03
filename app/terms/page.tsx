import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"

export const metadata: Metadata = {
  title: "Terms of Service | Duct Architect",
  description: "Review the terms and conditions governing your use of Duct Architect's HVAC project management platform.",
  alternates: { canonical: "https://ductarchitect.com/terms" },
  openGraph: {
    title: "Terms of Service | Duct Architect",
    description: "Review the terms and conditions governing your use of Duct Architect's HVAC project management platform.",
    url: "https://ductarchitect.com/terms",
    type: "website",
    images: [{ url: "https://ductarchitect.com/assets/og-default.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["https://ductarchitect.com/assets/og-default.jpg"] },
}
import { Separator } from "@radix-ui/react-select"
import { Badge, FileText } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Footer } from "@/components/footer"

export default function TermsPage() {
  const sections = [
    {
      title: "1. The Service",
      subsections: [
        {
          subtitle: "1.1. Description",
          content: "DuctArchitect provides an HVAC management software platform designed to assist with project management, customer relationship management, invoicing, heat load calculations, worker tracking, reporting, and related business management functions."
        },
        {
          subtitle: "1.2. License",
          content: "Subject to your compliance with these Terms and payment of any applicable fees, we grant you a limited, non-exclusive, non-transferable, non-sublicensable license to access and use the Service for your internal business purposes during the Subscription Term."
        },
        {
          subtitle: "1.3. Modifications to the Service",
          content: "We reserve the right to modify, enhance, or discontinue the Service (or any part thereof) at any time, with or without notice. We will not be liable to you or any third party for any modification, suspension, or discontinuance of the Service."
        }
      ]
    },
    {
      title: "2. Accounts and Responsibilities",
      subsections: [
        {
          subtitle: "2.1. Account Creation",
          content: "To use the Service, you must register for an account. You agree to provide accurate, current, and complete information during the registration process and to update such information to keep it accurate."
        },
        {
          subtitle: "2.2. Account Security",
          content: "You are responsible for safeguarding your password and for all activities that occur under your account. You must notify us immediately of any unauthorized use of your account."
        },
        {
          subtitle: "2.3. Your Data",
          content: "You retain all ownership rights to the data, information, and other content you upload or submit to the Service (\"Your Data\"). You grant us a worldwide, non-exclusive, royalty-free license to use, host, store, reproduce, and display Your Data solely for the purpose of operating, providing, and improving the Service. You are solely responsible for the accuracy, legality, and integrity of Your Data."
        }
      ]
    },
    {
      title: "3. Fees and Payment",
      subsections: [
        {
          subtitle: "3.1. Subscription Plans",
          content: "The Service is offered under various subscription plans as detailed on our pricing page. Fees are billed in advance on a recurring basis (e.g., monthly or annually)."
        },
        {
          subtitle: "3.2. Payment",
          content: "You agree to pay all fees specified in your selected plan. You authorize us to charge your designated payment method for all applicable fees. All payment obligations are non-cancelable and fees paid are non-refundable, except as explicitly stated in these Terms."
        },
        {
          subtitle: "3.3. Taxes",
          content: "Our fees do not include any taxes, levies, duties, or similar governmental assessments of any nature, including value-added, sales, use, or withholding taxes (collectively, \"Taxes\"). You are responsible for paying all Taxes associated with your purchases hereunder."
        }
      ]
    },
    {
      title: "4. Acceptable Use",
      subsections: [
        {
          subtitle: "",
          content: "You agree not to use the Service to: (a) Violate any applicable laws or regulations; (b) Infringe the intellectual property or other rights of third parties; (c) Transmit any viruses, malware, or other malicious code; (d) Attempt to gain unauthorized access to our systems or user accounts; (e) Use the Service for any purpose that is fraudulent, illegal, or harassing."
        }
      ]
    },
    {
      title: "5. Intellectual Property",
      subsections: [
        {
          subtitle: "",
          content: "Excluding Your Data, we own all rights, title, and interest in and to the Service, including all related intellectual property rights. The look and feel of the Service, our trademarks, logos, and all proprietary content are the exclusive property of DuctArchitect."
        }
      ]
    },
    {
      title: "6. Term and Termination",
      subsections: [
        {
          subtitle: "6.1. Term",
          content: "This Agreement commences on the date you first accept it and continues until your subscription has expired or has been terminated."
        },
        {
          subtitle: "6.2. Termination by You",
          content: "You may cancel your subscription and terminate this Agreement at any time through your account settings or by contacting our support team. Termination will be effective at the end of your current billing cycle."
        },
        {
          subtitle: "6.3. Termination by Us",
          content: "We may suspend or terminate your access to the Service for any reason, including, but not limited to, if you breach these Terms."
        },
        {
          subtitle: "6.4. Effect of Termination",
          content: "Upon termination, your right to use the Service will immediately cease. We will have no obligation to maintain or forward Your Data after termination, and we may delete your account and all associated data."
        }
      ]
    },
    {
      title: "7. Disclaimers and Limitation of Liability",
      subsections: [
        {
          subtitle: "7.1. Disclaimer of Warranties",
          content: "THE SERVICE IS PROVIDED \"AS IS\" AND \"AS AVAILABLE.\" WE DISCLAIM ALL WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE, INCLUDING, WITHOUT LIMITATION, ANY WARRANTY OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT."
        },
        {
          subtitle: "7.2. Limitation of Liability",
          content: "IN NO EVENT SHALL DUCTARCHITECT, ITS OFFICERS, DIRECTORS, EMPLOYEES, OR AGENTS, BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION, LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM (I) YOUR ACCESS TO OR USE OF OR INABILITY TO ACCESS OR USE THE SERVICE; (II) ANY CONDUCT OR CONTENT OF ANY THIRD PARTY ON THE SERVICE; (III) ANY CONTENT OBTAINED FROM THE SERVICE; AND (IV) UNAUTHORIZED ACCESS, USE, OR ALTERATION OF YOUR TRANSMISSIONS OR CONTENT."
        }
      ]
    },
    {
      title: "8. General Provisions",
      subsections: [
        {
          subtitle: "8.1. Governing Law",
          content: "This Agreement shall be governed by the laws of India, and the courts of Jodhpur, Rajasthan shall have exclusive jurisdiction."
        },
        {
          subtitle: "8.2. Entire Agreement",
          content: "These Terms constitute the entire agreement between you and DuctArchitect regarding the Service and supersede all prior agreements and understandings."
        },
        {
          subtitle: "8.3. Changes to Terms",
          content: "We may modify these Terms from time to time. If we make material changes, we will provide you with notice through the Service or by email. Your continued use of the Service after the effective date of the changes constitutes your acceptance of the new Terms."
        }
      ]
    },
    {
      title: "9. Contact Information",
      subsections: [
        {
          subtitle: "",
          content: "For any questions about these Terms of Use, please contact us at: support@ductarchitect.com"
        }
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <PublicHeader />

      <main className=" overflow-x-hidden">
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-gray-900 via-gray-800 to-blue-900 text-white py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl mb-6">
              Terms of Use for DuctArchitect
            </h1>
            <p className="text-lg sm:text-xl text-gray-300 mb-4">
              Effective Date: October 10, 2025
            </p>
            <p className="text-base sm:text-lg text-gray-400 max-w-2xl mx-auto">
              PLEASE READ THIS AGREEMENT CAREFULLY. THIS IS A BINDING CONTRACT.
            </p>
          </div>
        </section>

        {/* Terms Content */}
        <section className="py-12 sm:py-16 md:py-20 bg-gray-50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Introduction Card */}
            <Card className="mb-8 sm:mb-12 border-0 shadow-xl">
              <CardContent className="p-6 sm:p-8 md:p-10">
                <div className="flex items-start space-x-4 mb-6">
                  <FileText className="h-8 w-8 text-blue-600 flex-shrink-0 mt-1" />
                  <div>
                    <h2 className="text-2xl sm:text-3xl mb-4">Introduction</h2>
                    <p className="text-gray-600 leading-relaxed">
                      Welcome to DuctArchitect. These Terms of Service ("Terms") govern your access to and use of our HVAC business management platform. By using our services, you enter into a legally binding agreement with DuctArchitect. These terms protect both you and us, so please read them carefully.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Terms Sections */}
            <div className="space-y-6 sm:space-y-8">
              {sections.map((section, index) => (
                <Card key={index} className="border-0 shadow-lg hover:shadow-xl transition-shadow">
                  <CardContent className="p-6 sm:p-8">
                    <h3 className="text-xl sm:text-2xl mb-4 text-gray-900">{section.title}</h3>
                    <Separator className="mb-6" />

                    <div className="space-y-5">
                      {section.subsections.map((subsection, subIndex) => (
                        <div key={subIndex} className="space-y-2">
                          {subsection.subtitle && (
                            <h4 className="font-semibold text-gray-800 text-sm sm:text-base">
                              {subsection.subtitle}
                            </h4>
                          )}
                          <p className="text-gray-600 leading-relaxed text-sm sm:text-base pl-0">
                            {subsection.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Agreement Notice */}
            <Card className="mt-8 sm:mt-12 border-blue-200 bg-blue-50">
              <CardContent className="p-6 sm:p-8">
                <h3 className="text-xl sm:text-2xl mb-4 text-blue-900">Acknowledgment</h3>
                <p className="text-blue-800 leading-relaxed text-sm sm:text-base">
                  By clicking "I Accept" during registration or by using our services, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service. If you have any questions or concerns, please contact us at support@ductarchitect.com before using our services.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  )
}
