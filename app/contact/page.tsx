'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Linkedin,
  Facebook,
  Instagram,
  Youtube
} from 'lucide-react'
import Link from 'next/link'

const TypedLink = Link as any
import { toast } from 'sonner'
import api from '@/lib/axios'
import { PublicHeader } from '@/components/public-header'
import { Footer } from '@/components/footer'
import { ContactForm } from '@/components/popups/ContactForm'
import { InterestPopup } from '@/components/popups/InterestPopup'
import Image from 'next/image'
import HubSpotForm from '@/components/hubspot-form'

interface ContactFormData {
  name: string
  email: string
  subject: string
  message: string
}

interface ValidationError {
  path: string[]
  message: string
}

interface FormErrors {
  [key: string]: string
}

export default function ContactPage () {
  const [formData, setFormData] = useState<ContactFormData>({
    name: '',
    email: '',
    subject: '',
    message: ''
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [generalError, setGeneralError] = useState<string>('')
  const [showContactForm, setShowContactForm] = useState(false)
  const [showInterestPopup, setShowInterestPopup] = useState(false)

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

  const handleInputChange = (field: keyof ContactFormData, value: string) => {
    // Clear field-specific error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
    // Clear general error when user interacts with form
    if (generalError) {
      setGeneralError('')
    }
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleNameKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Only allow letters and spaces in name field
    const char = e.key
    if (
      !/^[a-zA-Z\s]$/.test(char) &&
      ![
        'Backspace',
        'Delete',
        'Tab',
        'Enter',
        'ArrowLeft',
        'ArrowRight'
      ].includes(char)
    ) {
      e.preventDefault()
    }
  }

  const handleNamePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    // Filter pasted content to only allow letters and spaces
    const pastedText = e.clipboardData.getData('text')
    const filteredText = pastedText.replace(/[^a-zA-Z\s]/g, '')

    if (pastedText !== filteredText) {
      e.preventDefault()
      const newValue = formData.name + filteredText
      handleInputChange('name', newValue)
    }
  }

  const handleBlur = (field: keyof ContactFormData) => {
    // Validate individual field on blur
    const newErrors: FormErrors = { ...errors }

    switch (field) {
      case 'name':
        if (!formData.name.trim()) {
          newErrors.name = 'Name is required'
        } else if (formData.name.trim().length < 2) {
          newErrors.name = 'Name must be at least 2 characters'
        } else if (formData.name.trim().length > 50) {
          newErrors.name = 'Name must be less than 50 characters'
        } else if (!/^[a-zA-Z\s]+$/.test(formData.name.trim())) {
          newErrors.name = 'Name can only contain letters and spaces'
        } else {
          delete newErrors.name
        }
        break
      case 'email':
        if (!formData.email.trim()) {
          newErrors.email = 'Email is required'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
          newErrors.email = 'Please enter a valid email address'
        } else if (formData.email.length > 100) {
          newErrors.email = 'Email must be less than 100 characters'
        } else {
          delete newErrors.email
        }
        break
      case 'subject':
        if (!formData.subject.trim()) {
          newErrors.subject = 'Subject is required'
        } else if (formData.subject.trim().length < 5) {
          newErrors.subject = 'Subject must be at least 5 characters'
        } else if (formData.subject.trim().length > 100) {
          newErrors.subject = 'Subject must be less than 100 characters'
        } else {
          delete newErrors.subject
        }
        break
      case 'message':
        if (!formData.message.trim()) {
          newErrors.message = 'Message is required'
        } else if (formData.message.trim().length < 10) {
          newErrors.message = 'Message must be at least 10 characters'
        } else if (formData.message.trim().length > 1000) {
          newErrors.message = 'Message must be less than 1000 characters'
        } else {
          delete newErrors.message
        }
        break
    }

    setErrors(newErrors)
  }

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    // Enhanced client-side validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required'
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters'
    } else if (formData.name.trim().length > 50) {
      newErrors.name = 'Name must be less than 50 characters'
    } else if (!/^[a-zA-Z\s]+$/.test(formData.name.trim())) {
      newErrors.name = 'Name can only contain letters and spaces'
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address'
    } else if (formData.email.length > 100) {
      newErrors.email = 'Email must be less than 100 characters'
    }

    if (!formData.subject.trim()) {
      newErrors.subject = 'Subject is required'
    } else if (formData.subject.trim().length < 5) {
      newErrors.subject = 'Subject must be at least 5 characters'
    } else if (formData.subject.trim().length > 100) {
      newErrors.subject = 'Subject must be less than 100 characters'
    }

    if (!formData.message.trim()) {
      newErrors.message = 'Message is required'
    } else if (formData.message.trim().length < 10) {
      newErrors.message = 'Message must be at least 10 characters'
    } else if (formData.message.trim().length > 1000) {
      newErrors.message = 'Message must be less than 1000 characters'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Clear previous errors
    setErrors({})
    setGeneralError('')

    // Client-side validation
    if (!validateForm()) {
      return
    }

    setIsSubmitting(true)

    try {
      const response = await api.post('/api/contact', formData)

      const data = response.data

      if (response.status === 200) {
        setIsSubmitted(true)
        toast.success('Message sent successfully!')
        setFormData({ name: '', email: '', subject: '', message: '' })
        setErrors({})
        setGeneralError('')
      } else {
        // Handle server-side validation errors
        if (response.status === 400 && data.errors) {
          const serverErrors: FormErrors = {}

          // Convert Zod error format to field-specific errors
          data.errors.forEach((error: ValidationError) => {
            const field = error.path[0] as string
            serverErrors[field] = error.message
          })

          setErrors(serverErrors)

          // Show toast with general error message
          toast.error('Please fix the errors below')
        } else {
          // Handle other server errors
          const errorMessage =
            data.message || 'Failed to send message. Please try again.'
          setGeneralError(errorMessage)
          toast.error(errorMessage)
        }
      }
    } catch (error: any) {
      console.error('Contact form error:', error)
      const errorMessage =
        error.response?.data?.message ||
        'An error occurred. Please check your connection and try again.'
      setGeneralError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }
  const getFieldError = (field: keyof ContactFormData): string => {
    return errors[field] || ''
  }

  const hasFieldError = (field: keyof ContactFormData): boolean => {
    return !!errors[field]
  }

  const isFormValid = (): boolean => {
    return (
      formData.name.trim().length >= 2 &&
      formData.name.trim().length <= 50 &&
      /^[a-zA-Z\s]+$/.test(formData.name.trim()) &&
      formData.email.trim().length > 0 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) &&
      formData.email.length <= 100 &&
      formData.subject.trim().length >= 5 &&
      formData.subject.trim().length <= 100 &&
      formData.message.trim().length >= 10 &&
      formData.message.trim().length <= 1000
    )
  }

  const contactMethods = [
    {
      icon: Mail,
      title: 'Email',
      value: 'support@ductarchitect.com',
      description: 'Send us an email anytime',
      link: 'mailto:support@ductarchitect.com'
    },
    {
      icon: Phone,
      title: 'Phone',
      value: '+91 9251643282',
      description: 'Mon-Fri 9AM-6PM IST',
      link: 'tel:+919251643282'
    },
    {
      icon: MapPin,
      title: 'Office',
      value: 'Microlent System, Manohar 5th Floor CYB -6 RIICO Cyber Park',
      description:
        'near Saras Dairy, Heavy Industrial Area Phase II, Jodhpur, Rajasthan 342003',
      link: '#'
    },
    {
      icon: Clock,
      title: 'Business Hours',
      value: 'Monday - Friday',
      description: '9:00 AM - 6:00 PM IST',
      link: '#'
    }
  ]

  if (isSubmitted) {
    return (
      <div className='min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center'>
        <Card className='w-full max-w-md text-center'>
          <CardHeader>
            <CheckCircle className='h-16 w-16 text-green-600 mx-auto mb-4' />
            <CardTitle className='text-2xl'>Message Sent!</CardTitle>
            <CardDescription>
              Thank you for contacting us. We'll get back to you within 24
              hours.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setIsSubmitted(false)} className='w-full'>
              Send Another Message
            </Button>
            <TypedLink href='/' className='block mt-4'>
              <Button variant='outline' className='w-full'>
                Back to Home
              </Button>
            </TypedLink>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className='min-h-screen bg-white dark:bg-background'>
      {/* Header */}
      <PublicHeader />

      <section className='relative py-28 overflow-hidden pt-35'>
        <div className='absolute inset-0'>
          <Image
            src='/Contact_us.jpg'
            alt='About Us'
            className='w-full h-full object-cover'
            priority={false}
            width={400}
            height={225}
          />
          <div className='absolute inset-0 bg-gradient-to-br from-black/50 via-black/50 to-black/45'></div>
        </div>
        <div className='relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white'>
          <h2 className='text-5xl md:text-6xl mb-6'>
            Let's Talk About Your HVAC Business
          </h2>
          <p className='text-xl text-blue-100 max-w-3xl mx-auto'>
            Have questions about Duct Architect's features, pricing, or how it
            can specifically benefit your HVAC company? Our sales team is eager
            to show you the difference.
          </p>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className='pt-4 pb-20'>
        <div className='container mx-auto px-4'>
          <div className='grid lg:grid-cols-2 gap-12 max-w-6xl mx-auto items-start'>
            {/* Contact Form */}
            <div>
              {/* <Card>
                <CardHeader>
                  <CardTitle className='text-2xl'>Send us a Message</CardTitle>
                  <CardDescription>
                    Fill out the form below and we'll get back to you as soon as
                    possible.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  
                  {generalError && (
                    <div className='mb-6 p-4 bg-red-50 border border-red-200 rounded-lg'>
                      <div className='flex items-center gap-2 text-red-800'>
                        <AlertCircle className='h-5 w-5' />
                        <span className='font-medium'>{generalError}</span>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className='space-y-6'>
                    <div className='grid md:grid-cols-2 gap-4'>
                      <div>
                        <label
                          htmlFor='name'
                          className='block text-sm font-medium text-gray-700 mb-2'
                        >
                          Name *
                        </label>
                        <Input
                          id='name'
                          type='text'
                          value={formData.name}
                          onChange={e =>
                            handleInputChange('name', e.target.value)
                          }
                          onBlur={() => handleBlur('name')}
                          onKeyPress={handleNameKeyPress}
                          onPaste={handleNamePaste}
                          placeholder='Your full name'
                          className={
                            hasFieldError('name')
                              ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                              : ''
                          }
                        />
                        {hasFieldError('name') && (
                          <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
                            {getFieldError('name')}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor='email'
                          className='block text-sm font-medium text-gray-700 mb-2'
                        >
                          Email *
                        </label>
                        <Input
                          id='email'
                          type='email'
                          value={formData.email}
                          onChange={e =>
                            handleInputChange('email', e.target.value)
                          }
                          onBlur={() => handleBlur('email')}
                          placeholder='your@email.com'
                          className={
                            hasFieldError('email')
                              ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                              : ''
                          }
                        />
                        {hasFieldError('email') && (
                          <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
                            {getFieldError('email')}
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor='subject'
                        className='block text-sm font-medium text-gray-700 mb-2'
                      >
                        Subject *
                      </label>
                      <Input
                        id='subject'
                        type='text'
                        value={formData.subject}
                        onChange={e =>
                          handleInputChange('subject', e.target.value)
                        }
                        onBlur={() => handleBlur('subject')}
                        placeholder="What's this about?"
                        className={
                          hasFieldError('subject')
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                            : ''
                        }
                      />
                      {hasFieldError('subject') && (
                        <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
                          {getFieldError('subject')}
                        </p>
                      )}
                    </div>
                    <div>
                      <div className='flex justify-between items-center mb-2'>
                        <label
                          htmlFor='message'
                          className='block text-sm font-medium text-gray-700'
                        >
                          Message *
                        </label>
                        <span className='text-sm text-gray-500'>
                          {formData.message.length}/1000
                        </span>
                      </div>
                      <Textarea
                        id='message'
                        value={formData.message}
                        onChange={e =>
                          handleInputChange('message', e.target.value)
                        }
                        onBlur={() => handleBlur('message')}
                        placeholder='Tell us more about your inquiry...'
                        rows={6}
                        className={
                          hasFieldError('message')
                            ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                            : ''
                        }
                      />
                      {hasFieldError('message') && (
                        <p className='mt-1 text-sm text-red-600 flex items-center gap-1'>
                          {getFieldError('message')}
                        </p>
                      )}
                    </div>
                    <Button
                      type='submit'
                      disabled={isSubmitting || !isFormValid()}
                      className={`w-full ${
                        isFormValid() && !isSubmitting
                          ? 'bg-green-600 hover:bg-green-700'
                          : ''
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <div className='animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2'></div>
                          Sending...
                        </>
                      ) : isFormValid() ? (
                        <>
                          <CheckCircle className='h-4 w-4 mr-2' />
                          Send Message
                        </>
                      ) : (
                        <>
                          <Send className='h-4 w-4 mr-2' />
                          Send Message
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card> */}
               <HubSpotForm />
            </div>

           

          

            {/* Contact Information */}
            <div className='space-y-8 pt-16'>
              <div>
                <h2 className='text-2xl font-bold text-gray-900 dark:text-foreground mb-6'>
                  Contact Information
                </h2>
                <div className='space-y-4'>
                  {contactMethods.map((method, index) => (
                    <div key={index} className='flex items-start gap-4'>
                      <div className='flex-shrink-0'>
                        <method.icon className='h-6 w-6 text-blue-600 dark:text-blue-400' />
                      </div>
                      <div>
                        <h3 className='font-semibold text-gray-900 dark:text-foreground'>
                          {method.title}
                        </h3>
                        <a
                          href={method.link}
                          className='text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors'
                        >
                          {method.value}
                        </a>
                        <p className='text-sm text-gray-600 dark:text-muted-foreground'>
                          {method.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className='text-xl font-semibold text-gray-900 dark:text-foreground mb-4'>
                  Why Choose Duct Architect?
                </h3>
                <div className='space-y-3'>
                  <div className='flex items-center gap-3'>
                    <CheckCircle className='h-5 w-5 text-green-600 flex-shrink-0' />
                    <span className='text-gray-700 dark:text-muted-foreground'>
                      Professional HVAC calculations
                    </span>
                  </div>
                  <div className='flex items-center gap-3'>
                    <CheckCircle className='h-5 w-5 text-green-600 flex-shrink-0' />
                    <span className='text-gray-700 dark:text-muted-foreground'>24/7 customer support</span>
                  </div>
                  <div className='flex items-center gap-3'>
                    <CheckCircle className='h-5 w-5 text-green-600 flex-shrink-0' />
                    <span className='text-gray-700 dark:text-muted-foreground'>Free access available</span>
                  </div>
                  <div className='flex items-center gap-3'>
                    <CheckCircle className='h-5 w-5 text-green-600 flex-shrink-0' />
                    <span className='text-gray-700 dark:text-muted-foreground'>
                      Regular updates and improvements
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

     

      {/* Request a Personalized Demo Section */}
      <section className='py-16 sm:py-20 md:py-24 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-background dark:via-background dark:to-background'>
        <div className='container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl'>
          <Card className='border-0 shadow-xl bg-white/80 dark:bg-card backdrop-blur-sm overflow-hidden'>
            <CardContent className='p-8 md:p-12'>
              <div className='text-center'>
                <h2 className='text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-foreground mb-4 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent'>
                  Request a Personalized Demo
                </h2>
                <p className='text-lg sm:text-xl text-gray-600 dark:text-muted-foreground max-w-3xl mx-auto mb-8 leading-relaxed'>
                  See Duct Architect in action! Schedule a free, personalized
                  demo with one of our HVAC software specialists. We'll walk you
                  through how our platform can specifically streamline your HVAC
                  project management, calculations, invoicing, and more.
                </p>
                <Button
                  size='lg'
                  className='bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 px-8 py-6 text-lg'
                  onClick={() => setShowContactForm(true)}
                >
                  Request a Demo
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Connect with Us Online Section */}
      <section className='py-16 sm:py-20 md:py-24 bg-gradient-to-br from-gray-50 via-blue-50/30 to-gray-100 dark:from-muted/30 dark:via-background dark:to-muted/20'>
        <div className='container mx-auto px-4 sm:px-6 lg:px-8'>
          <div className='text-center mb-12'>
            <div className='inline-flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 mb-4 shadow-lg'>
              <svg
                className='w-7 h-7 text-white'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1'
                />
              </svg>
            </div>
            <h2 className='text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-foreground mb-4'>
              Connect with Us Online
            </h2>
            <p className='text-lg sm:text-xl text-gray-600 dark:text-muted-foreground max-w-3xl mx-auto'>
              Stay updated with the latest from Duct Architect, industry
              insights, and tips for HVAC business efficiency.
            </p>
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto'>
            {/* LinkedIn */}
            <Card className='group relative overflow-hidden border-2 border-gray-200 dark:border-border hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-2 bg-white dark:bg-card'>
              <CardContent className='p-6 h-full flex flex-col items-center text-center'>
                <div className='mb-4 p-3 bg-blue-600 text-white rounded-lg inline-block'>
                  <Linkedin className='h-8 w-8 text-white' strokeWidth={2} />
                </div>
                <h3 className='font-semibold text-gray-900 dark:text-foreground mb-2 text-lg'>
                  LinkedIn
                </h3>
                <p className='text-gray-600 dark:text-muted-foreground mb-4 text-sm leading-relaxed flex-grow'>
                  On LinkedIn you can find official news about new products,
                  announcements, and career opportunities at Duct Architect.
                </p>
                <Link
                  href='https://www.linkedin.com/company/ductarchitect/posts'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold flex items-center gap-1 group-hover:gap-2 transition-all'
                >
                  Learn More{' '}
                  <ChevronRight className='h-4 w-4 group-hover:translate-x-1 transition-transform' />
                </Link>
              </CardContent>
            </Card>

            {/* Facebook */}
            <Card className='group relative overflow-hidden border-2 border-gray-200 dark:border-border hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-2 bg-white dark:bg-card'>
              <CardContent className='p-6 h-full flex flex-col items-center text-center'>
                <div className='mb-4 p-3 bg-blue-600 text-white rounded-lg inline-block'>
                  <Facebook className='h-8 w-8 text-white' strokeWidth={2} />
                </div>
                <h3 className='font-semibold text-gray-900 dark:text-foreground mb-2 text-lg'>
                  Facebook
                </h3>
                <p className='text-gray-600 dark:text-muted-foreground mb-4 text-sm leading-relaxed flex-grow'>
                  Give us a like and follow on Facebook to keep up to date with
                  the newest resources on how to grow your company.
                </p>
                <Link
                  href='https://www.facebook.com/people/Duct-Architect/61557197305875/'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold flex items-center gap-1 group-hover:gap-2 transition-all'
                >
                  Learn More{' '}
                  <ChevronRight className='h-4 w-4 group-hover:translate-x-1 transition-transform' />
                </Link>
              </CardContent>
            </Card>

            {/* Instagram */}
            <Card className='group relative overflow-hidden border-2 border-gray-200 dark:border-border hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-2 bg-white dark:bg-card'>
              <CardContent className='p-6 h-full flex flex-col items-center text-center'>
                <div className='mb-4 p-3 bg-blue-600 text-white rounded-lg inline-block'>
                  <Instagram className='h-8 w-8 text-white' strokeWidth={2} />
                </div>
                <h3 className='font-semibold text-gray-900 dark:text-foreground mb-2 text-lg'>
                  Instagram
                </h3>
                <p className='text-gray-600 dark:text-muted-foreground mb-4 text-sm leading-relaxed flex-grow'>
                  Follow our IG to hear about new webinars and podcasts, and to
                  get inspired by Pros doing the work.
                </p>
                <Link
                  href='https://www.instagram.com/ductarchitect/'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold flex items-center gap-1 group-hover:gap-2 transition-all'
                >
                  Learn More{' '}
                  <ChevronRight className='h-4 w-4 group-hover:translate-x-1 transition-transform' />
                </Link>
              </CardContent>
            </Card>

            {/* YouTube */}
            <Card className='group relative overflow-hidden border-2 border-gray-200 dark:border-border hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-300 hover:shadow-xl hover:-translate-y-2 bg-white dark:bg-card'>
              <CardContent className='p-6 h-full flex flex-col items-center text-center'>
                <div className='mb-4 p-3 bg-blue-600 text-white rounded-lg inline-block'>
                  <Youtube className='h-8 w-8 text-white' strokeWidth={2} />
                </div>
                <h3 className='font-semibold text-gray-900 dark:text-foreground mb-2 text-lg'>
                  YouTube
                </h3>
                <p className='text-gray-600 dark:text-muted-foreground mb-4 text-sm leading-relaxed flex-grow'>
                  Subscribe to our YouTube channel to get advice and quick tips
                  on how to run your field service business.
                </p>
                <Link
                  href='https://www.youtube.com/@DuctArchitect'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-semibold flex items-center gap-1 group-hover:gap-2 transition-all'
                >
                  Learn More{' '}
                  <ChevronRight className='h-4 w-4 group-hover:translate-x-1 transition-transform' />
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Map Section */}
      <section className='py-0'>
        <div className='w-full h-96 bg-gray-200 relative rounded-lg overflow-hidden shadow-md'>
          <iframe
            src='https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3618.123456789!2d72.997044!3d26.2531772!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39418c31970b284f%3A0xa9d8d755894f17d8!2sManohar%205th%20Floor%20CYB%20-6%20RIICO%20Cyber%20Park%2C%20near%20Saras%20Dairy%2C%20Heavy%20Industrial%20Area%20Phase%20II%2C%20Jodhpur%2C%20Rajasthan%20342003!5e0!3m2!1sen!2sin!4v1234567890123!5m2!1sen!2sin'
            width='100%'
            height='100%'
            style={{ border: 0 }}
            allowFullScreen
            loading='lazy'
            referrerPolicy='no-referrer-when-downgrade'
            title='Duct Architect Office Location'
          ></iframe>
        </div>
      </section>

      <Footer />

      {/* Popup Components */}
      <InterestPopup
        isOpen={showInterestPopup}
        onShowInterest={handleShowInterest}
        onClose={handleCloseInterestPopup}
      />

      {/* Request a Demo Popup */}
      <ContactForm
        isOpen={showContactForm}
        onClose={() => setShowContactForm(false)}
      />
    </div>
  )
}
