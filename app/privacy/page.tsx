import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"

export const metadata: Metadata = {
  title: "Privacy Policy | Duct Architect",
  description: "Read Duct Architect's privacy policy to understand how we collect, use, and protect your personal information.",
  alternates: { canonical: "https://ductarchitect.com/privacy" },
  openGraph: {
    title: "Privacy Policy | Duct Architect",
    description: "Read Duct Architect's privacy policy to understand how we collect, use, and protect your personal information.",
    url: "https://ductarchitect.com/privacy",
    type: "website",
    images: [{ url: "https://ductarchitect.com/assets/og-default.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["https://ductarchitect.com/assets/og-default.jpg"] },
}
import { Badge, Bell, Database, Eye, Lock, Paperclip, Phone, Shield, UserCheck } from "lucide-react"
import { Separator } from "@radix-ui/react-select"
import { Card, CardContent, CardDescription } from "@/components/ui/card"
import { Footer } from "@/components/footer"

export default function PrivacyPage() {

 const sections = [
    {
      title: "1. Information We Collect",
      subsections: [
        {
          subtitle: "1.1. Information You Provide",
          content: "We collect information that you provide directly to us, including account information (name, email, company details), project and customer data you enter into our system, payment information (processed securely through third-party providers), and communication preferences."
        },
        {
          subtitle: "1.2. Automatically Collected Information",
          content: "We automatically collect certain information when you use our services, such as IP address, browser type, device information, pages visited, interaction patterns, usage data and analytics, and log data including timestamps and error reports."
        },
        {
          subtitle: "1.3. Cookies and Similar Technologies",
          content: "We use cookies and similar tracking technologies to collect and track information and improve our services. This includes essential cookies for basic functionality, analytics cookies to understand usage patterns, preference cookies to remember your settings, and marketing cookies (with your consent) to deliver relevant content."
        }
      ]
    },
    {
      title: "2. How We Use Your Information",
      subsections: [
        {
          subtitle: "2.1. Service Provision",
          content: "We use the information we collect to provide, maintain, and improve our services; process your transactions and send related information; and enable collaboration features within the platform."
        },
        {
          subtitle: "2.2. Communications",
          content: "We use your information to send you technical notices, updates, security alerts, and administrative messages; respond to your comments, questions, and customer service requests; and communicate with you about products, services, and events."
        },
        {
          subtitle: "2.3. Analytics and Improvements",
          content: "We monitor and analyze trends, usage, and activities to improve our services; detect, prevent, and address technical issues and fraudulent activity; personalize your experience and provide content relevant to you; and develop new features and functionality."
        },
        {
          subtitle: "2.4. Legal Compliance",
          content: "We use your information to comply with legal obligations, enforce our terms and policies, and protect our rights, property, or safety and that of our users."
        }
      ]
    },
    {
      title: "3. Information Sharing and Disclosure",
      subsections: [
        {
          subtitle: "3.1. No Sale of Personal Information",
          content: "We do not sell, rent, or trade your personal information to third parties for their marketing purposes."
        },
        {
          subtitle: "3.2. Service Providers",
          content: "We may share your information with service providers who perform services on our behalf, including cloud hosting providers, payment processors, analytics providers, and communication services. These service providers are bound by contractual obligations to keep personal information confidential and secure."
        },
        {
          subtitle: "3.3. Legal Requirements",
          content: "We may disclose your information to comply with laws, regulations, legal processes, or governmental requests; to enforce our agreements and policies; to protect our rights, property, or safety and that of our users; and in connection with the investigation of fraud or security issues."
        },
        {
          subtitle: "3.4. Business Transfers",
          content: "If we are involved in a merger, acquisition, or sale of assets, your information may be transferred as part of that transaction. We will provide notice before your information is transferred and becomes subject to a different privacy policy."
        }
      ]
    },
    {
      title: "4. Data Security",
      subsections: [
        {
          subtitle: "4.1. Security Measures",
          content: "We implement appropriate technical and organizational measures to protect your information, including encryption of data in transit and at rest using industry-standard protocols (256-bit SSL/TLS), secure data centers with physical security controls, regular security assessments and penetration testing, and access controls and authentication requirements."
        },
        {
          subtitle: "4.2. Employee Training",
          content: "All employees with access to personal information receive training on data protection and security best practices. Access to personal information is limited to employees who need it to perform their job functions."
        },
        {
          subtitle: "4.3. Limitations",
          content: "While we strive to protect your information, no method of transmission over the internet or electronic storage is 100% secure. We cannot guarantee absolute security but continuously work to enhance our security measures."
        }
      ]
    },
    {
      title: "5. Your Rights and Choices",
      subsections: [
        {
          subtitle: "5.1. Access and Correction",
          content: "You can request a copy of your personal data and update or correct inaccurate information through your account settings or by contacting us at support@ductarchitect.com."
        },
        {
          subtitle: "5.2. Deletion",
          content: "You can request deletion of your data, subject to legal retention requirements. We provide a 30-day grace period after account closure during which you can export your data."
        },
        {
          subtitle: "5.3. Data Portability",
          content: "You can request your data in a machine-readable format to transfer to another service provider."
        },
        {
          subtitle: "5.4. Opt-Out Rights",
          content: "You can opt out of marketing communications at any time by clicking the unsubscribe link in our emails or updating your communication preferences in your account settings."
        },
        {
          subtitle: "5.5. Account Closure",
          content: "You can delete your account at any time through your account settings. Upon account closure, we will delete or anonymize your data as described in our data retention policy."
        }
      ]
    },
    {
      title: "6. Data Retention",
      subsections: [
        {
          subtitle: "6.1. Active Accounts",
          content: "We retain your information for as long as your account is active or as needed to provide you services."
        },
        {
          subtitle: "6.2. Legal and Regulatory Requirements",
          content: "We will retain and use your information as necessary to comply with legal obligations, resolve disputes, and enforce our agreements. This includes retaining certain financial records, transaction data, and communications as required by law."
        },
        {
          subtitle: "6.3. Account Closure",
          content: "When you close your account, we provide a 30-day grace period during which you can export your data. After this period, we will delete or anonymize your data, except for information we must retain for legal or regulatory purposes."
        }
      ]
    },
    {
      title: "7. Cookies and Tracking Technologies",
      subsections: [
        {
          subtitle: "7.1. Types of Cookies",
          content: "We use essential cookies (required for basic functionality), analytics cookies (to understand how you use our services), preference cookies (to remember your settings), and marketing cookies (with your consent, to deliver relevant content)."
        },
        {
          subtitle: "7.2. Cookie Management",
          content: "You can control cookies through your browser settings. Most browsers allow you to refuse or delete cookies. However, disabling certain cookies may limit the functionality of our services."
        },
        {
          subtitle: "7.3. Third-Party Cookies",
          content: "Some cookies are placed by third-party services that appear on our pages. We do not control the use of these cookies and encourage you to review the privacy policies of these third parties."
        }
      ]
    },
    {
      title: "8. International Data Transfers",
      subsections: [
        {
          subtitle: "8.1. Data Processing Location",
          content: "Your information may be transferred to and maintained on servers located in India and other countries where our service providers operate. We ensure appropriate safeguards are in place to protect your information during international transfers."
        },
        {
          subtitle: "8.2. Jurisdiction",
          content: "This Privacy Policy is governed by the laws of India, and the courts of Jodhpur, Rajasthan shall have exclusive jurisdiction over any disputes arising from this policy."
        },
        {
          subtitle: "8.3. Safeguards",
          content: "We implement appropriate safeguards, such as Standard Contractual Clauses and other legal mechanisms, to protect your information during international transfers and ensure it receives an adequate level of protection."
        }
      ]
    },
    {
      title: "9. Third-Party Services",
      subsections: [
        {
          subtitle: "9.1. Third-Party Links",
          content: "Our service may contain links to third-party websites and integrate with third-party services. We are not responsible for the privacy practices of these third parties and encourage you to read their privacy policies."
        },
        {
          subtitle: "9.2. Service Providers",
          content: "Third-party services we use include payment processors, cloud infrastructure providers, analytics tools, and communication services. Each has their own privacy policies governing their use of your information."
        }
      ]
    },
    {
      title: "10. Children's Privacy",
      subsections: [
        {
          subtitle: "",
          content: "Our services are not directed to individuals under the age of 18. We do not knowingly collect personal information from children. If you are a parent or guardian and believe your child has provided us with personal information, please contact us at support@ductarchitect.com. If we become aware that we have collected personal information from a child without parental consent, we will take steps to delete that information promptly."
        }
      ]
    },
    {
      title: "11. Data Protection Rights (GDPR)",
      subsections: [
        {
          subtitle: "11.1. Applicability",
          content: "For users in the European Economic Area (EEA), we comply with the General Data Protection Regulation (GDPR). We process your data based on your consent, contractual necessity, legal obligations, legitimate interests, and vital interests."
        },
        {
          subtitle: "11.2. Your GDPR Rights",
          content: "You have rights to access, rectification, erasure ('right to be forgotten'), restriction of processing, data portability, objection to processing, and withdrawal of consent. You also have the right to lodge a complaint with your local supervisory authority."
        }
      ]
    },
    {
      title: "12. Changes to This Privacy Policy",
      subsections: [
        {
          subtitle: "12.1. Updates",
          content: "We may update this Privacy Policy from time to time to reflect changes in our practices or legal requirements. We will post the updated policy on this page and update the 'Last Updated' date."
        },
        {
          subtitle: "12.2. Notification",
          content: "For material changes, we will provide prominent notice through the service, via email, or by other means. For significant changes that affect your rights, we may request your consent as required by law."
        },
        {
          subtitle: "12.3. Your Acceptance",
          content: "Your continued use of the service after the effective date of the updated Privacy Policy constitutes your acceptance of the changes. We encourage you to review this Privacy Policy periodically to stay informed about how we protect your information."
        }
      ]
    },
    {
      title: "13. Contact Information",
      subsections: [
        {
          subtitle: "",
          content: "If you have any questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us at support@ductarchitect.com. We will respond to your inquiry within 30 days. For data protection matters, you may also contact our Data Protection Officer at the same email address."
        }
      ]
    }
  ];
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <PublicHeader />

      {/* Content */}
      {/* <div className="container mx-auto px-4 py-16 max-w-4xl">
        <h1 className="text-4xl font-bold text-gray-900 mb-8">Privacy Policy</h1>
        <p className="text-gray-600 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

        <div className="prose prose-lg max-w-none">
          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">1. Introduction</h2>
            <p className="text-gray-700 mb-4">
              Duct Architect ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our HVAC management platform and related services.
            </p>
            <p className="text-gray-700">
              By using our services, you agree to the collection and use of information in accordance with this policy.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">2. Information We Collect</h2>
            
            <h3 className="text-xl font-semibold text-gray-800 mb-3">2.1 Personal Information</h3>
            <p className="text-gray-700 mb-4">
              We may collect personal information that you provide directly to us, including:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>Name and contact information (email, phone number, address)</li>
              <li>Company information and business details</li>
              <li>Account credentials and profile information</li>
              <li>Payment and billing information</li>
              <li>Communication preferences</li>
            </ul>

            <h3 className="text-xl font-semibold text-gray-800 mb-3">2.2 Usage Information</h3>
            <p className="text-gray-700 mb-4">
              We automatically collect certain information about your use of our services, including:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>Log data (IP address, browser type, access times)</li>
              <li>Device information and identifiers</li>
              <li>Usage patterns and feature interactions</li>
              <li>Performance data and error reports</li>
            </ul>

            <h3 className="text-xl font-semibold text-gray-800 mb-3">2.3 Project Data</h3>
            <p className="text-gray-700">
              As an HVAC management platform, we may process project-related data including calculations, designs, specifications, and other technical information you input into our system.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">3. How We Use Your Information</h2>
            <p className="text-gray-700 mb-4">
              We use the collected information for various purposes:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>Providing and maintaining our services</li>
              <li>Processing transactions and managing accounts</li>
              <li>Improving and personalizing user experience</li>
              <li>Communicating with you about our services</li>
              <li>Providing customer support and technical assistance</li>
              <li>Ensuring security and preventing fraud</li>
              <li>Complying with legal obligations</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">4. Information Sharing and Disclosure</h2>
            <p className="text-gray-700 mb-4">
              We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except in the following circumstances:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>With your explicit consent</li>
              <li>To comply with legal requirements or court orders</li>
              <li>To protect our rights, property, or safety</li>
              <li>With trusted service providers who assist in operating our platform</li>
              <li>In connection with a business transfer or merger</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">5. Data Security</h2>
            <p className="text-gray-700 mb-4">
              We implement appropriate technical and organizational security measures to protect your information against unauthorized access, alteration, disclosure, or destruction. These measures include:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>Encryption of data in transit and at rest</li>
              <li>Regular security assessments and updates</li>
              <li>Access controls and authentication measures</li>
              <li>Secure data centers and infrastructure</li>
              <li>Employee training on data protection</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">6. Data Retention</h2>
            <p className="text-gray-700">
              We retain your information for as long as necessary to provide our services, comply with legal obligations, resolve disputes, and enforce our agreements. When we no longer need your information, we will securely delete or anonymize it.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">7. Your Rights and Choices</h2>
            <p className="text-gray-700 mb-4">
              Depending on your location, you may have certain rights regarding your personal information:
            </p>
            <ul className="list-disc pl-6 text-gray-700 mb-4 space-y-2">
              <li>Access and review your personal information</li>
              <li>Correct inaccurate or incomplete information</li>
              <li>Request deletion of your personal information</li>
              <li>Object to or restrict certain processing activities</li>
              <li>Data portability</li>
              <li>Withdraw consent where applicable</li>
            </ul>
            <p className="text-gray-700">
              To exercise these rights, please contact us using the information provided below.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">8. Cookies and Tracking Technologies</h2>
            <p className="text-gray-700 mb-4">
              We use cookies and similar tracking technologies to enhance your experience, analyze usage patterns, and provide personalized content. You can control cookie settings through your browser preferences.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">9. Third-Party Services</h2>
            <p className="text-gray-700">
              Our platform may integrate with third-party services and applications. These services have their own privacy policies, and we are not responsible for their practices. We encourage you to review their privacy policies before using these services.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">10. Children's Privacy</h2>
            <p className="text-gray-700">
              Our services are not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. If you believe we have collected such information, please contact us immediately.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">11. International Data Transfers</h2>
            <p className="text-gray-700">
              Your information may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place to protect your information in accordance with applicable data protection laws.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">12. Changes to This Privacy Policy</h2>
            <p className="text-gray-700">
              We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy on our website and updating the "Last updated" date. Your continued use of our services after such changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">13. Contact Us</h2>
            <p className="text-gray-700 mb-4">
              If you have any questions about this Privacy Policy or our data practices, please contact us:
            </p>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-gray-700 mb-2">
                <strong>Email:</strong> privacy@ductarchitect.com
              </p>
              <p className="text-gray-700 mb-2">
                <strong>Address:</strong> 123 Business Ave, Suite 100, New York, NY 10001
              </p>
              <p className="text-gray-700">
                <strong>Phone:</strong> +1 (555) 123-4567
              </p>
            </div>
          </section>
        </div>
        <div className="mt-16 text-center">
          <h3 className="text-2xl font-semibold text-gray-900 mb-4">Questions About Privacy?</h3>
          <p className="text-gray-600 mb-6">
            We're here to help. Contact our privacy team for any concerns or questions.
          </p>
          <div className="flex justify-center gap-4">
            <Link href="/contact">
              <Button>Contact Us</Button>
            </Link>
            <Link href="/">
              <Button variant="outline">Back to Home</Button>
            </Link>
          </div>
        </div>
      </div> */}

      <main className=" overflow-x-hidden">
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-gray-900 via-gray-800 to-blue-900 text-white py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl mb-6">
              Duct Architect Privacy Policy
            </h1>
            <p className="text-lg sm:text-xl text-blue-100 mb-4">
              Last updated: {new Date().toLocaleDateString()}
            </p>
            <p className="text-base sm:text-lg text-blue-200 max-w-2xl mx-auto">
              Your privacy is important to us. Learn how we collect, use, and protect your information.
            </p>
          </div>
        </section>

        {/* Privacy Content */}
  <section className="py-12 sm:py-16 md:py-20 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Introduction Card */}
          <Card className="mb-8 sm:mb-12 border-0 shadow-xl">
            <CardContent className="p-6 sm:p-8 md:p-10">
              <div className="flex items-start space-x-4 mb-6">
                <Shield className="h-8 w-8 text-blue-600 flex-shrink-0 mt-1" />
                <div>
                  <h2 className="text-2xl sm:text-3xl mb-4">Our Commitment to Your Privacy</h2>
                  <p className="text-gray-600 leading-relaxed">
                    At DuctArchitect, we are committed to protecting your privacy and ensuring the security of your personal information. This Privacy Policy explains how we collect, use, share, and protect information about you when you use our HVAC business management platform. We believe in transparency and want you to understand what data we collect, why we collect it, and how you can control your information.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Privacy Sections */}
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
              <h3 className="text-xl sm:text-2xl mb-4 text-blue-900">Your Consent</h3>
              <p className="text-blue-800 leading-relaxed text-sm sm:text-base">
                By using our services, you acknowledge that you have read, understood, and agree to the collection, use, and disclosure of your information as described in this Privacy Policy. If you have any questions or concerns about our privacy practices, please contact us at support@ductarchitect.com.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
      <Footer/>
      </main>
    </div>
  )
}
