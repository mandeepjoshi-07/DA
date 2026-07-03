"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Target, Award, CheckCircle, TrendingUp, Globe, Shield, ChevronRight } from "lucide-react"
import Link from "next/link"
import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { InterestPopup } from "@/components/popups/InterestPopup"
import Image from "next/image"
import { useState, useEffect } from "react"

export default function AboutPage() {
  const [activeIndex, setActiveIndex] = useState(null) as any;
  const [showInterestPopup, setShowInterestPopup] = useState(false)
  const [showContactForm, setShowContactForm] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowInterestPopup(true)
    }, 2000) // Show popup 2 seconds after page load

    return () => clearTimeout(timer)
  }, [])

  const handleShowInterest = () => {
    setShowInterestPopup(false)
    setShowContactForm(true)
  }

  const handleCloseInterestPopup = () => {
    setShowInterestPopup(false)
  }

  const handleCloseContactForm = () => {
    setShowContactForm(false)
  }


  const value = [
    {
      icon: <Target className="h-12 w-12 text-blue-600" />,
      title: "Boost Team Efficiency & Service",
      description: "Save valuable hours every week with streamlined scheduling, effortless estimates, and instant invoicing."
    },
    {
      icon: <Users className="h-12 w-12 text-blue-600" />,
      title: "Maximize Field Team Performance",
      description: "Empower technicians with tools to boost efficiency, close bigger jobs, and provide superior, consistent customer service."
    },
    {
      icon: <Award className="h-12 w-12 text-blue-600" />,
      title: "Cultivate a Trusted Reputation",
      description: "Deliver reliable service that earns customer trust, drives repeat business, and significantly grows your monthly revenue."
    }
  ];


  // FAQ Data
  const faqs = [
    {
      question: "What sets Duct Architect apart from other HVAC software solutions?",
      answer: "Duct Architect's key differentiator is its foundation in real-world HVAC experience. Unlike generic tools, our platform was built by seasoned HVAC professionals to specifically address the industry's unique challenges, offering a truly unified system for calculations, project management, inventory, and more, all designed for HVAC efficiency.",
      color: "bg-blue-100 text-blue-600"
    },
    {
      question: "How does Duct Architect help HVAC contractors improve profitability?",
      answer: "By centralizing HVAC business management from heat load calculations to invoicing and reporting, Duct Architect eliminates inefficiencies and reduces operational costs. This allows HVAC contractors to optimize resource allocation, streamline workflow management, reduce errors, and ultimately boost the profitability of every service call and installation project.",
      color: "bg-green-100 text-green-600"
    },
    {
      question: "Is Duct Architect suitable for both small and large HVAC companies?",
      answer: "Yes, Duct Architect is designed with scalability in mind. While it started to solve a common pain point, its modular yet integrated nature allows it to support the growth of individual HVAC technicians and small HVAC businesses, as well as providing comprehensive field service management software for larger HVAC enterprises with extensive teams and projects.",
      color: "bg-purple-100 text-purple-600"
    },
    {
      question: "How does Duct Architect ensure it stays relevant to the evolving HVAC industry?",
      answer: "We are committed to continuous evolution. Duct Architect actively learns from its growing community of HVAC professionals, incorporating feedback and adapting to new industry trends and technologies. Our mission is unwavering: to continuously simplify HVAC business management and make it highly effective for every contractor committed to growth.",
      color: "bg-orange-100 text-orange-600"
    },
  ];




  return (
    <div className="min-h-screen bg-white">
      {/* Structured Data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "AboutPage",
                "name": "About Duct Architect | Our Mission in HVAC Software",
                "url": "https://ductarchitect.com/about",
                "description": "Learn about Duct Architect's story, mission, and the experienced HVAC professionals who founded our all-in-one HVAC project management software.",
                "mainEntity": {
                  "@type": "Corporation",
                  "name": "Duct Architect",
                  "url": "https://ductarchitect.com/",
                  "logo": "https://ductarchitect.com/logo.png",
                  "foundingDate": "2019",
                  "founder": {
                    "@type": "Person",
                    "name": "Rajesh Rolen",
                    "jobTitle": "Founder",
                    "knowsAbout": "HVAC Industry, Field Service Management, Software Development"
                  },
                  "slogan": "The All-in-One HVAC Business Management Platform",
                  "description": "Duct Architect is a leading all-in-one HVAC project management and operations software designed for HVAC contractors across the world. We centralize everything from heat load calculations to project management and invoicing, revolutionizing how HVAC businesses operate."
                }
              },
              {
                "@type": "BreadcrumbList",
                "itemListElement": [
                  {
                    "@type": "ListItem",
                    "position": 1,
                    "name": "Home",
                    "item": "https://ductarchitect.com/"
                  },
                  {
                    "@type": "ListItem",
                    "position": 2,
                    "name": "About Us",
                    "item": "https://ductarchitect.com/about"
                  }
                ]
              },
              {
                "@type": "FAQPage",
                "mainEntity": [
                  {
                    "@type": "Question",
                    "name": "What are the key challenges in managing an HVAC business today?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Today's HVAC businesses often struggle with fragmented operations, manual scheduling, inefficient field service management, inconsistent project tracking, inaccurate calculations, and delays in invoicing. These challenges can lead to reduced profitability, technician inefficiency, and decreased customer satisfaction."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "How can field service management software improve HVAC operations?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Field service management (FSM) software significantly improves HVAC operations by centralizing scheduling, dispatching, and job management. It empowers field technicians with mobile tools for digital work orders, on-site quoting, and payment collection, leading to increased efficiency, faster service delivery, and better communication."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "Why is accurate heat load calculation important for HVAC projects?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "Accurate heat load calculation is crucial for optimal HVAC system design, energy efficiency, and customer comfort. Incorrect calculations can lead to oversized or undersized systems, resulting in wasted energy, higher operating costs, frequent breakdowns, and dissatisfied clients."
                    }
                  },
                  {
                    "@type": "Question",
                    "name": "Is project management software expensive?",
                    "acceptedAnswer": {
                      "@type": "Answer",
                      "text": "The cost of project management software can vary significantly. While some enterprise-level solutions can be expensive, many modern platforms offer flexible, tiered pricing based on the number of users and the features you need. The focus should be on the return on investment (ROI), as the software often pays for itself through increased efficiency, reduced operational costs, and higher project profitability. Many providers also offer free trials, allowing you to evaluate the value before committing."
                    }
                  }
                ]
              }
            ]
          })
        }}
      />

      {/* Header */}
      <PublicHeader />



      {/* Hero Section */}
      <section className="relative py-28 overflow-hidden ">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1694702740570-0a31ee1525c7?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBvZmZpY2UlMjBidWlsZGluZ3xlbnwxfHx8fDE3NTk4MTE1MTF8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
            alt="About Us"
            className="w-full h-full object-cover"
            priority={true}
            width={1920}
            height={1080}
            quality={90}
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/50 via-black/50 to-black/50"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h1 className="text-5xl mb-6">
            About Duct Architect - The Future of HVAC Business Management
          </h1>
          <p className="text-xl text-blue-100 ">
            Duct Architect is a leading all-in-one HVAC project management and operations software, specifically designed to empower HVAC contractors, project managers, and organizations across the world. We are on a mission to revolutionize how HVAC businesses operate, combining deep industry expertise with cutting-edge technology to deliver comprehensive, effective solutions.
          </p>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl mb-6 font-semibold">Born from HVAC Frustration, Built for Your Success</h2>
              <p>
                Duct Architect's journey began with a common pain point: the chaotic reality of managing an HVAC business. Our founders, seasoned HVAC professionals themselves, experienced firsthand the inefficiency of juggling fragmented software, endless spreadsheets, and stacks of paper for project management, calculations, and day-to-day operations.
              </p><br />
              <p>
                Driven by a clear vision for a better way, they embarked in 2019 to engineer a unified, HVAC-specific platform. The goal was straightforward: to centralize everything, from precise heat load calculations to intricate project management, inventory control, seamless invoicing, and robust reporting—all within a single, intuitive system.
              </p><br />
              <h3 className="text-2xl font-semibold">From Internal Tool to Industry Standard</h3><br />
              <p>
                What started as an internal tool to overcome their own operational challenges quickly gained traction. Other HVAC contractors recognized the immense value, seeking out a solution that genuinely understood their needs. Today, Duct Architect is trusted by thousands of HVAC professionals worldwide, helping them achieve operational efficiency, boost profitability, and deliver superior customer service by working smarter, not harder.
              </p><br />
              <p>
                We are continuously evolving, learning from our growing community, and unwavering in our original mission: to make HVAC business management undeniably simple, highly effective, and accessible for every contractor committed to growth.
              </p><br />

            </div>
            <div className="relative">
              <div className="w-full object-cover aspect-[3/3] rounded-2xl overflow-hidden shadow-2xl">
                <Image
                  src="/DuctEngineer.webp"
                  alt="Team collaboration"
                  className="w-full h-full object-cover"
                  priority={false}
                  width={800}
                  height={900}
                  quality={90}
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  loading="lazy"
                />
              </div>
              <div className="absolute -bottom-6 -right-6 bg-blue-600 text-white p-6 rounded-xl shadow-xl">
                <TrendingUp className="h-8 w-8 mb-2" />
                <div className="text-2xl">40%</div>
                <div className="text-sm opacity-90">Efficiency Increase</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">Simplify, Optimize, Grow - The Duct Architect Promise</h2>
            <p className="text-xl text-gray-600 mx-auto">
              Tired of fragmented systems, paperwork, and missed opportunities? Duct Architect is built specifically for HVAC professionals who want to take control of their business. We help you
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {value.map((value, index) => (
              <Card key={index} className="border-0 shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-8 text-center">
                  <div className="mb-6 flex justify-center">
                    {value.icon}
                  </div>
                  <h4 className="mb-4 font-bold">{value.title}</h4>
                  <p className="text-gray-600 leading-relaxed">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>








      {/* FAQ Section */}
      <section className="py-16 sm:py-20 md:py-24 overflow-x-hidden">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
              Frequently Asked Questions
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto px-4 sm:px-0">
              Quick answers to questions you may have about Duct Architect
            </p>
          </div>
          {/* FAQ Grid */}
          <div className="grid lg:grid-cols-2 gap-4 sm:gap-6 mb-5 sm:mb-12">
            {faqs.map((faq, index) => {
              // const Icon = faq.icon;
              const isActive = activeIndex === index;

              return (
                <Card
                  key={index}
                  className={`
                  rounded-xl  cursor-pointer transition-all duration-300 border-2 overflow-hidden
                  ${isActive
                      ? 'border-blue-600 shadow-xl scale-[1.02]'
                      : 'border-gray-200 hover:border-blue-300 hover:shadow-lg'
                    }
                `}
                  onClick={() => setActiveIndex(isActive ? null : index)}
                >
                  <div className="p-6 sm:p-8">
                    {/* Question */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center space-x-3 w-full">
                        <h3 className="text-lg sm:text-xl  text-gray-900">
                          {faq.question}
                        </h3>
                      </div>
                      <ChevronRight
                        className={`h-6 w-6 text-gray-400 transition-transform duration-300 ${isActive ? 'rotate-90 text-blue-600' : ''
                          }`}
                      />
                    </div>



                    {/* Answer - Collapsible */}
                    <div
                      className={`
                      transition-all duration-300 ease-in-out overflow-hidden
                      ${isActive ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}
                    `}
                    >
                      <p className="text-sm sm:text-base text-gray-600 leading-relaxed pt-2 border-t border-gray-200">
                        {faq.answer}
                      </p>
                    </div>

                    {/* Collapsed preview */}
                    {!isActive && (
                      <p className="text-sm text-gray-500 line-clamp-2">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                </Card>

              );
            })}
          </div>



        </div>
      </section>


      <Footer />

      {/* Popup Components */}
      <InterestPopup
        isOpen={showInterestPopup}
        onShowInterest={handleShowInterest}
        onClose={handleCloseInterestPopup}
      />
    </div>
  )
}
