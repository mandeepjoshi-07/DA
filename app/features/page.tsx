"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Target,
  Award,
  CheckCircle,
  TrendingUp,
  Globe,
  Shield,
  Calendar,
  Calculator,
  BarChart3,
  MapPin,
  FileText,
  Smartphone,
  Cloud,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import { ImageWithFallback } from "@/components/ui/ImageWithFallback";
import { Footer } from "@/components/footer";
import { InterestPopup } from "@/components/popups/InterestPopup";
import { ContactForm } from "@/components/popups/ContactForm";
import Image from "next/image";
import { useState, useEffect } from "react";

export default function AboutPage() {
  const [showInterestPopup, setShowInterestPopup] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowInterestPopup(true);
    }, 2000); // Show popup 2 seconds after page load

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.replace("#", "");
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 300);
    }
  }, []);

  const handleShowInterest = () => {
    setShowInterestPopup(false);
    setShowContactForm(true);
  };

  const handleCloseInterestPopup = () => {
    setShowInterestPopup(false);
  };

  const handleCloseContactForm = () => {
    setShowContactForm(false);
  };

  const mainFeatures = [
    {
      icon: <Calendar className="h-8 w-8 text-blue-600" />,
      title: "Project Planning",
      description:
        "Comprehensive project management tools to plan, schedule, and track HVAC installations from start to finish.",
      gradient: "from-blue-50 to-blue-100",
    },
    {
      icon: <Users className="h-8 w-8 text-blue-600" />,
      title: "Associate Tracking",
      description:
        "Real-time workforce management with GPS tracking, time logging, and performance analytics.",
      gradient: "from-cyan-50 to-cyan-100",
    },
    {
      icon: <Calculator className="h-8 w-8 text-blue-600" />,
      title: "Heat Load Calculations",
      description:
        "Advanced calculation engine for accurate load calculations, equipment sizing, and energy efficiency planning.",
      gradient: "from-indigo-50 to-indigo-100",
    },
    {
      icon: <BarChart3 className="h-8 w-8 text-blue-600" />,
      title: "Reporting & Analytics",
      description:
        "Detailed insights and customizable reports to optimize operations and improve profitability.",
      gradient: "from-purple-50 to-purple-100",
    },
    {
      icon: <MapPin className="h-8 w-8 text-blue-600" />,
      title: "Job Site Management",
      description:
        "Coordinate multiple job sites with real-time updates, photo documentation, and progress tracking.",
      gradient: "from-pink-50 to-pink-100",
    },
    {
      icon: <FileText className="h-8 w-8 text-blue-600" />,
      title: "Documentation",
      description:
        "Digital documentation system for permits, inspections, warranties, and compliance records.",
      gradient: "from-rose-50 to-rose-100",
    },
  ];

  const platformFeatures = [
    {
      icon: <Smartphone className="h-6 w-6" />,
      title: "Grow Revenue & Boost Profitability:",
      description:
        "Equip your HVAC business to take on more clients, easily sell service agreements, and accept payments in the field. Generate bigger tickets and secure recurring revenue through streamlined operations.",
    },
    {
      icon: <Cloud className="h-6 w-6" />,
      title: "Maximize Efficiency & Save Time:",
      description:
        "Automate your workflows from precision scheduling to paperless work orders and instant invoicing. Duct Architect gives you back valuable hours every week by making operations run seamlessly.",
    },
    {
      icon: <Shield className="h-6 w-6" />,
      title: "Keep Customers Happy & Build a Trusted Reputation:",
      description:
        "Deliver exceptional service that earns trust and drives repeat business. Our HVAC software tools provide automated reminders and easily accessible customer history, ensuring customer satisfaction and loyalty.",
    },
  ];

  const ctaSections = [
    {
      heading: "Ready to See Duct Architect in Action?",
      subtext:
        "Join 5,000+ HVAC contractors already managing their business smarter.",
    },
    {
      heading: "Everything Your HVAC Business Needs in One Place",
      subtext:
        "CRM, inventory, finance, field operations, and reporting on a single connected platform.",
    },
    {
      heading: "Start Managing Your HVAC Business the Smarter Way",
      subtext:
        "Join thousands of HVAC professionals who have already moved their operations to Duct Architect.",
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative py-28 overflow-hidden pt-32">
        <div className="absolute inset-0">
          <Image
            src="/hero_image.jpg"
            alt="About Us"
            className="w-full h-full object-cover"
            priority={false}
            width={400}
            height={225}
            quality={90}
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
            sizes="100vw"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/50 via-black/50 to-black/45"></div>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h1 className="text-5xl md:text-6xl mb-6">
            HVAC Business Management Software
          </h1>
          <p className="text-xl text-blue-100 max-w-4xl mx-auto">
            Duct Architect is the all-in-one HVAC business management software
            built for contractors who want complete control. From duct design
            and heat load calculations to field team tracking, AMC management,
            inventory, invoicing, and accounts, everything your business needs
            runs from one connected platform.
          </p>
        </div>
      </section>

      {/* Platform Features */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl mb-4">
              Why HVAC Contractors Choose Duct Architect?
            </h2>
            {/* <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Enterprise-grade features for businesses of all sizes
            </p> */}
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {platformFeatures.map((feature, index) => (
              <Card key={index} className="border-0 shadow-lg text-center">
                <CardContent className="p-8">
                  <div className="mb-4 p-3 bg-blue-600 text-white rounded-lg inline-block">
                    {feature.icon}
                  </div>
                  <h4 className="mb-3 text-lg font-semibold">
                    {feature.title}
                  </h4>
                  <p className="text-sm text-gray-600">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 1. HVAC Duct Design Made Simple — white */}
      <section id="duct-design" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/PremiumCalculator.webp.png"
                  alt="HVAC Duct Design"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  quality={90}
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">HVAC Duct Design Made Simple</h2>
              <p className="mb-8">
                Go beyond basic duct layouts with a fully engineered design
                environment. Our platform provides the precision tools and
                intelligence needed to convert your initial concepts into
                error-free, installation-ready systems.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Precision Duct and System Visualization",
                  "AI-Assisted Airflow and Sizing Optimization",
                  "Room-wise Load Entry with Smart Layout Suggestions",
                  "Automated Error Prevention and Design Validation",
                  "Client-Ready Engineering Reports",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Accurate Heat Load Calculation — gray */}
      <section id="heat-load" className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <h2 className="text-4xl mb-6">Accurate Heat Load Calculation</h2>
              <p className="mb-8">
                Get engineering-grade accuracy for every HVAC project. Our
                calculation engine delivers precise system recommendations with
                the speed your business needs to stay ahead of the competition.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Scientific Load Calculation and Analysis",
                  "Multi-Zone and Multi-Floor System Modeling",
                  "Automated Equipment and Tonnage Matching",
                  "Instant Conversion from Load Analysis to Project Blueprint",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-1 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/accurate_heat_load_calculation.png"
                  alt="Heat Load Calculation"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  quality={90}
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA 1 */}
      <section className="py-16 bg-blue-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h2 className="text-3xl md:text-4xl mb-4">
            Ready to See Duct Architect in Action?
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            Join 5,000+ HVAC contractors already managing their business
            smarter.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/auth/register">
              <Button
                size="lg"
                className="bg-white text-blue-600 hover:bg-blue-50 px-8"
              >
                Start Building
              </Button>
            </Link>
            <Button
              size="lg"
              className="bg-transparent border border-white text-white hover:bg-white/10 hover:text-white px-8"
              onClick={() => setShowContactForm(true)}
            >
              Request a Demo
            </Button>
          </div>
        </div>
      </section>

      {/* 3. CRM and Lead Management — white */}
      <section id="crm" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <h2 className="text-4xl mb-6">CRM and Lead Management</h2>
              <p className="mb-8">
                Manage every customer relationship from the first inquiry to
                final conversion. Capture leads, send professional quotations,
                and track every stage of your sales pipeline without losing a
                single opportunity.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Inquiry Capture and Lead Pipeline Management",
                  "Professional Quotation Creation with Pricing Controls",
                  "Quote Approval Status Tracking and Follow-up Management",
                  "Lead-to-Project Conversion Workflow",
                  "Complete Customer Interaction and Communication History",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-1 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/crm_lead_management.webp.png"
                  alt="CRM and Lead Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Smart Inventory and Supply Chain Management — gray */}
      <section id="inventory-amc" className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/smart_inventory_and_supply_chain_management.png"
                  alt="Inventory Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">
                Smart Inventory and Supply Chain Management
              </h2>
              <p className="mb-8">
                Take full command of your materials, stock levels, and
                procurement operations. From purchase orders to supplier
                payments, manage your entire supply chain from one organized
                platform without spreadsheets or guesswork.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Centralized Item and Materials Database",
                  "Purchase Order Creation and Supplier Management",
                  "Real-Time Stock In and Out Tracking",
                  "Returnable Item Monitoring with Return Status Tracking",
                  "PO Payment Tracking and Outstanding Dues Management",
                  "ABC Analysis for Inventory Categorization and Cost Control",
                  "Proactive Stock Alerts and Reorder Automation",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Annual Maintenance Contract (AMC) Management — white */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <h2 className="text-4xl mb-6">
                Annual Maintenance Contract (AMC) Management
              </h2>
              <p className="mb-8">
                Stay on top of every service commitment with a complete AMC
                management system. Schedule recurring visits, maintain contract
                records, handle billing, and build long-term client
                relationships through reliable and consistent service delivery.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "AMC Contract Register with Status Tracking",
                  "Upcoming Service Scheduling and Automated Notifications",
                  "AMC Billing and Payment Collection Management",
                  "Complete AMC History, Renewal Records, and Contract Activities",
                  "Customer Service Visit Reports and Documentation",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-1 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/annual_maintenance_contract.webp.png"
                  alt="AMC Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Maintenance Management — gray */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">Maintenance Management</h2>
              <p className="mb-8">
                Handle all maintenance requests, work orders, and service tasks
                from one central system. Standardize your processes with
                ready-to-use templates and maintain a full history of every
                maintenance activity your team performs.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Maintenance Request and Work Order Management",
                  "Standardized Maintenance Template Creation and Assignment",
                  "Task Delegation with Team Accountability Tracking",
                  "Asset-wise Maintenance Scheduling and Monitoring",
                  "Complete Maintenance Activity History and Service Records",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/maintenance_management.webp.png"
                  alt="Maintenance Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Accelerated Quotation and Invoicing Tools — white */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/accelerated_quotation_and_invoicing_tools.png"
                  alt="Quotation and Invoicing"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">
                Accelerated Quotation and Invoicing Tools
              </h2>
              <p className="mb-8">
                Speed up your complete financial workflow from proposal to final
                payment. Generate professional quotes, convert them to invoices
                in one click, and track every payment without chasing clients
                manually.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Rapid, Professional Quote Generation",
                  "Seamless Quote-to-Invoice Conversion",
                  "Invoice Management and Payment Collection Tracking",
                  "Automated Client Payment Reminders and Follow-up Communications",
                  "Comprehensive Accounts Receivables Dashboard",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA 2 */}
      <section className="py-16 bg-gradient-to-r from-blue-600 to-blue-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h2 className="text-3xl md:text-4xl mb-4">
            Everything Your HVAC Business Needs in One Place
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            CRM, inventory, finance, field operations, and reporting on a single
            connected platform.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/auth/register">
              <Button
                size="lg"
                className="bg-white text-blue-600 hover:bg-blue-50 px-8"
              >
                Start Building
              </Button>
            </Link>
            <Link href="/plan">
              <Button
                size="lg"
                className="bg-transparent border border-white text-white hover:bg-white/10 hover:text-white px-8"
              >
                Explore Pricing
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 8. HVAC Project Management and Task Scheduling — white */}
      <section id="field-operations" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">
                HVAC Project Management and Task Scheduling
              </h2>
              <p className="mb-8">
                Plan, assign, and monitor every HVAC project from kickoff to
                completion. Keep your teams aligned, your timelines on track,
                and your clients informed at every stage of the work.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Customizable HVAC-Specific Project Stage Management",
                  "Task Assignment with Delegated Ownership and Accountability",
                  "Project Progress Tracking with Completion Percentage",
                  "Automated Deadline and Performance Alerts",
                  "Customer Milestone Notifications and Status Updates",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/hvac_project_management_and_task_scheduling.png"
                  alt="Project Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Associates Tracking and Workforce Management — gray */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/associates_tracking_and_workforce_management.webp.png"
                  alt="Associates Tracking"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">
                Associates Tracking and Workforce Management
              </h2>
              <p className="mb-8">
                Get a live, accurate view of your entire field workforce at all
                times. Monitor attendance, track GPS locations by site, and
                ensure your technicians are on-site and accountable with
                automated tools that reduce manual oversight.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Live GPS Workforce and Asset Tracking",
                  "Geo-Fenced Project Perimeters and Zone Alerts",
                  "Associates' Attendance Recording and Monitoring",
                  "Site Location-Wise Workforce Tracking and Reporting",
                  "Mobile-First Task Execution and Field Reporting",
                  "Automated Time and Activity Auditing",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Accounts and Financial Management — white */}
      <section id="accounts" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/accounts_and_financial_management.png"
                  alt="Accounts and Financial Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">
                Accounts and Financial Management
              </h2>
              <p className="mb-8">
                Run a complete accounting operation within Duct Architect. From
                daily bookkeeping to financial statements, bank reconciliation,
                and Tally integration, manage your business finances with full
                accuracy and control in one place.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Chart of Accounts Setup and Ledger Management",
                  "Voucher Creation for Payment, Receipt, Journal, and Contra Entries",
                  "Financial Statement Generation: Balance Sheet, Profit and Loss, Cash Flow",
                  "Bank Account Management and Reconciliation",
                  "Tally Integration for Seamless Financial Data Synchronization",
                  "Comprehensive Financial and Operational Reports",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Client and User Management — gray */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/client_and_user_management.webp.png"
                  alt="Client and User Management"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">Client and User Management</h2>
              <p className="mb-8">
                Keep all your customer and team information organized in one
                secure system. Set up role-based access controls, maintain
                complete client records, and manage every user in your
                organization with ease.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Centralized Client and Contact Database",
                  "Role-Based User Access Control and Permissions",
                  "Complete Customer History and Interaction Records",
                  "Multi-User Team Management Across Departments",
                  "Secure Data Access Managed by Department or Role",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Actionable Business Reports and Performance Analytics — white */}
      <section id="reports" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/actionable_business_reports_and_performance_analytics.png"
                  alt="Business Reports and Analytics"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">
                Actionable Business Reports and Performance Analytics
              </h2>
              <p className="mb-8">
                Turn your operational data into your most valuable business
                asset. Access real-time dashboards and detailed reports that
                show exactly where your business is growing and where immediate
                attention is needed.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "360-Degree Executive Dashboard for Projects, Team, and Financials",
                  "Workforce Efficiency and Project Profitability Analysis",
                  "Material Cost and Consumption Intelligence Reports",
                  "AI-Driven Recommendations for Strategic Business Improvement",
                  "Custom Report Generation for Any Operational Metric",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 13. AI-Powered Automation for HVAC Contractors — gray */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/aireport.webp"
                  alt="AI Automation"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">
                AI-Powered Automation for HVAC Contractors
              </h2>
              <p className="mb-8">
                Let intelligent automation handle the repetitive work so your
                team can focus on delivering great service. Duct Architect uses
                AI to optimize field routing, automate audits, generate
                insights, and reduce costly human errors across your operation.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "AI-Optimized Field Routing and Logistics Planning",
                  "Automated Workforce Performance Audits and Activity Reports",
                  "Intelligent Financial and Operational Report Generation",
                  "AI-Assisted Duct Design and Airflow Sizing Recommendations",
                  "Smart Scheduling Based on Team Availability and Job Priority",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 14. Secure Cloud and Mobile Access for HVAC Teams — white */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-2">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/mobile.webp"
                  alt="Cloud and Mobile Access"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-1">
              <h2 className="text-4xl mb-6">
                Secure Cloud and Mobile Access for HVAC Teams
              </h2>
              <p className="mb-8">
                Run your entire HVAC business from anywhere, on any device. Our
                secure cloud infrastructure keeps your data protected and your
                team connected in real time, whether you are in the office or on
                the job site.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Unified Web and Mobile Command Center",
                  "Bank-Grade Secure Cloud Infrastructure",
                  "Instant Multi-Device Data Synchronization",
                  "Full Field Functionality on Any Mobile Device",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 15. All-in-One HVAC Business Platform — gray */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="order-2 md:order-1">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden flex items-center justify-center">
                <Image
                  src="/all_in_one_hvac_business_platform.webp.png"
                  alt="All-in-One HVAC Platform"
                  className="w-full h-full object-contain"
                  priority={false}
                  width={400}
                  height={225}
                  loading="lazy"
                />
              </div>
            </div>
            <div className="order-1 md:order-2">
              <h2 className="text-4xl mb-6">
                All-in-One HVAC Business Platform
              </h2>
              <p className="mb-8">
                Duct Architect connects every part of your HVAC business into
                one integrated platform. Stop switching between separate apps
                and start managing your CRM, inventory, finance, field
                operations, and reporting from a single system.
              </p>
              <div className="space-y-4 mb-8">
                {[
                  "Centralized Operational Command Dashboard",
                  "Real-Time Enterprise Profitability Tracking",
                  "Milestone-Driven Project Financial Governance",
                  "Integrated CRM, Inventory, Finance, and Field Operations in One System",
                ].map((item, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-6 w-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-blue-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white">
          <h2 className="text-3xl md:text-4xl mb-4">
            Start Managing Your HVAC Business the Smarter Way
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            Join thousands of HVAC professionals who have already moved their
            operations to Duct Architect.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/auth/register">
              <Button
                size="lg"
                className="bg-white text-blue-600 hover:bg-blue-50 px-8"
              >
                Start Building
              </Button>
            </Link>
            <Button
              size="lg"
              className="bg-transparent border border-white text-white hover:bg-white/10 hover:text-white px-8"
              onClick={() => setShowContactForm(true)}
            >
              Request a Demo
            </Button>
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
      <ContactForm isOpen={showContactForm} onClose={handleCloseContactForm} />
    </div>
  );
}
