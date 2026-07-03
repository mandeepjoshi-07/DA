"use client";

import { useState, useEffect, useRef, memo, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/public-header";
import { Footer } from "@/components/footer";
import { Card, CardContent } from "@/components/ui/card";
import {
  Check,
  Building2,
  Calculator,
  Layers,
  MapPin,
  Users,
  FileText,
  Star,
  Wind,
  Settings,
  Zap,
  Award,
  CheckCircle,
  TrendingUp,
  Shield,
  Lightbulb,
  Receipt,
  FolderKanban,
  PenTool,
  Briefcase,
  Layout,
  CalculatorIcon,
  DollarSign,
  Clock,
  Quote,
  Badge,
  CreditCard,
  Smartphone,
  HelpCircle,
  ChevronRight,
  PiIcon,
  Flame,
  Cloud,
  BarChart3,
  Calendar,
  Package,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { InterestPopup } from "@/components/popups/InterestPopup";
import { ContactForm } from "@/components/popups/ContactForm";
import Link from "next/link";
import { ImageWithFallback } from "@/components/ui/ImageWithFallback";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { useRouter } from "next/navigation";
import Image from "next/image";

const TypedLink = Link as any;

interface PricingPlan {
  name: string;
  price: string;
  yearlyPrice?: number;
  monthlyPrice?: number;
  yearlyDiscount?: number;
  description?: string;
  features: string[];
  limitations: string[];
  buttonText: string;
  popular: boolean;
  planId: string;
  maxUsers?: number | null;
  maxProjects?: number | null;
  storageLimit?: string | null;
  supportLevel?: string;
  period?: string;
  href?: string;
}

interface Feature {
  id: number;
  title: string;
  description: string;
  bullets?: string[];
  cta?: string;
  ctaHref?: string;
  image: string;
}

const staticTestimonials = [
  {
    name: "Mike Rodriguez",
    company: "Rodriguez HVAC Services",
    location: "Phoenix, AZ",
    image:
      "https://images.unsplash.com/photo-1660074127797-1c429fbb8cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBIVkFDJTIwY29udHJhY3RvciUyMHBvcnRyYWl0fGVufDF8fHx8MTc1OTIxNTQ1M3ww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "Duct Architect completely transformed how we manage our projects. What used to take hours of paperwork now takes minutes. Our efficiency has increased by 40% and our customers love the professional reports.",
    rating: 5,
    highlight: "40% efficiency increase",
  },
  {
    name: "Sarah Thompson",
    company: "Elite Comfort Solutions",
    location: "Dallas, TX",
    image:
      "https://images.unsplash.com/photo-1712966540610-3a46f0b74f06?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmZW1hbGUlMjBjb250cmFjdG9yJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3R8ZW58MXx8fHwxNzU5MjE1NDYwfDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "The heat load calculations are incredibly accurate and save us so much time on estimates. We've reduced our callback rate by 30% since implementing Duct Architect's sizing recommendations.",
    rating: 5,
    highlight: "30% fewer callbacks",
  },
  {
    name: "James Carter",
    company: "Carter & Sons HVAC",
    location: "Chicago, IL",
    image:
      "https://images.unsplash.com/photo-1730791976399-d73e4b960787?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxidXNpbmVzcyUyMG93bmVyJTIwY29udHJhY3RvciUyMGhlYWRzaG90fGVufDF8fHx8MTc1OTIxNTQ1Nnww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "As a family business, we needed something that could grow with us. Duct Architect's team management features helped us scale from 3 to 15 technicians while maintaining quality control.",
    rating: 5,
    highlight: "Scaled 5x team size",
  },
  {
    name: "David Park",
    company: "Metropolitan Air Solutions",
    location: "New York, NY",
    image:
      "https://images.unsplash.com/photo-1566821594226-cdc9cb42a4c8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxjb25zdHJ1Y3Rpb24lMjB3b3JrZXIlMjBjb250cmFjdG9yJTIwaGVhZHNob3R8ZW58MXx8fHwxNzU5MjE1NjA3fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "The mobile app has been a game-changer for our field technicians. Real-time updates, instant photo uploads, and seamless communication with the office. Customer satisfaction scores have never been higher.",
    rating: 5,
    highlight: "Higher satisfaction scores",
  },
  {
    name: "Robert Chen",
    company: "Precision Climate Control",
    location: "San Francisco, CA",
    image:
      "https://images.unsplash.com/photo-1603696774905-83ae340e2cae?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHxtYXR1cmUlMjBidXNpbmVzc21hbiUyMGNvbnRyYWN0b3J8ZW58MXx8fHwxNzU5MjE1NjE0fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "The financial reporting features gave us insights we never had before. We identified our most profitable service areas and optimized our pricing. Revenue increased 25% in the first quarter alone.",
    rating: 5,
    highlight: "25% revenue increase",
  },
  {
    name: "Lisa Martinez",
    company: "Southwest Comfort Systems",
    location: "Austin, TX",
    image:
      "https://images.unsplash.com/photo-1660074127797-1c429fbb8cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjB0ZWNobmljaWFuJTIwcG9ydHJhaXR8ZW58MXx8fHwxNzU5MTY4MDc3fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
    text: "Customer communication has never been easier. Automated appointment reminders, service updates, and follow-up surveys. Our no-show rate dropped to virtually zero and reviews improved dramatically.",
    rating: 5,
    highlight: "Zero no-shows",
  },
];

// Memoized components for better performance
const MemoizedHeroSection = memo(
  ({ setShowContactForm }: { setShowContactForm: (show: boolean) => void }) => {
    const router = useRouter();

    return (
      <section
        id="hero"
        className="relative min-h-screen flex items-center justify-center overflow-hidden"
      >
        {/* Background Image with Enhanced Overlay */}
        <div className="absolute inset-0 z-0">
          <Image
            src="/hero_image.webp"
            alt="HVAC Ductwork System"
            className="w-full h-full object-cover animate-ken-burns"
            priority={true}
            width={1920}
            height={1080}
            quality={90}
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
            sizes="100vw"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/40 via-black/40 to-blue-900/45"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent"></div>
        </div>

        {/* Content */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-36">
          <div className="text-center space-y-6 md:space-y-8">
            {/* Main Heading */}
            <div className="space-y-4">
              <h1 className="text-3xl sm:text-3xl md:text-3xl lg:text-4xl xl:text-5xl max-w-5xl w-full md:max-w-3xl mx-auto text-white leading-tight">
                All-in-One HVAC Business
                <span className="text-blue-300"> Management Software </span>
                for Modern Contractors
              </h1>
            </div>

            {/* Subtitle */}
            <p className="text-base text-gray-200 max-w-3xl mx-auto leading-relaxed px-4">
              Duct Architect replaces your HVAC project management spreadsheets
              and disconnected tools with one complete operations platform
              covering design, field teams, inventory, and accounts.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-6 text-base sm:text-lg w-full sm:w-auto"
                onClick={() => router.push(`/auth/register`)}
              >
                Start Your Project
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-2 border-white/60 text-white hover:bg-white hover:text-gray-900 px-8 py-6 text-base sm:text-lg backdrop-blur-sm bg-white/10 w-full sm:w-auto"
                onClick={() => router.push("/free-hvac-duct-size-calculator")}
              >
                Free Calculator
              </Button>
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-white hidden md:block">
          <div className="flex flex-col items-center">
            <span className="text-xs text-gray-300 mb-2">Scroll to explore</span>
            <div className="w-6 h-10 border-2 border-white/40 rounded-full flex justify-center">
              <div className="w-1 h-3 bg-white rounded-full mt-2" />
            </div>
          </div>
        </div>
      </section>
    );
  },
);

const MemoizedValuesSection = memo(() => (
  <section
    id="#Values"
    // className="py-20 bg-white"
  >
    {/* <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12 sm:mb-16">
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
          Our Core Values
        </h2>
        <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto px-4 sm:px-0">
          The principles that guide everything we do at Duct Architect
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 px-4 sm:px-0">
        {staticValues.map((value, index) => (
          <Card key={index} className="p-6 sm:p-8 text-center hover:shadow-lg transition-shadow">
            <div className="w-12 sm:w-16 h-12 sm:h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
              <value.icon className="w-6 sm:w-8 h-6 sm:h-8 text-blue-600" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-3 sm:mb-4">
              {value.title}
            </h3>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              {value.description}
            </p>
          </Card>
        ))}
      </div>
    </div> */}
  </section>
));

const MemoizedCalculatorSection = memo(() => {
  const router = useRouter();

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left side - Free Calculator */}
          <div>
            <div className="mb-8">
              <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">
                Free HVAC Load Calculator
              </h3>
              <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
                Get instant BTU calculations for any space. Try our
                professional-grade calculator and see why thousands of
                contractors trust our platform.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="bg-blue-100 p-3 rounded-lg">
                  <Zap className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl mb-2">Instant Calculations</h3>
                  <p className="text-gray-600">
                    Get accurate BTU requirements in seconds with our advanced
                    algorithms that factor in climate, insulation, and building
                    characteristics.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="bg-blue-100 p-3 rounded-lg">
                  <DollarSign className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl mb-2">Reduce Callbacks</h3>
                  <p className="text-gray-600">
                    Accurate sizing means better customer satisfaction and fewer
                    expensive return visits to adjust undersized or oversized
                    systems.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="bg-blue-100 p-3 rounded-lg">
                  <Clock className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl mb-2">Save Time</h3>
                  <p className="text-gray-600">
                    Complete load calculations that used to take hours now
                    happen in minutes, giving you more time for actual
                    installation work.
                  </p>
                </div>
              </div>
              <Button
                className="bg-blue-600 hover:bg-blue-700 text-white"
                onClick={() => router.push("/free-hvac-duct-size-calculator")}
              >
                Try Free Calculator
              </Button>
            </div>
          </div>

          {/* Right side - Benefits */}
          <div className="space-y-8">
            <div className=" relative rounded-2xl overflow-hidden">
              <Image
                src="/heat_load.webp"
                alt="Engineering Calculator"
                className="w-full h-[500px] object-cover rounded-lg shadow-lg"
                priority={false}
                width={600}
                height={500}
                quality={90}
                placeholder="blur"
                blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                loading="lazy"
                style={{ width: "auto", height: "auto" }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

const MemoizedAboutSection = memo(() => (
  <section id="about" className="py-20 bg-gray-50">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center ">
        <div className="order-2 lg:order-1 px-4 sm:px-0">
          {/* <iframe
            className="w-full h-64 sm:h-80 lg:h-96 object-cover rounded-lg shadow-lg"
            width="100%"
            height="315"
            src="https://www.youtube.com/embed/D9AsgEkYXYM?si=EU-JxlmiUaloczwB"
            title="YouTube video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading="lazy"
          ></iframe> */}
          <iframe
            className="w-full aspect-video rounded-lg shadow-lg"
            width="100%"
            height="315"
            src="https://www.youtube-nocookie.com/embed/D9AsgEkYXYM"
            title="YouTube video"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        <div className="order-1 lg:order-2 space-y-4 sm:space-y-6 px-4 sm:px-0">
          <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">
            Everything Your HVAC Business Needs, in One Place
          </h3>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            Stop juggling multiple tools and spreadsheets. As complete HVAC
            operations management software, Duct Architect connects design,
            sales, field teams, inventory, and accounts into a single platform
            that grows with your business.
          </p>
          <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
            From the first customer inquiry to the final invoice, every part of
            your operation runs from one place.
          </p>
        </div>
      </div>
    </div>
  </section>
));

const MemoizedFeaturesSection = memo(() => {
  const features: Feature[] = [
    {
      id: 1,
      title: "Precision Duct Design and Heat Load Engineering",
      description:
        "Go from a simple concept to a fully engineered, error-proof blueprint. Calculate accurate heat loads, get precise duct sizing, and catch design errors before your team ever steps on site.",
      bullets: [
        "Precision Duct and System Visualization",
        "AI-Assisted Airflow and Sizing Optimization",
        "Scientific Heat Load Calculation and Analysis",
        "Automated Error Prevention and Design Validation",
      ],
      cta: "Explore Duct Design and Heat Load Features",
      ctaHref: "/features#heat-load",
      image: "/accurate_heat_load_calculation.png",
    },
    {
      id: 2,
      title: "CRM, Quoting and Invoicing",
      description:
        "Turn leads into profitable projects with an integrated CRM built for HVAC sales. Create professional quotes in minutes, convert them to invoices in one click, and never lose track of a follow-up again.",
      bullets: [
        "Inquiry Capture and Lead Pipeline Management",
        "Professional Quotation Creation with Pricing Controls",
        "Seamless Quote-to-Invoice Conversion",
        "Automated Client Payment Reminders and Follow-ups",
      ],
      cta: "Explore CRM and Quoting Features",
      ctaHref: "/features#crm",
      image: "/crm_lead_management.webp.png",
    },
    {
      id: 3,
      title: "Field Operations and Project Scheduling",
      description:
        "Get a live view of your entire field team with real-time GPS tracking, geo-fenced job sites, and task updates straight from the field. Assign work, track project progress, and keep every job on schedule.",
      bullets: [
        "Live GPS Workforce and Asset Tracking",
        "Geo-Fenced Project Perimeters and Zone Alerts",
        "Customizable Project Stage Management and Task Assignment",
        "Automated Deadline and Performance Alerts",
      ],
      cta: "Explore Field Operations Features",
      ctaHref: "/features#field-operations",
      image: "/hvac_project_management_and_task_scheduling.png",
    },
    {
      id: 4,
      title: "Inventory and AMC Management",
      description:
        "Keep your materials stocked, your purchase orders organized, and your annual maintenance contracts on schedule. Track every item, every supplier payment, and every service visit from one place.",
      bullets: [
        "Centralized Item and Materials Database with Purchase Orders",
        "Real-Time Stock In and Out Tracking",
        "AMC Contract Register with Scheduled Service Reminders",
        "Maintenance Request and Work Order Management",
      ],
      cta: "Explore Inventory and AMC Features",
      ctaHref: "/features#inventory-amc",
      image: "/smart_inventory_and_supply_chain_management.png",
    },
    {
      id: 5,
      title: "Accounts and Client Management",
      description:
        "Run your complete accounting operation, from ledgers and vouchers to bank reconciliation and Tally integration, while keeping every client record and team permission organized with role-based access.",
      bullets: [
        "Chart of Accounts, Ledger, and Voucher Management",
        "Financial Statements and Bank Reconciliation",
        "Tally Integration for Seamless Data Sync",
        "Role-Based Client and User Access Control",
      ],
      cta: "Explore Accounts and Client Management Features",
      ctaHref: "/features#accounts",
      image: "/accounts_and_financial_management.png",
    },
    {
      id: 6,
      title: "Business Reports, Analytics and Mobile Access",
      description:
        "Get a clear, real-time view of your business from any device. See exactly which projects are profitable, where your team's time is going, and what needs attention, with AI-driven insights that highlight what to focus on next. Access all of it securely from the cloud or your mobile, wherever you are.",
      bullets: [
        "360-Degree Executive Dashboard for Projects and Financials",
        "AI-Driven Recommendations for Smarter Business Decisions",
        "Unified Web and Mobile Command Center",
        "Bank-Grade Secure Cloud Infrastructure",
      ],
      cta: "Explore Reports, Analytics and Mobile Features",
      ctaHref: "/features#reports",
      image: "/actionable_business_reports_and_performance_analytics.png",
    },
  ];
  const [activeFeature, setActiveFeature] = useState(1);

  return (
    <section className="py-20 px-4 " aria-label="HVAC Efficiency Features">
      <div className="max-w-7xl mx-auto">
        {/* Blue Header - Full Width */}
        <div className="text-center mb-12 sm:mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
            The Six Pillars of HVAC Business Management
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-start">
          {/* Left Column - Expandable List */}
          <div className="relative min-h-[500px] flex items-center justify-center">
            <div className="space-y-1">
              {features.map((feature) => {
                const isActive = activeFeature === feature.id;

                return (
                  <div
                    key={feature.id}
                    className={`
                      overflow-hidden transition-all duration-300 ease-in-out
                      ${isActive ? "border-l-4 border-[#2563EB] pl-6" : "border-l-4 border-transparent pl-6"}
                    `}
                  >
                    <button
                      onClick={() => setActiveFeature(feature.id)}
                      className="w-full text-left py-6 flex items-start justify-between group"
                      aria-expanded={isActive}
                      aria-controls={`feature-content-${feature.id}`}
                    >
                      <h3
                        className={`
                          font-bold text-xl transition-colors duration-200
                          ${isActive ? "text-[#2563EB]" : "text-muted-foreground hover:text-[#2563EB]"}
                        `}
                      >
                        {feature.title}
                      </h3>
                    </button>

                    <div
                      id={`feature-content-${feature.id}`}
                      className={`
                        transition-all duration-300 ease-in-out overflow-hidden
                        ${isActive ? "max-h-96 opacity-100 mb-4" : "max-h-0 opacity-0"}
                      `}
                    >
                      <div className="pr-4">
                        <p className="text-muted-foreground leading-relaxed text-base">
                          {feature.description}
                        </p>
                        {feature.bullets && (
                          <ul className="mt-3 space-y-1">
                            {feature.bullets.map((bullet) => (
                              <li
                                key={bullet}
                                className="flex items-center gap-2 text-sm text-muted-foreground"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />
                                {bullet}
                              </li>
                            ))}
                          </ul>
                        )}
                        {feature.cta && (
                          <Link href={feature.ctaHref ?? "/features"}>
                            <Button className="mt-4 bg-[#2563EB] hover:bg-[#1d4ed8] text-white text-sm">
                              {feature.cta}
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column - Dynamic Image */}
          <div className="relative min-h-[500px] flex items-center justify-center">
            {features.map((feature) => (
              <img
                key={feature.id}
                src={feature.image}
                alt={feature.title}
                className={`
                  w-full h-auto  transition-all duration-500 ease-in-out
                  ${
                    activeFeature === feature.id
                      ? "opacity-100 scale-100 relative"
                      : "opacity-0 scale-95 absolute inset-0"
                  }
                `}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});

const MemoizedTestimonialsSection = memo(
  ({
    api,
    current,
    setCurrent,
    setApi,
  }: {
    api: any;
    current: number;
    setCurrent: (index: number) => void;
    setApi: (api: any) => void;
  }) => {
    return (
      <section className="py-16 sm:py-20 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
              Trusted by HVAC Professionals Nationwide
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto px-4 sm:px-0">
              See how contractors like you are transforming their businesses
              with Duct Architect
            </p>
          </div>

          {/* Testimonials Carousel */}
          <div className="relative px-4 sm:px-0">
            <Carousel
              setApi={setApi}
              className="w-full"
              opts={{
                align: "start",
                loop: true,
              }}
            >
              <CarouselContent className="-ml-2 md:-ml-4">
                {staticTestimonials.map((testimonial, index) => (
                  <CarouselItem
                    key={index}
                    className="pl-2 md:pl-4 md:basis-1/2 lg:basis-1/3"
                  >
                    <Card className="p-6 sm:p-8 hover:shadow-xl transition-all duration-300 relative overflow-hidden group h-full">
                      {/* Background Quote Icon */}
                      <div className="absolute top-4 right-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Quote className="w-12 h-12 sm:w-16 sm:h-16 text-blue-600" />
                      </div>

                      {/* Rating */}
                      <div className="flex items-center mb-4 sm:mb-6">
                        {[...Array(testimonial.rating)].map((_, i) => (
                          <Star
                            key={i}
                            className="w-4 h-4 sm:w-5 sm:h-5 fill-yellow-400 text-yellow-400"
                          />
                        ))}
                      </div>

                      {/* Testimonial Text */}
                      <blockquote className="text-sm sm:text-base text-gray-700 leading-relaxed mb-6 sm:mb-8 relative z-10">
                        "{testimonial.text}"
                      </blockquote>

                      {/* Highlight Badge */}
                      <div className="inline-flex items-center bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs sm:text-sm font-medium mb-4 sm:mb-6">
                        <span className="w-2 h-2 bg-blue-600 rounded-full mr-2"></span>
                        {testimonial.highlight}
                      </div>

                      {/* Author Info */}
                      <div className="flex items-center mt-auto">
                        <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full overflow-hidden mr-3 sm:mr-4 flex-shrink-0">
                          <ImageWithFallback
                            src={testimonial.image}
                            alt={testimonial.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 text-sm sm:text-base">
                            {testimonial.name}
                          </div>
                          <div className="text-blue-600 font-medium text-xs sm:text-sm">
                            {testimonial.company}
                          </div>
                          <div className="text-gray-500 text-xs">
                            {testimonial.location}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </CarouselItem>
                ))}
              </CarouselContent>

              {/* Navigation Arrows - Hidden on mobile */}
              <CarouselPrevious className="hidden sm:flex -left-4 lg:-left-12" />
              <CarouselNext className="hidden sm:flex -right-4 lg:-right-12" />
            </Carousel>

            {/* Dot Indicators */}
            <div className="flex justify-center mt-8 space-x-2">
              {staticTestimonials.map((_, index) => (
                <button
                  key={index}
                  onClick={() => api?.scrollTo(index)}
                  className={`w-2 h-2 rounded-full transition-all duration-200 ${
                    index === current
                      ? "bg-blue-600 w-8"
                      : "bg-gray-300 hover:bg-gray-400"
                  }`}
                  aria-label={`Go to testimonial ${index + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  },
);

const MemoizedContactSection = memo(
  ({ setShowContactForm }: { setShowContactForm: (show: boolean) => void }) => {
    const router = useRouter();
    const [activeIndex, setActiveIndex] = useState<number | null>(0);

    const faqs = [
      {
        // icon: HelpCircle,
        category: "Getting Started",
        question: "What Is HVAC Business Management Software?",
        answer:
          "HVAC business management software is an all-in-one platform that helps HVAC contractors run their entire operation, not just a single project. Duct Architect combines project management, duct design, heat load calculations, CRM, inventory, AMC management, accounting, and reporting into one connected system.",
        color: "bg-blue-100 text-blue-600",
      },
      {
        // icon: CreditCard,
        category: "Pricing",
        question:
          "Can Duct Architect Replace the Multiple Tools and Spreadsheets I Currently Use?",
        answer:
          "Yes, Duct Architect is built to replace scattered spreadsheets and disconnected apps with one connected platform. Design, scheduling, CRM, inventory, AMC, and accounting all run from the same system, so your team stops re-entering the same data across multiple tools.",
        color: "bg-purple-100 text-purple-600",
      },
      {
        // icon: Shield,
        category: "Security",
        question:
          " How Is Duct Architect Different From Generic HVAC Field Service Software?",
        answer:
          "Most HVAC software focuses only on scheduling, dispatching, and invoicing. Duct Architect adds HVAC-specific engineering tools, including heat load calculations and duct design, on top of full business management features like CRM, inventory, AMC, and accounting, all built specifically for HVAC and ducting contractors.",
        color: "bg-green-100 text-green-600",
      },
      {
        // icon: Users,
        category: "Team",
        question:
          "Is Duct Architect Only for Full HVAC Contractors, or Can Ducting-Only Businesses Use It Too?",
        answer:
          "Duct Architect works for both full HVAC contractors and businesses that focus only on ductwork fabrication and installation. The duct design, heat load calculation, inventory, and invoicing tools apply directly to ducting-specific work, while the CRM, AMC, and accounting modules are there if your business needs them.",
        color: "bg-orange-100 text-orange-600",
      },
    ];

    return (
      <section className="py-16 sm:py-20 md:py-24 overflow-x-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
                  ${
                    isActive
                      ? "border-blue-600 shadow-xl scale-[1.02]"
                      : "border-gray-200 hover:border-blue-300 hover:shadow-lg"
                  }
                `}
                  onClick={() => setActiveIndex(isActive ? null : index)}
                >
                  <div className="p-6 sm:p-8">
                    {/* Icon and Category */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center space-x-3 w-full">
                        {/* Question */}
                        <h3 className="text-lg sm:text-xl text-gray-900">
                          {faq.question}
                        </h3>
                      </div>
                      <ChevronRight
                        className={`h-6 w-6 text-gray-400 transition-transform duration-300 ${
                          isActive ? "rotate-90 text-blue-600" : ""
                        }`}
                      />
                    </div>

                    {/* Answer - Collapsible */}
                    <div
                      className={`
                      transition-all duration-300 ease-in-out overflow-hidden
                      ${isActive ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}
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

          <div className="text-center mb-8">
            <Button
              variant="outline"
              className="bg-blue-600 hover:bg-blue-700 text-white hover:text-white "
              onClick={() => router.push("/faq")}
            >
              View All FAQ
            </Button>
          </div>

          <section
            id="contact"
            className="text-card-foreground flex flex-col gap-6 rounded-xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center">
                <div className=" p-8">
                  <h3 className="text-2xl font-bold text-gray-900 mb-4">
                    Still have questions?
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                    Our team is here to help. Visit our comprehensive FAQ page
                    or get in touch with our support team.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button
                      variant="outline"
                      className="border-gray-300 text-gray-700 hover:bg-gray-100"
                      onClick={() => setShowContactForm(true)}
                    >
                      Request a Demo
                    </Button>

                    <Button
                      className=" bg-blue-600 hover:bg-blue-700 text-white hover:text-white "
                      onClick={() => router.push("https://wa.me/919251643282")}
                    >
                      Contact Sales Team
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </section>
    );
  },
);

export default function LandingPage() {
  const [api, setApi] = useState<any>(null);
  const [current, setCurrent] = useState(0);
  const router = useRouter();

  useEffect(() => {
    if (!api) return;
    api.on("select", () => {
      setCurrent(api.selectedScrollSnap());
    });
  }, [api]);

  const { user, isAuthenticated } = useAuth();
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [showInterestPopup, setShowInterestPopup] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);
  const showContactFormRef = useRef(false);

  // Keep ref in sync and close InterestPopup whenever ContactForm opens
  useEffect(() => {
    showContactFormRef.current = showContactForm;
    if (showContactForm) {
      setShowInterestPopup(false);
    }
  }, [showContactForm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!showContactFormRef.current) {
        setShowInterestPopup(true);
      }
    }, 2000);

    return () => clearTimeout(timer);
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

  return (
    <>
      <div className="min-h-screen bg-white">
        {/* Structured Data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "Duct Architect Pro",
              operatingSystem: "Web",
              applicationCategory: "BusinessApplication",
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: "4.7",
                ratingCount: "586",
              },
            }),
          }}
        />

        {/* Website Application Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              url: "https://ductarchitect.com/",
              name: "HVAC Service Software & Mobile App - Scheduling, Dispatching",
              alternateName: "Duct Architect",
            }),
          }}
        />

        {/* FAQ Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: [
                {
                  "@type": "Question",
                  name: "What Is HVAC Software?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "HVAC field service software is a digital tool that frees up time spent on admin tasks so you can handle more jobs, improve team coordination, and keep customers happy. Schedule jobs and manage appointments, keeping your team on track and clients informed in real time. Dispatch your team instantly, assign jobs based on availability, and monitor job progress from anywhere. Send invoices and accept payments quickly with secure, integrated options to streamline your billing process.",
                  },
                },
                {
                  "@type": "Question",
                  name: "How can I improve my team's efficiency and productivity in the field?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "You can significantly improve your HVAC team's field efficiency and productivity by implementing comprehensive field service management (FSM) software like Duct Architect. These all-in-one solutions automate and streamline core business processes such as scheduling, intelligent dispatching, mobile invoicing, and consistent customer communication, reducing manual work and ensuring your team is fully equipped and ready on every job site.",
                  },
                },
                {
                  "@type": "Question",
                  name: "Will I need separate HVAC sales software, and how can Duct Architect help increase sales?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "With Duct Architect, you likely won't need separate HVAC sales software for your core needs. Our platform is designed to help increase sales by providing your technicians with on-site quoting and estimating tools, making it easy to present and close bigger jobs in the field. Additionally, our Enquiry Management module streamlines your sales pipeline from lead to conversion, while features like service contract management drive recurring revenue and customer loyalty, all contributing to significant sales growth.",
                  },
                },
                {
                  "@type": "Question",
                  name: "What if my HVAC business team isn't tech-friendly, and how can they use Duct Architect software?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "We understand that not all teams are equally tech-savvy, which is why Duct Architect is designed with an intuitive, user-friendly interface to ensure quick adoption, even for non-tech-friendly users. Our drag-and-drop scheduling, simplified mobile app for technicians, and clear visual dashboards minimize the learning curve. Additionally, comprehensive training resources and dedicated support are available to help your team confidently utilize the software and quickly become proficient, turning technology into an asset, not a barrier.",
                  },
                },
                {
                  "@type": "Question",
                  name: "Does your HVAC software have a mobile app?",
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: "Yes, Duct Architect's HVAC software includes a robust mobile app specifically designed for field technicians and managers. This app empowers your team to access job details, complete digital work orders, take photos, create quotes, and accept payments directly from their mobile device while on-site, ensuring seamless operations and real-time communication.",
                  },
                },
              ],
            }),
          }}
        />

        {/* Header */}
        <PublicHeader />

        {/* Memoized Hero Section */}
        <MemoizedHeroSection setShowContactForm={setShowContactForm} />

        {/* Memoized Core Values Section */}
        <MemoizedValuesSection />

        {/* Memoized Calculator Section */}
        <MemoizedCalculatorSection />

        {/* Memoized About Section */}
        <MemoizedAboutSection />

        {/* Memoized Features Section */}
        <MemoizedFeaturesSection />

        {/* Memoized Testimonials Section */}
        <MemoizedTestimonialsSection
          api={api}
          current={current}
          setCurrent={setCurrent}
          setApi={setApi}
        />

        {/* Memoized Contact Section */}
        <MemoizedContactSection setShowContactForm={setShowContactForm} />

        {/* Footer */}
        <Footer />

        {/* Popup Components */}
        <InterestPopup
          isOpen={showInterestPopup}
          onShowInterest={handleShowInterest}
          onClose={handleCloseInterestPopup}
        />

        <ContactForm
          isOpen={showContactForm}
          onClose={handleCloseContactForm}
        />
      </div>
    </>
  );
}
