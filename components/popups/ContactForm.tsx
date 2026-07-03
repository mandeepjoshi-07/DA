"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useState, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Calculator, User, Mail, Phone, MessageSquare, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { ReCaptcha } from "@/components/ui/recaptcha"

interface ContactFormProps {
  isOpen: boolean
  onClose: () => void
}

// Zod validation schema
const contactFormSchema = z.object({
  name: z
    .string()
    .min(1, "Full name is required")
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be less than 50 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes"),
  email: z
    .string()
    .min(1, "Email address is required")
    .email("Please enter a valid email address")
    .max(100, "Email must be less than 100 characters")
    .refine((value) => {
      return !value.includes('.com.com') && !value.includes('.com.om') && !value.match(/\.com\.[a-z]{2,}$/i)
    }, "Please enter a valid email address (no multiple .com extensions)")
    .refine((value) => {
      return !value.includes('..')
    }, "Please enter a valid email address (no consecutive dots)"),
  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^[\+]?[1-9][\d]{0,15}$/, "Please enter a valid phone number")
    .refine((value) => {
      const cleanPhone = value.replace(/[\s\-\(\)]/g, '')
      return cleanPhone.length >= 10
    }, "Phone number must be at least 10 digits"),
  subject: z
    .string()
    .min(1, "Subject is required")
    .min(5, "Subject must be at least 5 characters")
    .max(100, "Subject must be less than 100 characters"),
  message: z
    .string()
    .max(1000, "Message must be less than 1000 characters"),
  recaptchaToken: z
    .string()
    .min(1, "Please complete the reCAPTCHA verification")
})

type FormData = z.infer<typeof contactFormSchema>

