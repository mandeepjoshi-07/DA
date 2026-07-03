"use client"

import { Check, X, Star, Quote, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

import { PublicHeader } from "@/components/public-header"
import { Footer } from "@/components/footer"
import { InterestPopup } from "@/components/popups/InterestPopup"
import { ContactForm } from "@/components/popups/ContactForm"
import Image from "next/image"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { ImageWithFallback } from "@/components/ui/ImageWithFallback"
import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { getCurrencySymbol } from "@/lib/utils/currency-utils"
import { YEARLY_FREE_MONTHS, YEARLY_PAID_MONTHS } from "@/lib/constants/plan-constants"


interface Feature {
    name: string
    limit?: string | null
}

interface Plan {
    name: string
    price: string
    yearlyPrice: number
    monthlyPrice: number
    originalMonthlyPrice: number
    originalYearlyPrice: number
    originalCurrency: string
    currency: string
    description: string
    features: (string | Feature)[]
    limitations: string[]
    buttonText: string
    popular: boolean
    planId: string
    maxUsers: number | null
    maxProjects: number | null
    storageLimit: number | null
    // Marketing discount fields
    marketingDiscountPercent?: number
    showMarketingDiscount?: boolean
    marketingOriginalPriceMultiplier?: number
    // Free trial configuration (from /api/plans)
    freeTrialDays?: number
    freeTrialMonths?: number
    hasFreeTrial?: boolean
    freeTrialText?: string | null
}

const Page = () => {
    const [plans, setPlans] = useState<Plan[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly')
    const [hasYearlyPlans, setHasYearlyPlans] = useState(false)
    const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
    const [userCountry, setUserCountry] = useState<string>('US') // Default to US
    const [userCurrency, setUserCurrency] = useState<string>('USD') // Default to USD
    const [countryDetected, setCountryDetected] = useState<boolean>(false)
    const [plansFetched, setPlansFetched] = useState<boolean>(false)
    const [showInterestPopup, setShowInterestPopup] = useState(false)
    const [showContactForm, setShowContactForm] = useState(false)
    const { isAuthenticated, user, loading: authLoading } = useAuth()
    const router = useRouter()
    const searchParams = useSearchParams()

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

    // Detect user country and set currency
    useEffect(() => {
        if (countryDetected) return // Prevent multiple runs

        const detectCountryAndCurrency = async () => {
            try {
                // First try to get country from user's company if available


                // Try browser localization first
                const browserCountry = getCountryFromBrowserLocale()
                if (browserCountry) {
                    setUserCountry(browserCountry)
                    setUserCurrency(getCurrencyFromCountry(browserCountry))
                    setCountryDetected(true)
                    setPlansFetched(false) // Reset plans fetch flag
                    return
                }

                // Fallback to IP-based geolocation
                const response = await fetch('https://ipapi.co/json/')
                const data = await response.json()

                if (data.country_code) {
                    const country = data.country_code.toUpperCase()
                    setUserCountry(country)
                    setUserCurrency(getCurrencyFromCountry(country))
                }
                setCountryDetected(true)
                setPlansFetched(false) // Reset plans fetch flag
            } catch (error) {
                console.log('Could not detect country, using default USD')
                setCountryDetected(true)
                // Keep default values (US, USD)
            }
        }

        detectCountryAndCurrency()
    }, [user, countryDetected])

    // Function to get country from browser locale
    const getCountryFromBrowserLocale = (): string | null => {
        try {
            // Try to get timezone-based country detection
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
            const timezoneCountryMap: { [key: string]: string } = {
                'America/New_York': 'US',
                'America/Chicago': 'US',
                'America/Denver': 'US',
                'America/Los_Angeles': 'US',
                'America/Toronto': 'CA',
                'Europe/London': 'GB',
                'Europe/Paris': 'FR',
                'Europe/Berlin': 'DE',
                'Europe/Rome': 'IT',
                'Europe/Madrid': 'ES',
                'Europe/Amsterdam': 'NL',
                'Europe/Stockholm': 'SE',
                'Europe/Oslo': 'NO',
                'Europe/Copenhagen': 'DK',
                'Europe/Helsinki': 'FI',
                'Europe/Zurich': 'CH',
                'Europe/Vienna': 'AT',
                'Europe/Brussels': 'BE',
                'Europe/Dublin': 'IE',
                'Europe/Lisbon': 'PT',
                'Europe/Athens': 'GR',
                'Europe/Warsaw': 'PL',
                'Europe/Prague': 'CZ',
                'Europe/Budapest': 'HU',
                'Europe/Bucharest': 'RO',
                'Europe/Sofia': 'BG',
                'Europe/Zagreb': 'HR',
                'Europe/Ljubljana': 'SI',
                'Europe/Bratislava': 'SK',
                'Europe/Vilnius': 'LT',
                'Europe/Riga': 'LV',
                'Europe/Tallinn': 'EE',
                'Europe/Nicosia': 'CY',
                'Europe/Malta': 'MT',
                'Europe/Luxembourg': 'LU',
                'Asia/Kolkata': 'IN',
                "Asia/Calcutta": "IN",
                'Asia/Dubai': 'AE',
                'Asia/Riyadh': 'SA',
                'Australia/Sydney': 'AU',
                'Australia/Melbourne': 'AU',
                'Australia/Perth': 'AU'
            }

            return timezoneCountryMap[timezone] || null
        } catch (error) {
            console.log('Could not detect country from browser locale')
            return null
        }
    }


    // Function to map country codes to currencies
    const getCurrencyFromCountry = (countryCode: string): string => {
        const currencyMap: { [key: string]: string } = {
            'US': 'USD',
            'IN': 'INR',
            'AE': 'AED',
            'SA': 'AED', // Saudi Arabia also uses AED
            'GB': 'USD', // UK fallback to USD
            'CA': 'USD', // Canada fallback to USD
            'AU': 'USD', // Australia fallback to USD
            'DE': 'USD', // Germany fallback to USD
            'FR': 'USD', // France fallback to USD
            'IT': 'USD', // Italy fallback to USD
            'ES': 'USD', // Spain fallback to USD
            'NL': 'USD', // Netherlands fallback to USD
            'SE': 'USD', // Sweden fallback to USD
            'NO': 'USD', // Norway fallback to USD
            'DK': 'USD', // Denmark fallback to USD
            'FI': 'USD', // Finland fallback to USD
            'CH': 'USD', // Switzerland fallback to USD
            'AT': 'USD', // Austria fallback to USD
            'BE': 'USD', // Belgium fallback to USD
            'IE': 'USD', // Ireland fallback to USD
            'PT': 'USD', // Portugal fallback to USD
            'GR': 'USD', // Greece fallback to USD
            'PL': 'USD', // Poland fallback to USD
            'CZ': 'USD', // Czech Republic fallback to USD
            'HU': 'USD', // Hungary fallback to USD
            'RO': 'USD', // Romania fallback to USD
            'BG': 'USD', // Bulgaria fallback to USD
            'HR': 'USD', // Croatia fallback to USD
            'SI': 'USD', // Slovenia fallback to USD
            'SK': 'USD', // Slovakia fallback to USD
            'LT': 'USD', // Lithuania fallback to USD
            'LV': 'USD', // Latvia fallback to USD
            'EE': 'USD', // Estonia fallback to USD
            'CY': 'USD', // Cyprus fallback to USD
            'MT': 'USD', // Malta fallback to USD
            'LU': 'USD', // Luxembourg fallback to USD
        }

        return currencyMap[countryCode] || 'USD' // Default to USD if country not found
    }

    // Initialize query parameters from URL
    useEffect(() => {
        const planId = searchParams.get('plan')
        const cycle = searchParams.get('billingCycle') as 'monthly' | 'yearly'

        if (planId) {
            setSelectedPlanId(planId)
        }

        if (cycle && (cycle === 'monthly' || cycle === 'yearly')) {
            setBillingCycle(cycle)
        }
    }, [searchParams])

    // Fetch plans from API
    useEffect(() => {
        // Only fetch plans if country is detected and plans haven't been fetched yet
        if (!countryDetected || plansFetched) return

        const fetchPlans = async () => {
            try {
                setLoading(true)

                // Build query parameters
                let queryParams = new URLSearchParams()

                // Add currency based on detected country
                queryParams.set('currency', userCurrency)

                // Add billing cycle
                queryParams.set('billingCycle', billingCycle)

                console.log('Fetching plans with currency:', userCurrency)

                const response = await fetch(`/api/plans?${queryParams.toString()}`)
                const data = await response.json()

                if (data.success && data.plans) {
                    setPlans(data.plans)
                    setHasYearlyPlans(data.hasYearlyPlans || false)
                    setPlansFetched(true) // Mark as fetched
                } else {
                    setError('Failed to fetch plans')
                }
            } catch (err) {
                console.error('Error fetching plans:', err)
                setError('Failed to fetch plans')
            } finally {
                setLoading(false)
            }
        }

        fetchPlans()
    }, [countryDetected, userCurrency, billingCycle, plansFetched])

    // Update URL when billing cycle changes
    const handleBillingCycleChange = (cycle: 'monthly' | 'yearly') => {
        setBillingCycle(cycle)
        setPlansFetched(false) // Reset plans fetch flag to allow refetch
        const params = new URLSearchParams(searchParams.toString())
        params.set('billingCycle', cycle)
        router.push(`/plan?${params.toString()}`, { scroll: false })
    }

    const staticTestimonials = [
        {
            name: "Mike Rodriguez",
            company: "Rodriguez HVAC Services",
            location: "Phoenix, AZ",
            image: "https://images.unsplash.com/photo-1660074127797-1c429fbb8cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBIVkFDJTIwY29udHJhY3RvciUyMHBvcnRyYWl0fGVufDF8fHx8MTc1OTIxNTQ1M3ww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "Duct Architect completely transformed how we manage our projects. What used to take hours of paperwork now takes minutes. Our efficiency has increased by 40% and our customers love the professional reports.",
            rating: 5,
            highlight: "40% efficiency increase"
        },
        {
            name: "Sarah Thompson",
            company: "Elite Comfort Solutions",
            location: "Dallas, TX",
            image: "https://images.unsplash.com/photo-1712966540610-3a46f0b74f06?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmZW1hbGUlMjBjb250cmFjdG9yJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3R8ZW58MXx8fHwxNzU5MjE1NDYwfDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "The heat load calculations are incredibly accurate and save us so much time on estimates. We've reduced our callback rate by 30% since implementing Duct Architect's sizing recommendations.",
            rating: 5,
            highlight: "30% fewer callbacks"
        },
        {
            name: "James Carter",
            company: "Carter & Sons HVAC",
            location: "Chicago, IL",
            image: "https://images.unsplash.com/photo-1730791976399-d73e4b960787?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxidXNpbmVzcyUyMG93bmVyJTIwY29udHJhY3RvciUyMGhlYWRzaG90fGVufDF8fHx8MTc1OTIxNTQ1Nnww&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "As a family business, we needed something that could grow with us. Duct Architect's team management features helped us scale from 3 to 15 technicians while maintaining quality control.",
            rating: 5,
            highlight: "Scaled 5x team size"
        },
        {
            name: "David Park",
            company: "Metropolitan Air Solutions",
            location: "New York, NY",
            image: "https://images.unsplash.com/photo-1566821594226-cdc9cb42a4c8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxjb25zdHJ1Y3Rpb24lMjB3b3JrZXIlMjBjb250cmFjdG9yJTIwaGVhZHNob3R8ZW58MXx8fHwxNzU5MjE1NjA3fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "The mobile app has been a game-changer for our field technicians. Real-time updates, instant photo uploads, and seamless communication with the office. Customer satisfaction scores have never been higher.",
            rating: 5,
            highlight: "Higher satisfaction scores"
        },
        {
            name: "Robert Chen",
            company: "Precision Climate Control",
            location: "San Francisco, CA",
            image: "https://images.unsplash.com/photo-1603696774905-83ae340e2cae?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHxtYXR1cmUlMjBidXNpbmVzc21hbiUyMGNvbnRyYWN0b3J8ZW58MXx8fHwxNzU5MjE1NjE0fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "The financial reporting features gave us insights we never had before. We identified our most profitable service areas and optimized our pricing. Revenue increased 25% in the first quarter alone.",
            rating: 5,
            highlight: "25% revenue increase"
        },
        {
            name: "Lisa Martinez",
            company: "Southwest Comfort Systems",
            location: "Austin, TX",
            image: "https://images.unsplash.com/photo-1660074127797-1c429fbb8cd6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjB0ZWNobmljaWFuJTIwcG9ydHJhaXR8ZW58MXx8fHwxNzU5MTY4MDc3fDA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral",
            text: "Customer communication has never been easier. Automated appointment reminders, service updates, and follow-up surveys. Our no-show rate dropped to virtually zero and reviews improved dramatically.",
            rating: 5,
            highlight: "Zero no-shows"
        }
    ];

    // Static fallback plans in case API fails
    const fallbackPlans: Plan[] = [
        {
            name: "Starter",
            price: "$49/month",
            yearlyPrice: 470,
            monthlyPrice: 49,
            originalMonthlyPrice: 49,
            originalYearlyPrice: 470,
            originalCurrency: "USD",
            currency: "USD",
            description: "Perfect for small teams getting started",
            features: [
                { name: "Up to 5 team members", limit: "5" },
                { name: "Basic project management" },
                { name: "Mobile app access" },
                { name: "Email support" },
                { name: "Load calculator included", limit: "10/month" },
                { name: "1GB cloud storage", limit: "1GB" },
            ],
            limitations: [],
            buttonText: "Start Free Trial",
            popular: false,
            planId: "starter-fallback",
            maxUsers: 5,
            maxProjects: null,
            storageLimit: 1,
        },
        {
            name: "Professional",
            price: "$129/month",
            yearlyPrice: 1238,
            monthlyPrice: 129,
            originalMonthlyPrice: 129,
            originalYearlyPrice: 1238,
            originalCurrency: "USD",
            currency: "USD",
            description: "For growing HVAC businesses",
            features: [
                { name: "Up to 25 team members", limit: "25" },
                { name: "Advanced project management" },
                { name: "GPS worker tracking" },
                { name: "Priority support" },
                { name: "Unlimited load calculations" },
                { name: "50GB cloud storage", limit: "50GB" },
                { name: "Custom reporting", limit: "20/month" },
                { name: "API access", limit: "1000 calls/day" },
            ],
            limitations: [],
            buttonText: "Start Free Trial",
            popular: true,
            planId: "professional-fallback",
            maxUsers: 25,
            maxProjects: null,
            storageLimit: 50,
        },
        {
            name: "Business",
            price: "$299/month",
            yearlyPrice: 2870,
            monthlyPrice: 299,
            originalMonthlyPrice: 299,
            originalYearlyPrice: 2870,
            originalCurrency: "USD",
            currency: "USD",
            description: "Enterprise solutions for large operations",
            features: [
                { name: "Unlimited team members" },
                { name: "Full enterprise features" },
                { name: "Dedicated account manager" },
                { name: "24/7 phone support" },
                { name: "Custom integrations" },
                { name: "Unlimited storage" },
                { name: "Advanced analytics" },
                { name: "White-label options" },
            ],
            limitations: [],
            buttonText: "Start Free Trial",
            popular: false,
            planId: "business-fallback",
            maxUsers: null,
            maxProjects: null,
            storageLimit: null,
        },
    ]

    // Filter plans based on selected plan ID if provided
    const filteredPlans = selectedPlanId
        ? plans.filter(plan => plan.planId === selectedPlanId)
        : plans

    // Use API data if available, otherwise fallback to static data
    const displayPlans = filteredPlans.length > 0 ? filteredPlans : fallbackPlans

    // Feature Comparison Data - will be generated dynamically from plans
    const generateComparisonFeatures = (plans: Plan[]) => {
        if (plans.length === 0) return []

        // Get all unique features from all plans
        const allFeatures = new Set<string>()
        plans.forEach(plan => {
            plan.features.forEach(feature => {
                const featureName = typeof feature === 'object' ? feature.name : feature
                allFeatures.add(featureName)
            })
        })

        // Create comparison rows
        const features = Array.from(allFeatures).map(feature => {
            const row: any = { name: feature }
            plans.forEach(plan => {
                const featureData = plan.features.find(f =>
                    typeof f === 'object' ? f.name === feature : f === feature
                )
                if (featureData) {
                    if (typeof featureData === 'object') {
                        if (featureData.limit) {
                            row[plan.name.toLowerCase()] = `${featureData.limit}`
                        } else {
                            row[plan.name.toLowerCase()] = "unlimited"
                        }
                    } else {
                        row[plan.name.toLowerCase()] = true
                    }
                } else {
                    row[plan.name.toLowerCase()] = false
                }
            })
            return row
        })

        return features
    }

    const comparisonFeatures = generateComparisonFeatures(displayPlans)



    // FAQ Data
    const faqs = [
        {
            // icon: HelpCircle,
            category: "Getting Started",
            question: "Am I locked into a contract with Duct Architect?",
            answer: "No, Duct Architect offers the flexibility your HVAC business needs. Unlike some other field service management software, we do not require rigid long-term contracts. Canceling or adjusting your plan is designed to be simple and hassle-free, allowing you to scale with ease. For full details, please contact our support team.",
            color: "bg-blue-100 text-blue-600"
        },
        {
            // icon: Shield,
            category: "Security",
            question: "How does the free plan work?",
            answer: "Our free plan provides an excellent starting point for small HVAC businesses or solo technicians. It grants access to essential HVAC software features, enabling you to manage basic field operations and learn the platform, while also experiencing key functionalities such as inventory management and invoice management, without an initial investment.",
            color: "bg-green-100 text-green-600"
        },
        {
            // icon: CreditCard,
            category: "Pricing",
            question: "How do I choose the best HVAC software plan for my company's operational needs?",
            answer: "Assess your current HVAC service scale and projected business growth. If you're utilizing the free plan and need more capacity for worker tracking, supplier management, or purchase orders, consider our Professional plan. Larger organizations requiring comprehensive HVAC project management, customer relationship management (CRM), and parts inventory optimization should consider the Enterprise plan for robust HVAC business process automation.",
            color: "bg-purple-100 text-purple-600"
        },
        {
            // icon: Users,
            category: "Team",
            question: "How do I initiate my subscription to an HVAC software plan?",
            answer: "You can easily begin your subscription by clicking the Sign Up to Get Started button associated with your chosen plan on our pricing page. The process is streamlined to get your HVAC business solutions up and running swiftly.",
            color: "bg-orange-100 text-orange-600"
        },
    ];


    const renderComparisonCell = (value: string | boolean) => {
        if (typeof value === "boolean") {
            return value ? (
                <Check className="mx-auto h-4 w-4 text-[#0066FF]" />
            ) : (
                <X className="mx-auto h-4 w-4 text-gray-300" />
            )
        }
        if (typeof value === "string" && value !== "true" && value !== "false") {
            // This is a limit value
            return (
                <div className="text-center">
                    <Check className="mx-auto h-4 w-4 text-[#0066FF] mb-1" />
                    <span className="text-xs text-gray-600">{value === "null" || value === "unlimited" ? "Unlimited" : value}</span>
                </div>
            )
        }
        return <span className="text-sm font-medium text-gray-800">{value}</span>
    }
    const [activeIndex, setActiveIndex] = useState<number | null>(null)

    const [api, setApi] = useState<any>(null) // store carousel instance
    const [current, setCurrent] = useState(0)



    // Handle plan selection with authentication check
    const handlePlanSelection = (plan: Plan) => {
        if (!isAuthenticated) {
            // Redirect to register page if user is not authenticated
            router.push('/auth/register')
            return
        }

        // If user is authenticated, redirect to dashboard or appropriate page
        if (user?.role === 'super-admin' || user?.role === 'super_admin') {
            router.push('/super-admin/dashboard')
        } else if (user?.role === 'worker') {
            router.push('/workers/login')
        } else {
            router.push('/dashboard')
        }
    }


    return (
        <>
            <PublicHeader />
            <main className="min-h-screen  text-[#111827]">
                {/* Hero Section */}
                <section className="relative overflow-hidden py-16 md:py-24 lg:py-32">
                    {/* Background Image */}
                    <div className="absolute inset-0">
                        <Image
                            src="/pricing.jpg"
                            alt="Hero Background"
                            className="w-full h-full object-cover"
                            priority
                            fill
                            sizes="100vw"
                            style={{ objectFit: "cover", objectPosition: "center 85%" }}
                            placeholder="blur"
                            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
                        />
                        {/* Gradient Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/60 to-black/65"></div>
                    </div>

                    {/* Hero Content */}
                    <div className="relative container mx-auto px-4 text-center text-white">
                        <h1 className="text-5xl mb-6">
                            Choose the Right Plan for Your{" "}
                            <span className="bg-gradient-to-r from-[#0066FF] to-[#003366] bg-clip-text ">
                                HVAC Business
                            </span>
                        </h1>
                        <p className="mx-auto max-w-2xl text-lg md:text-xl text-gray-200 mb-8">
                            Flexible plans designed for every size from startups to enterprises.
                        </p>

                        {/* Currency and Billing Toggle */}
                        <div className="flex flex-col items-center gap-4">
                            {/* Billing Toggle - Only show if yearly plans are available */}
                            {hasYearlyPlans && (
                                <div className="bg-white/10 backdrop-blur-sm p-1 rounded-lg">
                                    <button
                                        onClick={() => handleBillingCycleChange('monthly')}
                                        className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${billingCycle === 'monthly'
                                            ? 'bg-white text-gray-900 shadow-sm'
                                            : 'text-gray-200 hover:text-white'
                                            }`}
                                    >
                                        Monthly
                                    </button>
                                    <button
                                        onClick={() => handleBillingCycleChange('yearly')}
                                        className={`px-6 py-2 rounded-md text-sm font-medium transition-all relative ${billingCycle === 'yearly'
                                            ? 'bg-white text-gray-900 shadow-sm'
                                            : 'text-gray-200 hover:text-white'
                                            }`}
                                    >
                                        Yearly
                                        <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
                                            Free {YEARLY_FREE_MONTHS} months
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Selected Plan Details Section - Only show when a specific plan is selected */}
                {selectedPlanId && displayPlans.length === 1 && (
                    <section className="py-8 bg-blue-50">
                        <div className="container mx-auto px-4">
                            <div className="text-center mb-8">
                                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                                    {displayPlans[0].name} Plan Details
                                </h2>
                                <p className="text-lg text-gray-600">
                                    Complete feature breakdown and pricing information
                                </p>
                            </div>

                            <div className="max-w-4xl mx-auto">
                                <Card className="p-8">
                                    <div className="flex justify-between items-start mb-6">
                                        <div>
                                            <h3 className="text-2xl font-bold text-gray-900">
                                                {displayPlans[0].name} Plan
                                            </h3>
                                            <p className="text-gray-600">{displayPlans[0].description}</p>
                                        </div>
                                        <Button
                                            onClick={() => {
                                                const params = new URLSearchParams(searchParams.toString())
                                                params.delete('plan')
                                                router.push(`/plan?${params.toString()}`)
                                            }}
                                            className="text-blue-600 border border-blue-600 hover:bg-blue-50 bg-white"
                                        >
                                            View All Plans
                                        </Button>
                                    </div>

                                    <div className="grid md:grid-cols-2 gap-8">
                                        <div>
                                            <h3 className="text-2xl font-bold mb-4">Pricing</h3>
                                            <div className="text-4xl font-bold text-blue-600 mb-2">
                                                {displayPlans[0].price}
                                            </div>
                                                <p className="text-gray-600 mb-6">Billed {billingCycle === 'yearly' ? 'annually' : 'monthly'}</p>

                                            <Button
                                                onClick={() => handlePlanSelection(displayPlans[0])}
                                                className="w-full py-3 text-lg font-medium bg-blue-600 hover:bg-blue-700 text-white"
                                            >
                                                {(() => {
                                                    const plan = displayPlans[0]
                                                    const isFree = plan.price === "Free" || (plan.monthlyPrice ?? 0) < 0.1
                                                    if (isFree) {
                                                        return "Get Started Free"
                                                    }
                                                    if (plan.hasFreeTrial && ((plan.freeTrialMonths || 0) > 0 || (plan.freeTrialDays || 0) > 0)) {
                                                        return `Start ${plan.freeTrialText || 'Free Trial'}`
                                                    }
                                                    return plan.buttonText || `Choose ${plan.name}`
                                                })()}
                                            </Button>
                                        </div>

                                        <div>
                                            <h3 className="text-2xl font-bold mb-4">Features</h3>
                                            <ul className="space-y-3">
                                                {displayPlans[0].features.map((feature, index) => (
                                                    <li key={index} className="flex items-start gap-2">
                                                        <Check className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                                                        <div className="flex-1">
                                                            <span className="text-sm text-gray-700">
                                                                {typeof feature === 'object' ? feature.name : feature}
                                                            </span>
                                                            {typeof feature === 'object' && (
                                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 ml-2">
                                                                    {feature.limit ? `Limit: ${feature.limit}` : 'Unlimited'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                </Card>
                            </div>
                        </div>
                    </section>
                )}

                {/* Pricing Cards Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        {loading || authLoading ? (
                            <div className="flex justify-center items-center py-20">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0066FF]"></div>
                            </div>
                        ) : error ? (
                            <div className="text-center py-20">
                                <p className="text-red-600 mb-4">Error loading plans: {error}</p>
                                <Button onClick={() => window.location.reload()} className="border border-gray-300 hover:bg-gray-50">
                                    Try Again
                                </Button>
                            </div>
                        ) : (
                            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                                {displayPlans.map((plan, index) => (
                                    <Card
                                        key={plan.planId || plan.name || index}
                                        className={`relative flex flex-col bg-white border border-gray-200 transition-all duration-300 hover:shadow-xl ${plan.popular ? "lg:scale-105 border-[#0066FF] shadow-lg" : ""
                                            }`}
                                    >
                                        {plan.popular && (
                                            <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#0066FF] text-white">
                                                Most Popular
                                            </Badge>
                                        )}

                                        {/* Free Trial Badge */}
                                        {plan.hasFreeTrial && ((plan.freeTrialMonths || 0) > 0 || (plan.freeTrialDays || 0) > 0) && (
                                            <div className="absolute -top-3 right-4">
                                                <span className="bg-green-500 text-white text-xs px-3 py-1 rounded-full font-medium">
                                                    {plan.freeTrialText}
                                                </span>
                                            </div>
                                        )}

                                        <CardHeader>
                                            <CardTitle className="text-2xl font-bold">{plan.name}</CardTitle>
                                            <CardDescription className="text-gray-600">{plan.description}</CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex-1 space-y-6">
                                            <div>
                                                {(() => {
                                                    const currencySymbol = getCurrencySymbol(plan.currency || 'USD')
                                                    const amount = Number(plan.monthlyPrice) || (typeof plan.price === 'number' ? plan.price : Number(plan.price)) || 0
                                                    const isFree = plan.price === "Free" || amount < 0.1

                                                    const showDiscount = plan.showMarketingDiscount && plan.marketingDiscountPercent && plan.marketingDiscountPercent > 0

                                                    if (isFree) {
                                                        return <span className="text-4xl font-extrabold">Free</span>
                                                    }

                                                    const cycleLabel = billingCycle === 'yearly' ? 'year' : 'month'

                                                    if (showDiscount) {
                                                        const currentPrice = Number(plan.monthlyPrice) || amount
                                                        const crossedOutPrice = currentPrice + (currentPrice * (plan.marketingDiscountPercent || 0) / 100)
                                                        return (
                                                            <div>
                                                                <div className="flex items-baseline gap-1 flex-wrap">
                                                                    <span className="text-2xl text-red-500 line-through">
                                                                        {currencySymbol} {crossedOutPrice.toFixed(0)}
                                                                    </span>
                                                                    <span className="text-4xl font-extrabold">
                                                                        {currencySymbol} {currentPrice}
                                                                    </span>
                                                                    <span className="text-lg text-gray-500">/{cycleLabel}</span>
                                                                </div>
                                                                {(plan.currency || 'INR').toUpperCase() === 'INR' && (
                                                                    <div className="text-xs text-gray-400">+ 18% GST applicable at checkout</div>
                                                                )}
                                                            </div>
                                                        )
                                                    }

                                                    return (
                                                        <div>
                                                            <div className="flex items-baseline gap-1">
                                                                <span className="text-4xl font-extrabold">
                                                                    {currencySymbol} {amount}
                                                                </span>
                                                                <span className="text-lg text-gray-500">/{cycleLabel}</span>
                                                            </div>
                                                            {(plan.currency || 'INR').toUpperCase() === 'INR' && (
                                                                <div className="text-xs text-gray-400">+ 18% GST applicable at checkout</div>
                                                            )}
                                                        </div>
                                                    )
                                                })()}
                                            </div>
                                            <ul className="space-y-3">
                                                {plan.features.map((feature, featureIndex) => (
                                                    <li key={featureIndex} className="flex items-start gap-2">
                                                        <Check className="h-5 w-5 text-[#0066FF] flex-shrink-0 mt-0.5" />
                                                        <div className="flex-1">
                                                            <span className="text-sm text-gray-700">
                                                                {typeof feature === 'object' ? feature.name : feature}
                                                            </span>
                                                            {typeof feature === 'object' && (
                                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 ml-2">
                                                                    {feature.limit ? `Limit: ${feature.limit}` : 'Unlimited'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        </CardContent>
                                        <CardFooter>
                                            <Button
                                                onClick={() => handlePlanSelection(plan)}
                                                className={`w-full py-6 text-base font-medium ${plan.popular
                                                    ? "bg-[#0066FF] hover:bg-[#0050cc] text-white"
                                                    : "bg-[#E8F0FF] border border-[#0066FF] text-[#0066FF] hover:bg-[#d8e5fc]"
                                                    }`}
                                            >
                                                {(() => {
                                                    const isFree = plan.price === "Free" || (plan.monthlyPrice ?? 0) < 0.1
                                                    if (isFree) {
                                                        return "Get Started Free"
                                                    }
                                                    if (plan.hasFreeTrial && ((plan.freeTrialMonths || 0) > 0 || (plan.freeTrialDays || 0) > 0)) {
                                                        // return `Start ${plan.freeTrialText || 'Free Trial'}`
                                                        return `Start Free Trial`
                                                    }
                                                    return plan.buttonText || `Choose ${plan.name}`
                                                })()}
                                            </Button>
                                        </CardFooter>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                {/* Feature Comparison Table */}
                <section className=" py-16">
                    <div className="container mx-auto px-4">
                        <div className="mb-10 text-center">
                            <h2 className="text-3xl font-bold mb-2 dark:text-foreground">Feature Comparison</h2>
                            <p className="text-gray-600 dark:text-muted-foreground">Compare all features across our plans</p>
                        </div>
                        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-card border border-gray-200 dark:border-border shadow-lg">
                            <table className="w-full min-w-[600px]">
                                <thead className="bg-gray-50 dark:bg-muted/50">
                                    <tr>
                                        <th className="p-4 text-left text-sm font-semibold text-gray-800 dark:text-foreground">Feature</th>
                                        {displayPlans.map((plan, index) => (
                                            <th key={plan.planId || plan.name || index} className="p-4 text-center text-sm font-semibold text-gray-800 dark:text-foreground">
                                                {plan.name}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {comparisonFeatures.map((feature, index) => (
                                        <tr
                                            key={feature.name}
                                            className={index % 2 === 0 ? "bg-gray-50 dark:bg-muted/20" : "bg-white dark:bg-card"}
                                        >
                                            <td className="p-4 text-sm text-gray-700 dark:text-foreground">{feature.name}</td>
                                            {displayPlans.map((plan, planIndex) => (
                                                <td key={plan.planId || plan.name || planIndex} className="p-4 text-center">
                                                    {renderComparisonCell(feature[plan.name.toLowerCase()])}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                {/* Testimonials Section */}
                <section className="py-16 sm:py-20 bg-gray-50">
                    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                        {/* Header */}
                        <div className="text-center mb-12 sm:mb-16">
                            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
                                Trusted by HVAC Professionals Nationwide
                            </h2>
                            <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto px-4 sm:px-0">
                                See how contractors like you are transforming their businesses with Duct Architect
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
                                        <CarouselItem key={index} className="pl-2 md:pl-4 md:basis-1/2 lg:basis-1/3">
                                            <Card className="p-6 sm:p-8 hover:shadow-xl transition-all duration-300 relative overflow-hidden group h-full">
                                                {/* Background Quote Icon */}
                                                <div className="absolute top-4 right-4 opacity-10 group-hover:opacity-20 transition-opacity">
                                                    <Quote className="w-12 h-12 sm:w-16 sm:h-16 text-blue-600" />
                                                </div>

                                                {/* Rating */}
                                                <div className="flex items-center mb-4 sm:mb-6">
                                                    {[...Array(testimonial.rating)].map((_, i) => (
                                                        <Star key={i} className="w-4 h-4 sm:w-5 sm:h-5 fill-yellow-400 text-yellow-400" />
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
                            {/* <div className="flex justify-center mt-8 space-x-2">
                                {staticTestimonials.map((_, index) => (
                                    <button
                                        key={index}
                                        onClick={() => api?.scrollTo(index)}
                                        className={`w-2 h-2 rounded-full transition-all duration-200 
                                            ${index === current
                                                ? "bg-blue-600 w-8"
                                                : "bg-gray-300 hover:bg-gray-400"
                                            }`}
                                        aria-label={`Go to testimonial ${index + 1}`}
                                    />
                                ))}
                            </div> */}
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
                                            {/* Icon and Category */}
                                            <div className="flex items-center justify-between gap-2 mb-4">
                                                <div className="flex items-center space-x-3 w-full">
                                                    {/* Question */}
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

                        {/* <div className="text-center mb-8">
          <Button
            variant="outline"
            className="bg-blue-600 hover:bg-blue-700 text-white hover:text-white "
            onClick={() => router.push("/faq")}
          >
            View All FAQ
          </Button></div> */}

                    </div>
                </section>
            </main>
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
        </>
    )
}

export default Page