export function ContactForm({ isOpen, onClose }: ContactFormProps) {
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null)
  const [recaptchaError, setRecaptchaError] = useState<string | null>(null)
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
    reset,
    watch,
    setValue,
    trigger
  } = useForm<FormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      subject: 'Calculator Access Request',
      message: 'Requesting access to HVAC calculation tools and calculator features.',
      recaptchaToken: ''
    },
    mode: 'onChange' // Validate on change to show errors immediately
  })

  // Reset form when modal closes
  const handleClose = () => {
    reset({
      name: '',
      email: '',
      phone: '',
      subject: 'Calculator Access Request',
      message: 'Requesting access to HVAC calculation tools and calculator features.',
      recaptchaToken: ''
    })
    setRecaptchaToken(null)
    setRecaptchaError(null)
    onClose()
  }

  // Handle reCAPTCHA verification
  const handleRecaptchaVerify = (token: string | null) => {
    if (token) {
      setRecaptchaToken(token)
      setValue('recaptchaToken', token, { shouldValidate: true })
      setRecaptchaError(null)
    } else {
      setRecaptchaToken(null)
      setValue('recaptchaToken', '', { shouldValidate: true })
      setRecaptchaError('Please complete the reCAPTCHA verification')
    }
  }

  const handleRecaptchaExpire = () => {
    setRecaptchaToken(null)
    setValue('recaptchaToken', '', { shouldValidate: true })
    setRecaptchaError('reCAPTCHA expired. Please verify again.')
  }

  const handleRecaptchaError = () => {
    setRecaptchaToken(null)
    setValue('recaptchaToken', '', { shouldValidate: true })
    setRecaptchaError('reCAPTCHA error. Please try again.')
  }

  // Challenge dismissed without completing — reset silently, no error
  const handleRecaptchaDismiss = () => {
    setRecaptchaToken(null)
    setValue('recaptchaToken', '', { shouldValidate: false })
    setRecaptchaError(null)
  }

  // Handle dialog open change - only close, don't validate
  const handleDialogChange = (open: boolean) => {
    if (!open) {
      handleClose()
    }
  }

  // Input restriction handlers
  const handleNameKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const char = e.key
    if (!/^[a-zA-Z\s'-]$/.test(char) && !['Backspace', 'Delete', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(char)) {
      e.preventDefault()
    }
  }

  const handleNamePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text')
    const filteredText = pastedText.replace(/[^a-zA-Z\s'-]/g, '')

    if (pastedText !== filteredText) {
      e.preventDefault()
      const currentValue = watch('name')
      setValue('name', currentValue + filteredText)
    }
  }

  const handlePhoneKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const char = e.key
    if (!/^[0-9+\-\(\)\s]$/.test(char) && !['Backspace', 'Delete', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight'].includes(char)) {
      e.preventDefault()
    }
  }

  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text')
    const filteredText = pastedText.replace(/[^0-9+\-\(\)\s]/g, '')

    if (pastedText !== filteredText) {
      e.preventDefault()
      const currentValue = watch('phone')
      setValue('phone', currentValue + filteredText)
    }
  }

  const onSubmit = async (data: FormData) => {
    // Validate reCAPTCHA before submission
    if (!recaptchaToken) {
      setRecaptchaError('Please complete the reCAPTCHA verification')
      toast.error('Please complete the reCAPTCHA verification')
      return
    }

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          phone: data.phone || undefined,
          subject: data.subject,
          message: data.message,
          recaptchaToken: recaptchaToken
        }),
      })

      const result = await response.json()

      if (response.ok) {
        toast.success("Thank you for showing interest! Our team will reach out soon to share more about Duct Architect and how it can help your business.")
        handleClose()
      } else {
        if (result.error === "DUPLICATE_EMAIL") {
          toast.error("You have already submitted a contact form recently. Please wait 24 hours before submitting again.")
        } else if (result.error === "RECAPTCHA_FAILED") {
          toast.error("reCAPTCHA verification failed. Please try again.")
          setRecaptchaToken(null)
          setValue('recaptchaToken', '')
          setRecaptchaError('reCAPTCHA verification failed. Please verify again.')
        } else {
          toast.error(result.message || "Failed to submit form. Please try again.")
        }
      }
    } catch (error) {
      console.error('Form submission error:', error)
      toast.error("Failed to submit form. Please try again.")
      // Reset reCAPTCHA on error
      setRecaptchaToken(null)
      setValue('recaptchaToken', '')
    }
  }

  // Handle form submission with validation
  const onFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Trigger validation for all fields
    // const isValid = await trigger()

    // if (!isValid) {
    //   const errorCount = Object.keys(errors).length
    //   toast.error(`Please fix ${errorCount} error${errorCount > 1 ? 's' : ''} before submitting.`)
    //   return
    // }

    // If validation passes, submit the form
    handleSubmit(onSubmit)()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogChange}>
      <DialogContent className="sm:max-w-lg max-h-[100vh] overflow-y-auto" onEscapeKeyDown={handleClose} onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <Calculator className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle>Request a Demo</DialogTitle>
          <DialogDescription className="">
            Fill in your details below and we'll get you started with our HVAC calculation tools.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onFormSubmit} className="space-y-4" noValidate>
          {/* Error Summary */}
          {/* {Object.keys(errors).length > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-800 mb-2">
                <AlertCircle className="h-5 w-5" />
                <span className="font-medium">Please fix the following errors:</span>
              </div>
              <ul className="text-sm text-red-700 space-y-1">
                {Object.entries(errors).map(([field, error]) => (
                  <li key={field} className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                    <span className="capitalize">{field}: {error?.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )} */}

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                {...register('name')}
                onKeyPress={handleNameKeyPress}
                onPaste={handleNamePaste}
                placeholder="Enter your full name"
                className={errors.name ? "border-red-500 focus:border-red-500" : ""}
              />
              {errors.name && (
                <div className="flex items-center gap-1 text-sm text-red-600">
                  
                  <span>{errors.name.message}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email Address <span className="text-red-500">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                {...register('email')}
                placeholder="your@email.com"
                className={errors.email ? "border-red-500 focus:border-red-500" : ""}
              />
              {errors.email && (
                <div className="flex items-center gap-1 text-sm text-red-600">
                   <span>{errors.email.message}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Phone Number <span className="text-red-500">*</span>
              </Label>
              <Input
                id="phone"
                type="tel"
                {...register('phone')}
                onKeyPress={handlePhoneKeyPress}
                onPaste={handlePhonePaste}
                placeholder="+1 (555) 123-4567"
                className={errors.phone ? "border-red-500 focus:border-red-500" : ""}
              />
              {errors.phone && (
                <div className="flex items-center gap-1 text-sm text-red-600">
                   <span>{errors.phone.message}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="message" className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Specific Requirements
              </Label>
              <Textarea
                id="message"
                {...register('message')}
                placeholder="Tell us about your project requirements, room sizes, or any specific calculations you need..."
                rows={3}
                className={errors.message ? "border-red-500 focus:border-red-500" : ""}
              />
              {errors.message && (
                <div className="flex items-center gap-1 text-sm text-red-600">
                   <span>{errors.message.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* Hidden input for recaptchaToken to register with form */}
          <input
            type="hidden"
            {...register('recaptchaToken')}
          />

          {/* reCAPTCHA */}
          <div className="space-y-2">
            <ReCaptcha
              onVerify={handleRecaptchaVerify}
              onExpire={handleRecaptchaExpire}
              onError={handleRecaptchaError}
              onDismiss={handleRecaptchaDismiss}
              disabled={isSubmitting}
              className="flex justify-center"
            />
            {(errors.recaptchaToken || recaptchaError) && (
              <div className="flex items-center gap-1 text-sm text-red-600">
                <span>{errors.recaptchaToken?.message || recaptchaError}</span>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              className="flex-1"
              disabled={isSubmitting || !recaptchaToken}
            >
              {isSubmitting ? "Submitting..." : "Request a Demo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
