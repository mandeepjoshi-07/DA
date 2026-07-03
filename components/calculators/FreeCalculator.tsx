"use client"

import React, { useState, useCallback, useEffect, useRef } from "react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Lock, Unlock, RefreshCw, AlertTriangle, ChevronRight } from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import {
  Unit,
  DuctData,
  calculateDiameterFromFriction,
  calculateDiameterFromVelocity,
  calculateVelocityFromDiameter,
  calculateFrictionFromVelocity,
  calculateDuctWidth,
  calculateAspectRatio,
  CalcualteImperialDuctDiameter,
  calculateFrictionLoss,
  getwidthImperial,
  calculateDiameter,
  calculateVelocity,
  calculateFrictionLossByAirAndDia,
  calculateFlowArea,
  calcuateImperialFlowArea,
  calculateImperialFlowAreaFromDuct,
  DEFAULT_VALUES,
  validateAirQuantity,
  validateFrictionLoss,
  validateVelocity,
} from "@/components/utils/duct-sizing-helper"
import { ContactForm } from "@/components/popups/ContactForm"
import { FreeCalculatorLeadModal } from "@/components/popups/FreeCalculatorLeadModal"
import Image from "next/image"
import { getDefaultUnitSystem } from "@/lib/utils/location-utils"

interface ValidationErrors {
  airQuantity?: string
  frictionLoss?: string
  velocity?: string
  width?: string
  height?: string
  general?: string
}

interface SliderConfig {
  min: number
  max: number
  step: number
  default: number
  marks?: number[]
}

interface UnitSliderConfigs {
  frictionLoss: SliderConfig
  velocity: SliderConfig
  height: SliderConfig
  width: SliderConfig
}

export default function FreeCalculator() {
  const [unit, setUnit] = useState<Unit>(Unit.SI) // Will be updated based on location
  const [loading, setLoading] = useState(false)
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})
  const [showContactForm, setShowContactForm] = useState(false)

  // Lead Capture state
  const [isLeadVerified, setIsLeadVerified] = useState(false)
  const [showLeadModal, setShowLeadModal] = useState(false)



  const handleCloseContactForm = () => {
    setShowContactForm(false)
  }

  const router = useRouter();


  // Slider configurations for different unit systems
  const sliderConfigs: Record<Unit, UnitSliderConfigs> = {
    [Unit.SI]: {
      frictionLoss: {
        min: .1,
        max: 80.0,
        step: 0.01,
        default: 0,
        // marks: [0.05, 0.3, 0.55, 0.8, 1.0]
      },
      velocity: {
        min: 1.5,
        max: 60,
        step: 0.5,
        default: 5,
        // marks: [3, 4, 5, 6, 7, 8, 9, 10]
      },
      height: {
        min: 100,
        max: 1000,
        step: 1,
        default: 200,
        // marks: [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]
      },
      width: {
        min: 100,
        max: 1000,
        step: 1,
        default: 500,
        // marks: [100, 300, 500, 700, 1000]
      }
    },
    [Unit.IMPERIAL]: {
      frictionLoss: {
        min: 0.01,
        max: 10.00,
        step: 0.01,
        default: 0.12,
        // marks: [0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.10, 0.11, 0.12, 0.13]
      },
      velocity: {
        min: 300,
        max: 12000,
        step: 1,
        default: 985,
        // marks: [590, 688, 786, 884, 982, 1080, 1178, 1276, 1374, 1472, 1570, 1668, 1766, 1864, 1968]
      },
      height: {
        min: 4,
        max: 40,
        step: 1,
        default: 12,
        // marks: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]
      },
      width: {
        min: 4,
        max: 40,
        step: 1,
        default: 8,
        // marks: [4, 12, 20, 28, 40]
      }
    }
  }

  const [selectedDuct, setSelectedDuct] = useState<DuctData>({
    id: "0",
    frictionLoss: "",
    velocity: "",
    width: "",
    height: DEFAULT_VALUES.SI.height,
    lockStatus: false,
    name: "",
    airQuantity: "",
    velocityStatus: false,
    velocityinputStatus: false,
    diaMeter: "",
    flowArea: "",
    width1: "",
    ratio1: "",
    width2: "",
    ratio2: "",
    width3: "",
    ratio3: "",
    width4: "",
    ratio4: "",
    width5: "",
    ratio5: "",
    width6: "",
    ratio6: "",
    frictioninputStatus: false,
    frictionStatus: false,
    length: "",
  })

  // State to track if calculation has been performed
  const [hasCalculated, setHasCalculated] = useState(false)
  // State to track which input is currently active (friction or velocity)
  const [activeInput, setActiveInput] = useState<'friction' | 'velocity' | null>(null)
  // State to track the last changed input for auto-calculation
  const [lastChangedInput, setLastChangedInput] = useState<'friction' | 'velocity' | null>(null)
  // State to show auto-calculation indicator
  const [isAutoCalculating, setIsAutoCalculating] = useState(false)

  // Helper function to format velocity intelligently
  const formatVelocity = useCallback((velocity: number): string => {
    const velocityStr = velocity.toString()
    const decimalIndex = velocityStr.indexOf('.')

    if (decimalIndex === -1) {
      // No decimal point - whole number
      return velocityStr
    }

    const decimalPart = velocityStr.substring(decimalIndex + 1)
    if (decimalPart.length <= 1) {
      // One or no decimal places - keep as is
      return velocityStr
    }

    // More than one decimal place - apply toFixed(2)
    return velocity.toFixed(2)
  }, [])

  // Debounce refs for auto-calculation
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isCalculatingRef = useRef(false)



  // Set default unit system based on user location
  useEffect(() => {
    const setDefaultUnit = async () => {
      try {
        const defaultUnit = await getDefaultUnitSystem()
        setUnit(defaultUnit === 'IMPERIAL' ? Unit.IMPERIAL : Unit.SI)
      } catch (error) {
        console.warn('Could not detect location, using SI as default:', error)
        // Keep SI as default if location detection fails
      }
    }

    setDefaultUnit()
  }, [])

  // Restore lead verification status from localStorage so popup doesn't reappear after refresh
  useEffect(() => {
    try {
      const stored = typeof window !== "undefined" ? localStorage.getItem("freeCalcLeadVerified") : null
      if (stored === "true") {
        setIsLeadVerified(true)
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  // First-time initialization of defaults
  const [isInitialized, setIsInitialized] = useState(false)
  
  useEffect(() => {
    if (!isInitialized) {
      const defaultValues = unit === Unit.SI ? DEFAULT_VALUES.SI : DEFAULT_VALUES.IMPERIAL
      setSelectedDuct(prev => ({
        ...prev,
        airQuantity: "1000",
        frictionLoss: defaultValues.frictionLoss.toString(),
        height: defaultValues.height,
      }))
      setIsInitialized(true)
    }
  }, [unit, isInitialized])

  const shouldDisableButton = () => {
    if (!selectedDuct) {
      return true
    }

    // If duct is already locked, allow unlocking regardless of field values
    if (selectedDuct.lockStatus) {
      return false
    }

    // For locking, we need basic dimensions but not necessarily flow parameters
    if (!selectedDuct.width || (typeof selectedDuct.width === 'string' && selectedDuct.width === "") ||
      !selectedDuct.height || (typeof selectedDuct.height === 'string' && selectedDuct.height === "")) {
      return true
    }

    // Need at least one flow parameter (friction loss OR velocity) to lock
    if ((!selectedDuct.frictionLoss || selectedDuct.frictionLoss === "") &&
      (!selectedDuct.velocity || selectedDuct.velocity === "")) {
      return true
    }

    return false
  }

  // Check if airQuantity is empty to disable friction/velocity inputs
  const isAirQuantityEmpty = !selectedDuct.airQuantity || selectedDuct.airQuantity.trim() === ""

  // Calculate live aspect ratio from current width and height
  const calculateLiveAspectRatio = useCallback(() => {
    const width = parseFloat(selectedDuct.width || "0")
    const height = selectedDuct.height || 0

    if (width > 0 && height > 0) {
      const ratio = width / height
      if (ratio >= 1) {
        return `${ratio.toFixed(2)} : 1`
      } else {
        return `1 : ${(1 / ratio).toFixed(2)}`
      }
    }
    return "0 : 0"
  }, [selectedDuct.width, selectedDuct.height])

  // Component for slider marks
  const SliderMarks = ({ config, unitLabel }: { config: SliderConfig, unitLabel: string }) => (
    <div className="relative mt-2">
      <div className="flex justify-between text-xs text-muted-foreground">
        {config.marks?.map((mark, index) => (
          <div key={index} className="flex flex-col items-center">
            <div className="w-px h-2 bg-muted-foreground/30"></div>
            <span className="mt-1">{mark}</span>
          </div>
        ))}
      </div>
    </div>
  )

  // Helper function: Calculate velocity from friction (SI)
  const calculateVelocityFromFrictionSI = useCallback((airQty: number, friction: number) => {
    const flow = airQty
    const diameter = calculateDiameterFromFriction(flow, friction)
    const velocity = calculateVelocityFromDiameter(flow, diameter, friction)
    return velocity
  }, [])

  // Helper function: Calculate velocity from friction (Imperial)
  const calculateVelocityFromFrictionImperial = useCallback((airQty: number, friction: number) => {
    const flow = airQty / 2.1188799727597
    let fr = friction
    fr *= 249.08890833333 / 30.48
    const diameter = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
    const velocity = 10.91 * Math.pow(fr, 0.54) * Math.pow(diameter, 0.67)
    return velocity * 196.8 // Convert to FPM
  }, [])

  // Helper function: Calculate friction from velocity (SI)
  const calculateFrictionFromVelocitySI = useCallback((airQty: number, velocity: number) => {
    const flow = airQty
    const diameter = calculateDiameterFromVelocity(flow, velocity)
    const friction = calculateFrictionFromVelocity(velocity, diameter)
    return friction
  }, [])

  // Helper function: Calculate friction from velocity (Imperial)
  const calculateFrictionFromVelocityImperial = useCallback((airQty: number, velocity: number, roughness: number = 0.9) => {
    const frictionLossCalc = calculateFrictionLoss(airQty, velocity, roughness)
    return frictionLossCalc
  }, [])

  // Auto-calculation functions - now using the same formulas as handleMainCalculation
  const autoCalculateFromFriction = useCallback((frictionValue: string, forceCalculate: boolean = false) => {
    if (!frictionValue || frictionValue === "" || !selectedDuct.airQuantity) return

    const airQty = parseFloat(selectedDuct.airQuantity)
    const friction = parseFloat(frictionValue)

    if (isNaN(airQty) || isNaN(friction) || airQty <= 0 || friction <= 0) return

    // Don't calculate if lastChangedInput is 'velocity' (user is actively changing velocity) unless forced
    if (!forceCalculate && lastChangedInput === 'velocity') return

    setIsAutoCalculating(true)

    try {
      if (unit === Unit.SI) {
        // SI calculations - using same formula as handleSICalculations
        const velocity = calculateVelocityFromFrictionSI(airQty, friction)
        setSelectedDuct(prev => ({
          ...prev,
          velocity: formatVelocity(velocity)
        }))
      } else {
        // Imperial calculations - using same formula as handleImperialCalculation
        const velocity = calculateVelocityFromFrictionImperial(airQty, friction)
        setSelectedDuct(prev => ({
          ...prev,
          velocity: formatVelocity(velocity)
        }))
      }
    } catch (error) {
      console.error("Auto-calculation from friction error:", error)
    } finally {
      // Hide indicator after a short delay
      setTimeout(() => setIsAutoCalculating(false), 500)
    }
  }, [selectedDuct.airQuantity, lastChangedInput, unit, calculateVelocityFromFrictionSI, calculateVelocityFromFrictionImperial, formatVelocity])

  const autoCalculateFromVelocity = useCallback((velocityValue: string, forceCalculate: boolean = false) => {
    if (!velocityValue || velocityValue === "" || !selectedDuct.airQuantity) return

    const airQty = parseFloat(selectedDuct.airQuantity)
    const velocity = parseFloat(velocityValue)

    if (isNaN(airQty) || isNaN(velocity) || airQty <= 0 || velocity <= 0) return

    // Don't calculate if lastChangedInput is 'friction' (user is actively changing friction) unless forced
    if (!forceCalculate && lastChangedInput === 'friction') return

    setIsAutoCalculating(true)

    try {
      if (unit === Unit.SI) {
        // SI calculations - using same formula as handleSICalculations
        const friction = calculateFrictionFromVelocitySI(airQty, velocity)
        setSelectedDuct(prev => ({
          ...prev,
          frictionLoss: friction.toFixed(2)
        }))
      } else {
        // Imperial calculations - using same formula as handleImperialCalculation
        const roughness = 0.9
        const friction = calculateFrictionFromVelocityImperial(airQty, velocity, roughness)
        setSelectedDuct(prev => ({
          ...prev,
          frictionLoss: friction.toFixed(2)
        }))
      }
    } catch (error) {
      console.error("Auto-calculation from velocity error:", error)
    } finally {
      // Hide indicator after a short delay
      setTimeout(() => setIsAutoCalculating(false), 500)
    }
  }, [selectedDuct.airQuantity, lastChangedInput, unit, calculateFrictionFromVelocitySI, calculateFrictionFromVelocityImperial])

  // Auto-calculate initial velocity on load when defaults are set
  useEffect(() => {
    if (!hasCalculated && selectedDuct.airQuantity === "1000" && !selectedDuct.velocity) {
      const defaultValue = unit === Unit.SI ? "0.5" : "0.08"
      if (selectedDuct.frictionLoss === defaultValue) {
         setLastChangedInput('friction')
         autoCalculateFromFriction(defaultValue, true)
      }
    }
  }, [selectedDuct.airQuantity, selectedDuct.frictionLoss, selectedDuct.velocity, hasCalculated, unit, autoCalculateFromFriction])



  // Helper functions for slider value management
  const getSliderValue = useCallback((field: keyof UnitSliderConfigs, currentValue?: string | number): number => {
    const config = sliderConfigs[unit][field]
    if (!currentValue || currentValue === "" || isNaN(Number(currentValue))) {
      return config.default
    }
    const numValue = Number(currentValue)
    // Ensure value is within bounds
    return Math.max(config.min, Math.min(config.max, numValue))
  }, [unit, sliderConfigs])


  // Convert values when switching unit systems
  const convertValueForUnit = useCallback((value: string, fromUnit: Unit, toUnit: Unit, type: 'frictionLoss' | 'velocity' | 'height' | 'width'): string => {
    if (!value || value === "" || fromUnit === toUnit) return ""

    const numValue = parseFloat(value)
    if (isNaN(numValue)) return ""

    switch (type) {
      case 'frictionLoss':
        if (fromUnit === Unit.SI && toUnit === Unit.IMPERIAL) {
          // Pa/m to IN/100FT
          return (numValue * 0.0040146307866177 * 30.48).toFixed(3)
        } else if (fromUnit === Unit.IMPERIAL && toUnit === Unit.SI) {
          // IN/100FT to Pa/m
          return (numValue / (0.0040146307866177 * 30.48)).toFixed(2)
        }
        break
      case 'velocity':
        if (fromUnit === Unit.SI && toUnit === Unit.IMPERIAL) {
          // m/s to FPM
          return (numValue * 196.8).toFixed(0)
        } else if (fromUnit === Unit.IMPERIAL && toUnit === Unit.SI) {
          // FPM to m/s
          return (numValue / 196.8).toFixed(1)
        }
        break
      case 'height':
      case 'width':
        if (fromUnit === Unit.SI && toUnit === Unit.IMPERIAL) {
          // mm to inches
          return (numValue / 25.4).toFixed(1)
        } else if (fromUnit === Unit.IMPERIAL && toUnit === Unit.SI) {
          // inches to mm
          return (numValue * 25.4).toFixed(0)
        }
        break
    }
    return ""
  }, [])

  // Validation functions
  const validateInputs = useCallback((): ValidationErrors => {
    const errors: ValidationErrors = {}

    // Air quantity validation
    if (!selectedDuct.airQuantity || selectedDuct.airQuantity.trim() === "") {
      errors.airQuantity = "Air quantity is required"
    } else {
      const airQty = parseFloat(selectedDuct.airQuantity)
      if (isNaN(airQty)) {
        errors.airQuantity = "Air quantity must be a valid number"
      } else if (!validateAirQuantity(airQty, unit)) {
        errors.airQuantity = "Air quantity must be between 1 and 1000000"
      }
    }

    // Friction loss and velocity mutual exclusivity - only check before calculation
    const hasFriction = selectedDuct.frictionLoss && selectedDuct.frictionLoss.trim() !== ""
    const hasVelocity = selectedDuct.velocity && selectedDuct.velocity.trim() !== ""

    if (!selectedDuct.lockStatus && !hasCalculated) {
      if (!hasFriction && !hasVelocity) {
        errors.general = "Please provide either friction loss or velocity"
      }

      // Friction loss validation - only before calculation
      if (hasFriction) {
        const friction = parseFloat(selectedDuct.frictionLoss)
        if (isNaN(friction)) {
          errors.frictionLoss = "Friction loss must be a valid number"
        } else if (friction <= 0) {
          errors.frictionLoss = "Friction loss must be greater than 0"
        } else if (!validateFrictionLoss(friction, unit)) {
          errors.frictionLoss = unit === Unit.SI
            ? "Friction loss must be between 0.1 and 80.0 Pa/m"
            : "Friction loss must be between 0.01 and 10 IN/100FT"
        }
      }

      // Velocity validation - only before calculation
      if (hasVelocity) {
        const velocity = parseFloat(selectedDuct.velocity)
        if (isNaN(velocity)) {
          errors.velocity = "Velocity must be a valid number"
        } else if (velocity <= 0) {
          errors.velocity = "Velocity must be greater than 0"
        } else if (!validateVelocity(velocity, unit)) {
          errors.velocity = unit === Unit.SI
            ? "Velocity should be between 1.5 and 60 m/s for optimal performance"
            : "Velocity should be between 300 and 12000 FPM for optimal performance"
        }
      }
    } else if (hasCalculated) {
      // After calculation, only validate individual field values if they exist
      if (hasFriction) {
        const friction = parseFloat(selectedDuct.frictionLoss)
        if (isNaN(friction) || friction <= 0) {
          errors.frictionLoss = "Friction loss must be a valid positive number"
        }
      }

      if (hasVelocity) {
        const velocity = parseFloat(selectedDuct.velocity)
        if (isNaN(velocity) || velocity <= 0) {
          errors.velocity = "Velocity must be a valid positive number"
        }
      }
    }

    // Height validation
    if (!selectedDuct.height) {
      errors.height = "Height is required"
    } else if (selectedDuct.height <= 0) {
      errors.height = "Height must be greater than 0"
    }

    // Width validation for locked duct
    if (selectedDuct.lockStatus) {
      if (!selectedDuct.width || selectedDuct.width.trim() === "") {
        errors.width = "Width is required when duct size is locked"
      } else {
        const width = parseFloat(selectedDuct.width)
        if (isNaN(width) || width <= 0) {
          errors.width = "Width must be a valid positive number"
        }
      }
    }

    return errors
  }, [selectedDuct, unit, hasCalculated])

  // Auto-calculate when duct is locked and dimensions change (removed airQuantity dependency)
  useEffect(() => {
    if (selectedDuct.lockStatus && selectedDuct.width && selectedDuct.height && selectedDuct.airQuantity) {
      const width = parseFloat(selectedDuct.width)
      const airQty = parseFloat(selectedDuct.airQuantity)

      if (!isNaN(width) && width > 0 && !isNaN(airQty) && airQty > 0) {
        try {
          if (unit === Unit.SI) {
            const diameter = calculateDiameter(width, selectedDuct.height)
            const velocity = calculateVelocity(airQty, diameter)
            const frictionLoss = calculateFrictionLossByAirAndDia(airQty, diameter)
            const flowArea = calculateFlowArea(airQty, velocity)

            setSelectedDuct(prev => ({
              ...prev,
              diaMeter: diameter.toFixed(2),
              velocity: formatVelocity(velocity),
              frictionLoss: Number(frictionLoss.toFixed(2)).toString(),
              flowArea: flowArea
            }))
          } else {
            // Imperial calculations for locked duct
            const flow = airQty / 2.1188799727597
            const w = width * 25.4
            const h = selectedDuct.height * 25.4
            const dia = calculateDiameter(w, h)
            const fr = calculateFrictionLossByAirAndDia(flow, dia)
            const velo = calculateVelocity(flow, dia)
            const area = (Math.PI * Math.pow((dia / 1000), 2) / 4)

            setSelectedDuct(prev => ({
              ...prev,
              diaMeter: Math.round(dia / 25.4).toString(),
              frictionLoss: Number((fr * 0.0040146307866177 * 30.48).toFixed(2)).toString(),
              velocity: Math.round(velo * 196.8).toString(),
              flowArea: (area / (0.0254 * 0.0254)).toFixed(2),
            }))
          }
        } catch (error) {
          console.error("Auto-calculation error:", error)
        }
      }
    }
  }, [selectedDuct.lockStatus, selectedDuct.width, selectedDuct.height, unit]) // Removed selectedDuct.airQuantity from dependencies

  // Auto-calculate width when duct is NOT locked and height changes
  useEffect(() => {
    if (!selectedDuct.lockStatus && selectedDuct.height && selectedDuct.diaMeter && selectedDuct.diaMeter !== "") {
      try {
        const diameter = parseFloat(selectedDuct.diaMeter)
        if (!isNaN(diameter) && diameter > 0) {
          let calculatedWidth: number

          if (unit === Unit.SI) {
            // SI: diameter is in mm, height is in mm
            calculatedWidth = calculateDuctWidth(diameter / 1000, selectedDuct.height, 50)
          } else {
            // Imperial: diameter is in inches, height is in inches
            const diameterMm = diameter * 25.4
            const heightMm = selectedDuct.height * 25.4
            const widthMm = calculateDuctWidth(diameterMm / 1000, heightMm, 50)
            calculatedWidth = Math.round(widthMm / 25.4)
          }

          if (calculatedWidth > 0 && calculatedWidth !== parseFloat(selectedDuct.width || "0")) {
            setSelectedDuct(prev => ({
              ...prev,
              width: calculatedWidth.toString()
            }))
          }
        }
      } catch (error) {
        console.error("Width auto-calculation error:", error)
      }
    } else if (!selectedDuct.lockStatus && !selectedDuct.diaMeter) {
      // Clear width when no diameter is available and duct is not locked
      if (selectedDuct.width) {
        setSelectedDuct(prev => ({
          ...prev,
          width: ""
        }))
      }
    }
  }, [selectedDuct.lockStatus, selectedDuct.height, selectedDuct.diaMeter, unit, selectedDuct.width])

  const handleMainCalculation = useCallback((skipLeadCheck?: boolean | React.MouseEvent) => {


    // Clear previous validation errors
    setValidationErrors({})

    // Validate inputs
    const errors = validateInputs()
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)


      // Show the first error as a toast
      const firstError = Object.values(errors)[0]
      if (firstError) {
        toast.error(firstError)
      }
      return
    }

    // Lead Capture Check
    if (!isLeadVerified && skipLeadCheck !== true) {
      setShowLeadModal(true)
      return
    }

    try {
      setLoading(true)
      if (unit === Unit.SI) {
        handleSICalculations()
      } else {
        handleImperialCalculation()
      }
      setLoading(false)

      setHasCalculated(true)
      // Enable both inputs after calculation
      setActiveInput(null)
      if (!hasCalculated) {
        toast.success("Calculation completed successfully!");
      }
    } catch (e) {
      setLoading(false)

      toast.error("Calculation error occurred")
    }
  }, [selectedDuct, unit, validateInputs])

  // Debounced calculation function
  const debouncedCalculation = useCallback(() => {
    // Clear existing timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }

    // Set new timeout
    debounceTimeoutRef.current = setTimeout(() => {
      if (!isCalculatingRef.current && hasCalculated && selectedDuct.airQuantity && selectedDuct.height) {
        isCalculatingRef.current = true
        handleMainCalculation()
        // Reset the flag after a short delay to allow the calculation to complete
        setTimeout(() => {
          isCalculatingRef.current = false
        }, 1000)
      }
    }, 500) // 500ms debounce delay
  }, [hasCalculated, handleMainCalculation])

  const handleSICalculations = useCallback(() => {
    const { airQuantity, lockStatus, frictionLoss, velocity, height } = selectedDuct
    let selectedDuct2 = { ...selectedDuct }

    const airQty = parseFloat(airQuantity)
    const flow = airQty
    let dia = 0, fr = 0, velo = 0

    if (!lockStatus) {
      // Use lastChangedInput to determine which calculation to prioritize
      if (lastChangedInput === 'friction' && frictionLoss) {
        fr = parseFloat(frictionLoss)
        // Use the same helper function as auto-calculate
        velo = calculateVelocityFromFrictionSI(airQty, fr)
        // Calculate diameter for dimension calculations
        dia = calculateDiameterFromFriction(flow, fr)
      } else if (lastChangedInput === 'velocity' && velocity) {
        velo = parseFloat(velocity)
        fr = calculateFrictionFromVelocitySI(airQty, velo)
        // Calculate diameter for dimension calculations
        dia = calculateDiameterFromVelocity(flow, velo)
      } else if (frictionLoss) {
        // Fallback to friction loss if no lastChangedInput or velocity not available
        fr = parseFloat(frictionLoss)
        velo = calculateVelocityFromFrictionSI(airQty, fr)
        dia = calculateDiameterFromFriction(flow, fr)
      } else if (velocity) {
        // Fallback to velocity if no lastChangedInput or friction loss not available
        velo = parseFloat(velocity)
        fr = calculateFrictionFromVelocitySI(airQty, velo)
        dia = calculateDiameterFromVelocity(flow, velo)
      }

      const r = 50
      const w = calculateDuctWidth(dia, height, r)

      // Use the calculated velocity value
      const veloResult = velo ? formatVelocity(velo).toString() : ""

      selectedDuct2 = {
        ...selectedDuct2,
        width: w.toString(),
        diaMeter: Math.round(dia * 1000).toString(),
        velocity: veloResult,
        frictionLoss: Number(fr.toFixed(2)).toString(),
        flowArea: flow > 0 && velo > 0 ? (flow / 1000 / velo).toFixed(2) : "",
      }

      // Calculate possible sizing options
      const heights = [250, 300, 350, 400, 500, 600]
      heights.forEach((hi, index) => {
        const calculatedWidth = calculateDuctWidth(dia, hi, r)
        const ratio = calculateAspectRatio(calculatedWidth, hi)

        switch (index) {
          case 0:
            selectedDuct2.width1 = calculatedWidth.toString()
            selectedDuct2.ratio1 = ratio
            break
          case 1:
            selectedDuct2.width2 = calculatedWidth.toString()
            selectedDuct2.ratio2 = ratio
            break
          case 2:
            selectedDuct2.width3 = calculatedWidth.toString()
            selectedDuct2.ratio3 = ratio
            break
          case 3:
            selectedDuct2.width4 = calculatedWidth.toString()
            selectedDuct2.ratio4 = ratio
            break
          case 4:
            selectedDuct2.width5 = calculatedWidth.toString()
            selectedDuct2.ratio5 = ratio
            break
          case 5:
            selectedDuct2.width6 = calculatedWidth.toString()
            selectedDuct2.ratio6 = ratio
            break
        }
      })
    }

    setSelectedDuct(selectedDuct2)
  }, [selectedDuct, lastChangedInput])

  const handleImperialCalculation = useCallback(() => {
    const { airQuantity, frictionLoss, velocity, height, lockStatus } = selectedDuct
    let selectedDuct2 = { ...selectedDuct }
    const roughness = 0.9

    const airQty = parseFloat(airQuantity)

    // Use lastChangedInput to determine which calculation to prioritize
    if (lastChangedInput === 'velocity' && velocity) {
      const flow = airQty / 2.1188799
      const FlowArea = calculateImperialFlowAreaFromDuct(selectedDuct)
      const RoundDuctDiameter = CalcualteImperialDuctDiameter(FlowArea)
      const frictionLossCalc: number = calculateFrictionLoss(airQty, parseFloat(velocity), roughness)

      let h = height
      h *= 25.4
      const area = flow / 1000 / (parseFloat(velocity) / 196.8)
      const dia = Math.pow((area * 4) / Math.PI, 0.5)

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: RoundDuctDiameter.toString(),
        frictionLoss: frictionLossCalc.toFixed(2),
        flowArea: FlowArea.toString(),
      }

      // Calculate possible sizing options for Imperial
      const heights = [12, 14, 16, 18, 20, 22]
      heights.forEach((hi, index) => {
        const hiMm = hi * 25.4
        const calculatedWidth = getwidthImperial(dia, hiMm)
        const ratio = calculateAspectRatio(calculatedWidth, hi)

        switch (index) {
          case 0:
            selectedDuct2.width1 = calculatedWidth.toString()
            selectedDuct2.ratio1 = ratio
            break
          case 1:
            selectedDuct2.width2 = calculatedWidth.toString()
            selectedDuct2.ratio2 = ratio
            break
          case 2:
            selectedDuct2.width3 = calculatedWidth.toString()
            selectedDuct2.ratio3 = ratio
            break
          case 3:
            selectedDuct2.width4 = calculatedWidth.toString()
            selectedDuct2.ratio4 = ratio
            break
          case 4:
            selectedDuct2.width5 = calculatedWidth.toString()
            selectedDuct2.ratio5 = ratio
            break
          case 5:
            selectedDuct2.width6 = calculatedWidth.toString()
            selectedDuct2.ratio6 = ratio
            break
        }
      })
    } else if (velocity) {
      // Fallback to velocity if no lastChangedInput or friction loss not available
      const flow = airQty / 2.1188799
      const FlowArea = calculateImperialFlowAreaFromDuct(selectedDuct)
      const RoundDuctDiameter = CalcualteImperialDuctDiameter(FlowArea)
      const frictionLossCalc: number = calculateFrictionLoss(airQty, parseFloat(velocity), roughness)

      let h = height
      h *= 25.4
      const area = flow / 1000 / (parseFloat(velocity) / 196.8)
      const dia = Math.pow((area * 4) / Math.PI, 0.5)

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: RoundDuctDiameter.toString(),
        frictionLoss: frictionLossCalc.toFixed(2),
        flowArea: FlowArea.toString(),
      }

      // Calculate possible sizing options for Imperial
      const heights = [12, 14, 16, 18, 20, 22]
      heights.forEach((hi, index) => {
        const hiMm = hi * 25.4
        const calculatedWidth = getwidthImperial(dia, hiMm)
        const ratio = calculateAspectRatio(calculatedWidth, hi)

        switch (index) {
          case 0:
            selectedDuct2.width1 = calculatedWidth.toString()
            selectedDuct2.ratio1 = ratio
            break
          case 1:
            selectedDuct2.width2 = calculatedWidth.toString()
            selectedDuct2.ratio2 = ratio
            break
          case 2:
            selectedDuct2.width3 = calculatedWidth.toString()
            selectedDuct2.ratio3 = ratio
            break
          case 3:
            selectedDuct2.width4 = calculatedWidth.toString()
            selectedDuct2.ratio4 = ratio
            break
          case 4:
            selectedDuct2.width5 = calculatedWidth.toString()
            selectedDuct2.ratio5 = ratio
            break
          case 5:
            selectedDuct2.width6 = calculatedWidth.toString()
            selectedDuct2.ratio6 = ratio
            break
        }
      })
    } else if (lastChangedInput === 'friction' && frictionLoss) {
      const flow = airQty / 2.1188799727597
      let h = height * 25.4
      let fr = parseFloat(frictionLoss)
      fr *= 249.08890833333 / 30.48
      const dia = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
      const velo = 10.91 * Math.pow(fr, 0.54) * Math.pow(dia, 0.67)
      const area = (Math.PI * Math.pow(dia, 2)) / 4

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: Math.round(dia / 0.0254).toString(),
        velocity: Math.round(velo * 196.8).toString(),
        flowArea: (area / (0.0254 * 0.0254)).toFixed(1),
      }

      // Calculate possible sizing options for Imperial
      const heights = [12, 14, 16, 18, 20, 22]
      heights.forEach((hi, index) => {
        const hiMm = hi * 25.4
        const calculatedWidth = getwidthImperial(dia, hiMm)
        const ratio = calculateAspectRatio(calculatedWidth, hi)

        switch (index) {
          case 0:
            selectedDuct2.width1 = calculatedWidth.toString()
            selectedDuct2.ratio1 = ratio
            break
          case 1:
            selectedDuct2.width2 = calculatedWidth.toString()
            selectedDuct2.ratio2 = ratio
            break
          case 2:
            selectedDuct2.width3 = calculatedWidth.toString()
            selectedDuct2.ratio3 = ratio
            break
          case 3:
            selectedDuct2.width4 = calculatedWidth.toString()
            selectedDuct2.ratio4 = ratio
            break
          case 4:
            selectedDuct2.width5 = calculatedWidth.toString()
            selectedDuct2.ratio5 = ratio
            break
          case 5:
            selectedDuct2.width6 = calculatedWidth.toString()
            selectedDuct2.ratio6 = ratio
            break
        }
      })
    } else if (frictionLoss) {
      // Fallback to friction loss if no lastChangedInput or velocity not available
      const flow = airQty / 2.1188799727597
      let h = height * 25.4
      let fr = parseFloat(frictionLoss)
      fr *= 249.08890833333 / 30.48
      const dia = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
      const velo = 10.91 * Math.pow(fr, 0.54) * Math.pow(dia, 0.67)
      const area = (Math.PI * Math.pow(dia, 2)) / 4

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: Math.round(dia / 0.0254).toString(),
        velocity: Math.round(velo * 196.8).toString(),
        flowArea: (area / (0.0254 * 0.0254)).toFixed(1),
      }

      // Calculate possible sizing options for Imperial
      const heights = [12, 14, 16, 18, 20, 22]
      heights.forEach((hi, index) => {
        const hiMm = hi * 25.4
        const calculatedWidth = getwidthImperial(dia, hiMm)
        const ratio = calculateAspectRatio(calculatedWidth, hi)

        switch (index) {
          case 0:
            selectedDuct2.width1 = calculatedWidth.toString()
            selectedDuct2.ratio1 = ratio
            break
          case 1:
            selectedDuct2.width2 = calculatedWidth.toString()
            selectedDuct2.ratio2 = ratio
            break
          case 2:
            selectedDuct2.width3 = calculatedWidth.toString()
            selectedDuct2.ratio3 = ratio
            break
          case 3:
            selectedDuct2.width4 = calculatedWidth.toString()
            selectedDuct2.ratio4 = ratio
            break
          case 4:
            selectedDuct2.width5 = calculatedWidth.toString()
            selectedDuct2.ratio5 = ratio
            break
          case 5:
            selectedDuct2.width6 = calculatedWidth.toString()
            selectedDuct2.ratio6 = ratio
            break
        }
      })
    }

    setSelectedDuct(selectedDuct2)
  }, [selectedDuct, lastChangedInput])

  const handleUnitSystemChange = useCallback((value: string) => {
    setValidationErrors({})
    setHasCalculated(false)
    setActiveInput(null)
    setLastChangedInput(null) // Reset input focus
    
    const newUnit = value as Unit
    setUnit(newUnit)

    const defaultValues = newUnit === Unit.SI ? DEFAULT_VALUES.SI : DEFAULT_VALUES.IMPERIAL
    
    // Natively compute the correct starting velocity for the new unit system
    const currentAirQty = parseFloat(selectedDuct.airQuantity) || 1000
    const defaultFriction = newUnit === Unit.SI ? 0.5 : 0.08
    
    let initialVelocity = ""
    try {
      if (newUnit === Unit.SI) {
        initialVelocity = formatVelocity(calculateVelocityFromFrictionSI(currentAirQty, defaultFriction))
      } else {
        initialVelocity = formatVelocity(calculateVelocityFromFrictionImperial(currentAirQty, defaultFriction))
      }
    } catch (e) {
      console.warn("Recalculation error on unit switch:", e)
    }

    setSelectedDuct({
      id: "0",
      airQuantity: currentAirQty.toString(),
      frictionLoss: defaultFriction.toString(), 
      velocity: initialVelocity,
      height: defaultValues.height,
      width: defaultValues.width?.toString() || (newUnit === Unit.SI ? "500" : "8"),
      lockStatus: false,
      name: selectedDuct.name,
      velocityStatus: false,
      velocityinputStatus: false,
      diaMeter: "",
      flowArea: "",
      width1: "",
      ratio1: "",
      width2: "",
      ratio2: "",
      width3: "",
      ratio3: "",
      width4: "",
      ratio4: "",
      width5: "",
      ratio5: "",
      width6: "",
      ratio6: "",
      frictioninputStatus: false,
      frictionStatus: false,
      length: selectedDuct.length || "",
    })

  }, [selectedDuct, calculateVelocityFromFrictionSI, calculateVelocityFromFrictionImperial, formatVelocity])

  const handleRefresh = useCallback(() => {

    setValidationErrors({})
    setHasCalculated(false)
    setActiveInput(null)
    const defaultValues = unit === Unit.SI ? DEFAULT_VALUES.SI : DEFAULT_VALUES.IMPERIAL

    setSelectedDuct({
      ...selectedDuct,
      airQuantity: "1000", // Reset to default
      diaMeter: "",
      flowArea: "",
      frictionLoss: unit === Unit.SI ? "0.5" : "0.08", // Reset to default
      velocity: "",
      frictionStatus: false,
      velocityStatus: false,
      frictioninputStatus: false,
      velocityinputStatus: false,
      width1: "",
      width2: "",
      width3: "",
      width4: "",
      width5: "",
      width6: "",
      height: defaultValues.height,
      width: "",
      ratio1: "",
      ratio2: "",
      ratio3: "",
      ratio4: "",
      ratio5: "",
      ratio6: "",
    })
  }, [selectedDuct, unit])

  const handleLockDuctSize = useCallback(() => {
    setSelectedDuct({
      ...selectedDuct,
      ratio1: "",
      ratio2: "",
      ratio3: "",
      ratio4: "",
      ratio5: "",
      ratio6: "",
      width1: "",
      width2: "",
      width3: "",
      width4: "",
      width5: "",
      width6: "",
      frictionStatus: !selectedDuct.lockStatus,
      velocityStatus: !selectedDuct.lockStatus,
      frictioninputStatus: !selectedDuct.lockStatus,
      velocityinputStatus: !selectedDuct.lockStatus,
      lockStatus: !selectedDuct.lockStatus,
    })
  }, [selectedDuct])

  const handleInputChange = useCallback((field: keyof DuctData, value: string | number) => {
    if (typeof value === 'string' && value !== "" && (parseFloat(value) < 0 || parseFloat(value) > 1000000)) {
      return
    }

    setSelectedDuct(prev => ({
      ...prev,
      [field]: value
    }))

    // Clear validation errors when user starts typing
    if (validationErrors[field as keyof ValidationErrors]) {
      setValidationErrors(prev => ({
        ...prev,
        [field]: undefined
      }))
    }
  }, [validationErrors, hasCalculated])


  const handleFrictionLossChange = useCallback((value: string) => {
    setSelectedDuct(prev => ({
      ...prev,
      frictionLoss: value,
      velocity: value ? prev.velocity : prev.velocity, // Keep velocity for auto-calculation
      velocityStatus: !!value,
      velocityinputStatus: !!value,
      frictionStatus: false,
      frictioninputStatus: false,
    }))

    // Set active input to friction and track last changed input
    setActiveInput(value ? 'friction' : null)
    setLastChangedInput(value ? 'friction' : null)

    // Auto-calculate velocity from friction loss (with delay to avoid race conditions)
    if (value && value !== "" && selectedDuct.airQuantity) {
      setTimeout(() => {
        autoCalculateFromFriction(value, true)
      }, 0)
    }

    // Clear validation errors
    setValidationErrors(prev => ({
      ...prev,
      frictionLoss: undefined,
      velocity: undefined,
      general: undefined
    }))
  }, [autoCalculateFromFriction, selectedDuct.airQuantity])

  const handleVelocityChange = useCallback((value: string) => {
    setSelectedDuct(prev => ({
      ...prev,
      velocity: value,
      frictionLoss: value ? prev.frictionLoss : prev.frictionLoss, // Keep friction for auto-calculation
      frictionStatus: !!value,
      frictioninputStatus: !!value,
      velocityStatus: false,
      velocityinputStatus: false,
    }))

    // Set active input to velocity and track last changed input
    setActiveInput(value ? 'velocity' : null)
    setLastChangedInput(value ? 'velocity' : null)

    // Auto-calculate friction loss from velocity (with delay to avoid race conditions)
    if (value && value !== "" && selectedDuct.airQuantity) {
      setTimeout(() => {
        autoCalculateFromVelocity(value, true)
      }, 0)
    }

    // Clear validation errors
    setValidationErrors(prev => ({
      ...prev,
      velocity: undefined,
      frictionLoss: undefined,
      general: undefined
    }))
  }, [autoCalculateFromVelocity, selectedDuct.airQuantity])

  const handleLengthChange = useCallback((value: string) => {
    setSelectedDuct(prev => ({ ...prev, length: value }))
  }, [])

  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'e') {
      event.preventDefault()
    }

    if (
      !(
        (event.key >= '0' && event.key <= '9') ||
        event.key === 'Backspace' ||
        event.key === 'Delete' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'Home' ||
        event.key === 'End' ||
        event.key === '.'
      )
    ) {
      event.preventDefault()
    }
  }, [])

  const handleSliderChange = useCallback((field: keyof UnitSliderConfigs, value: number) => {
    const config = sliderConfigs[unit][field]
    // Round to appropriate precision based on step
    const precision = config.step < 1 ? 2 : 0
    const roundedValue = Number(value.toFixed(precision))

    switch (field) {
      case 'frictionLoss':
        handleFrictionLossChange(roundedValue.toString())
        break
      case 'velocity':
        handleVelocityChange(roundedValue.toString())
        break
      case 'height':
        handleInputChange('height', roundedValue)
        break
      case 'width':
        handleInputChange('width', roundedValue.toString())
        break
    }
  }, [unit, sliderConfigs, handleFrictionLossChange, handleVelocityChange, handleInputChange])




  const [activeIndex, setActiveIndex] = useState<number | null>(0);

  const faqs = [
    {
      // icon: HelpCircle,
      category: "Getting Started",
      question: "What is a Duct Size Calculator?",
      answer: "A Duct Size Calculator is an essential tool used by HVAC contractors and engineers to determine the optimal dimensions for a system's ductwork. Based on key inputs like airflow (CFM) and friction loss, it calculates the required size for both round and rectangular ducts to ensure balanced airflow, peak system performance, and maximum energy efficiency.",
      color: "bg-blue-100 text-blue-600"
    },
    {
      // icon: Shield,
      category: "Security",
      question: "How do you calculate air duct size?",
      answer: "The most common method for calculating air duct size involves balancing two key factors: Airflow (CFM) and Friction Loss. Airflow represents the volume of air needed for the space, while Friction Loss is the acceptable pressure drop that ensures air moves efficiently without being too noisy or slow. An HVAC duct sizing calculator automates this complex calculation; by simply entering these two values, the tool instantly provides the optimal round and equivalent rectangular duct dimensions required for a balanced and efficient system.",
      color: "bg-green-100 text-green-600"
    },
    {
      // icon: CreditCard,
      category: "Pricing",
      question: "What is the best friction loss rate for duct sizing?",
      answer: "For most residential and light commercial HVAC systems in the US, a friction loss rate of 0.1 in. WG per 100 feet is the industry standard for main trunk ducts. For smaller branch runs, a rate closer to 0.08 in. WG is common. Our calculator gives you the flexibility to input the precise rate your project requires.",
      color: "bg-purple-100 text-purple-600"
    },
    {
      // icon: Users,
      category: "Team",
      question: "How does this calculator handle rectangular vs. round ducts?",
      answer: "Our calculator first determines the ideal round duct diameter for optimal airflow efficiency. It then instantly provides a list of equivalent rectangular duct dimensions (with different width-to-height ratios) that deliver the same performance, giving you the flexibility to adapt to real-world structural constraints on the job site.",
      color: "bg-orange-100 text-orange-600"
    },
  ];

  return (
    <div className="container mx-auto p-4 space-y-6">
      {loading && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Loader2 className="h-8 w-8 animate-spin text-white" />
        </div>
      )}

      {/* Header */}
      <div className="text-center p-6 py-20 bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-lg">
        <h1 className="text-3xl font-bold">Free HVAC Duct Size Calculator for Contractors</h1>
        <p className="mt-2 text-blue-100">Go beyond basic sizing. Engineer a perfectly balanced duct system that guarantees optimal airflow, peak efficiency, and client satisfaction on every project.</p>
        {/* Features row */}
        <div className="mt-4 flex flex-col flex-wrap sm:flex-row justify-center sm:space-x-6 space-y-2 sm:space-y-0 text-sm">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-green-400 rounded-full"></div>
            <span>Get Instant & Accurate Sizing</span>
          </div>
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-yellow-400 rounded-full"></div>
            <span>Find Flexible Sizing Options</span>
          </div>
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
            <span>Eliminate Costly Calculation Errors</span>
          </div>
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 bg-red-400 rounded-full"></div>
            <span>Instantly Convert Your Calculation into a Live Project</span>
          </div>
        </div>
      </div>

      <div className="animate-slide-up bg-[#f0f9ff] border border-[#e0e7ff] rounded-lg p-6 shadow-lg">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl text-[#3b82f6]">🎯</span>
            <p className="text-sm md:text-base text-[#4b5563]">
              Turn this calculation into a live, managed project - get free access to handle quotation, inventory, and your entire field operation and scheduling.
              {/* <span className="font-semibold text-[#3b82f6]">Premium Version</span>. */}
            </p>
          </div>
          <Button
            // onClick={handleShowContactForm}
            onClick={() => router.push(`/auth/register`)}
            className="whitespace-nowrap font-semibold shadow-md hover:shadow-lg transition-all bg-[#3b82f6] text-white hover:bg-[#2563eb] h-11 px-8"
          >
            Start building Free
          </Button>
        </div>
      </div>


      {/* Unit System Selection */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Label htmlFor="unit-system" className="text-sm font-medium">
                Unit System
              </Label>
              <select
                value={unit}
                onChange={(e) => handleUnitSystemChange(e.target.value as Unit)}
                className="form-control flex h-10 w-48 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <option value={Unit.SI}>SI (Metric)</option>
                <option value={Unit.IMPERIAL}>Imperial</option>
              </select>
            </div>

          </div>
        </CardContent>
      </Card>

      {/* General validation errors */}
      {validationErrors.general && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{validationErrors.general}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Air Data */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Air Data</span>
              {selectedDuct?.lockStatus && (
                <div className="flex items-center space-x-1 text-sm text-red-600 bg-red-50 px-2 py-1 rounded-md">
                  <Lock className="h-4 w-4" />
                  <span>Locked</span>
                </div>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Input Mode Indicator */}
            {!selectedDuct.lockStatus && (
              <div className="flex items-center justify-center p-2 bg-muted rounded-lg">
                <div className="flex items-center space-x-4 text-sm">
                  <div className={`flex items-center space-x-1 ${activeInput === 'friction' ? 'text-blue-600 font-medium' : 'text-muted-foreground'}`}>
                    <div className={`w-2 h-2 rounded-full ${activeInput === 'friction' ? 'bg-blue-600' : 'bg-gray-300'}`}></div>
                    <span>Friction Mode</span>
                  </div>
                  <span className="text-muted-foreground">OR</span>
                  <div className={`flex items-center space-x-1 ${activeInput === 'velocity' ? 'text-green-600 font-medium' : 'text-muted-foreground'}`}>
                    <div className={`w-2 h-2 rounded-full ${activeInput === 'velocity' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
                    <span>Velocity Mode</span>
                  </div>
                </div>
              </div>
            )}




            <div>
              <Label htmlFor="air-quantity">
                Air Quantity <span className="text-red-500">*</span>
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "L/S" : "CFM"})
                </span>
              </Label>
              <Input
                id="air-quantity"
                type="number"
                value={selectedDuct.airQuantity}
                onChange={(e) => handleInputChange('airQuantity', e.target.value)}
                onKeyDown={handleKeyDown}
                className={validationErrors.airQuantity ? "border-red-500" : ""}
                placeholder="Enter air quantity"
              />
              {validationErrors.airQuantity && (
                <p className="text-sm text-red-500 mt-1 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {validationErrors.airQuantity}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="friction-loss">
                Friction Loss
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "Pa/M" : "IN/100FT"})
                </span>
              </Label>
              <Input
                id="friction-loss"
                type="number"
                value={selectedDuct.frictionLoss}
                onChange={(e) => handleFrictionLossChange(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isAirQuantityEmpty}
                className={validationErrors.frictionLoss ? "border-red-500" : ""}
                placeholder={isAirQuantityEmpty ? "Enter air quantity first" : "Enter friction loss"}
              />
              {validationErrors.frictionLoss && (
                <p className="text-sm text-red-500 mt-1 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {validationErrors.frictionLoss}
                </p>
              )}
              <div className="mt-2">
                <div className="relative">
                  <div className="w-full">
                    <Slider
                      value={[getSliderValue('frictionLoss', selectedDuct.frictionLoss)]}
                      onValueChange={(value) => handleSliderChange('frictionLoss', value[0])}
                      // min={sliderConfigs[unit].frictionLoss.min}
                      max={sliderConfigs[unit].frictionLoss.max}
                      step={sliderConfigs[unit].frictionLoss.step}
                      disabled={isAirQuantityEmpty}
                    />
                  </div>
                  {selectedDuct.frictionLoss && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs">
                        {selectedDuct.frictionLoss} {unit === Unit.SI ? "Pa/m" : "IN/100FT"}
                      </div>
                    </div>
                  )}
                </div>
                <SliderMarks config={sliderConfigs[unit].frictionLoss} unitLabel={unit === Unit.SI ? "Pa/m" : "IN/100FT"} />
              </div>
            </div>

            <div>
              <Label htmlFor="velocity">
                Velocity
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "m/s" : "FPM"})
                </span>
              </Label>
              <Input
                id="velocity"
                type="number"
                value={selectedDuct.velocity}
                onChange={(e) => handleVelocityChange(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isAirQuantityEmpty}
                className={validationErrors.velocity ? "border-red-500" : ""}
                placeholder={isAirQuantityEmpty ? "Enter air quantity first" : "Enter velocity"}
              />
              {validationErrors.velocity && (
                <p className="text-sm text-red-500 mt-1 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {validationErrors.velocity}
                </p>
              )}
              <div className="mt-2">
                <div className="relative">
                  <div className="w-full">
                    <Slider
                      value={[getSliderValue('velocity', selectedDuct.velocity)]}
                      onValueChange={(value) => handleSliderChange('velocity', value[0])}
                      min={sliderConfigs[unit].velocity.min}
                      max={sliderConfigs[unit].velocity.max}
                      // step={sliderConfigs[unit].velocity.step}
                      disabled={isAirQuantityEmpty}
                    />
                  </div>
                  {selectedDuct.velocity && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs">
                        {selectedDuct.velocity} {unit === Unit.SI ? "m/s" : "FPM"}
                      </div>
                    </div>
                  )}
                </div>
                <SliderMarks config={sliderConfigs[unit].velocity} unitLabel={unit === Unit.SI ? "m/s" : "FPM"} />
              </div>
            </div>

            <div>
              <Label htmlFor="length">
                Length
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "m" : "ft"})
                </span>
              </Label>
              <Input
                id="length"
                type="number"
                step="any"
                min={0}
                value={selectedDuct.length || ""}
                onChange={(e) => handleLengthChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Enter length"
              />
              <div className="mt-2">
                <div className="relative">
                  <Slider
                    value={[selectedDuct.length ? Math.min(Number(selectedDuct.length), unit === Unit.SI ? 500 : 1640) : 0]}
                    onValueChange={(value) => handleLengthChange(value[0].toString())}
                    min={0}
                    max={unit === Unit.SI ? 500 : 1640}
                    step={unit === Unit.SI ? 0.1 : 1}
                  />
                  {selectedDuct.length && Number(selectedDuct.length) > 0 && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs">
                        {selectedDuct.length} {unit === Unit.SI ? "m" : "ft"}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Label>Duct Material</Label>
              <select
                defaultValue="galvanized-steel"
                disabled
                className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="galvanized-steel">Galvanized Steel</option>
              </select>
            </div>

            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleMainCalculation}
                disabled={
                  loading ||
                  isAirQuantityEmpty ||
                  !(selectedDuct?.velocity || selectedDuct?.frictionLoss) ||
                  !selectedDuct?.height ||
                  selectedDuct?.lockStatus
                }
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                title={isAirQuantityEmpty ? "Enter air quantity first" : (selectedDuct?.lockStatus ? "Cannot calculate - duct is locked" : "Calculate duct sizing")}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : selectedDuct?.lockStatus ? (
                  <Lock className="h-4 w-4 mr-2" />
                ) : null}
                {selectedDuct?.lockStatus ? "Locked" : "Calculate"}
              </Button>
              <Button
                onClick={handleRefresh}
                className="flex-1 border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Duct Size */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Duct Size</span>
              {selectedDuct?.lockStatus && (
                <div className="flex items-center space-x-1 text-sm text-red-600 bg-red-50 px-2 py-1 rounded-md">
                  <Lock className="h-4 w-4" />
                  <span>Size Locked</span>
                </div>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="round-diameter">
                Round Duct Diameter
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "MM" : "IN"})
                </span>
              </Label>
              <Input
                id="round-diameter"
                value={selectedDuct.diaMeter || "0"}
                disabled
                readOnly
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Rectangular Duct Dimensions
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "MM" : "IN"})
                </span>
              </Label>

              <div>
                <Label htmlFor="width">Width</Label>
                <div className="relative">
                  <Input
                    id="width"
                    type="number"
                    value={selectedDuct.width}
                    onChange={(e) => handleInputChange('width', e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={!selectedDuct.lockStatus}
                    className={`${validationErrors.width ? "border-red-500" : ""} ${!selectedDuct.lockStatus && selectedDuct.width ? "bg-blue-50 border-blue-200" : ""}`}
                    placeholder={selectedDuct.lockStatus ? "Enter width" : "Auto-calculated from height"}
                  />
                  {!selectedDuct.lockStatus && selectedDuct.width && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                      <span className="text-xs text-blue-600 bg-blue-100 px-1 rounded">Auto</span>
                    </div>
                  )}
                </div>
                {validationErrors.width && (
                  <p className="text-sm text-red-500 mt-1 flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    {validationErrors.width}
                  </p>
                )}
                <div className="mt-2">
                  <div className="relative">
                    <div className={`w-full ${!selectedDuct.lockStatus ? "opacity-50" : ""}`}>
                      <Slider
                        value={[getSliderValue('width', selectedDuct.width)]}
                        onValueChange={(value) => handleSliderChange('width', value[0])}
                        min={sliderConfigs[unit].width.min}
                        max={sliderConfigs[unit].width.max}
                        // step={sliderConfigs[unit].width.step}
                        disabled={!selectedDuct.lockStatus}
                      />
                    </div>
                    {selectedDuct.width && (
                      <div className="absolute -top-8 left-0 right-0 flex justify-center">
                        <div className={`px-2 py-1 rounded text-xs ${selectedDuct.lockStatus
                          ? "bg-blue-600 text-white"
                          : "bg-blue-100 text-blue-600"
                          }`}>
                          {selectedDuct.width} {unit === Unit.SI ? "mm" : "in"}
                          {!selectedDuct.lockStatus && " (Auto)"}
                        </div>
                      </div>
                    )}
                  </div>
                  <SliderMarks config={sliderConfigs[unit].width} unitLabel={unit === Unit.SI ? "mm" : "in"} />
                  {!selectedDuct.lockStatus && (
                    <div className="text-xs text-muted-foreground text-center mt-1">
                      Slider disabled - width auto-calculated
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="height">
                  Height <span className="text-red-500">*</span>
                  {!selectedDuct.lockStatus && selectedDuct.diaMeter && (
                    <span className="text-xs text-blue-600 ml-2">(affects width)</span>
                  )}
                </Label>
                <Input
                  id="height"
                  type="number"
                  value={selectedDuct.height}
                  onChange={(e) => handleInputChange('height', parseFloat(e.target.value))}
                  onKeyDown={handleKeyDown}
                  className={validationErrors.height ? "border-red-500" : ""}
                  placeholder="Enter height"
                />
                {validationErrors.height && (
                  <p className="text-sm text-red-500 mt-1 flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    {validationErrors.height}
                  </p>
                )}
                <div className="mt-2">
                  <div className="relative">
                    <div className="w-full">
                      <Slider
                        value={[getSliderValue('height', selectedDuct.height)]}
                        onValueChange={(value) => handleSliderChange('height', value[0])}
                        min={sliderConfigs[unit].height.min}
                        max={sliderConfigs[unit].height.max}
                      // step={sliderConfigs[unit].height.step}
                      />
                    </div>
                    {selectedDuct.height && (
                      <div className="absolute -top-8 left-0 right-0 flex justify-center">
                        <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs">
                          {selectedDuct.height} {unit === Unit.SI ? "mm" : "in"}
                        </div>
                      </div>
                    )}
                  </div>
                  <SliderMarks config={sliderConfigs[unit].height} unitLabel={unit === Unit.SI ? "mm" : "in"} />
                </div>
              </div>
            </div>

            <Button
              onClick={handleLockDuctSize}
              disabled={shouldDisableButton()}
              className="w-full border border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              {selectedDuct.lockStatus ? (
                <>
                  <Lock className="h-4 w-4 mr-2" />
                  Unlock Duct Size
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4 mr-2" />
                  Lock Duct Size
                </>
              )}
            </Button>

            {selectedDuct.lockStatus ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Duct size is locked. Friction loss and velocity will be automatically calculated based on width, height, and air quantity changes.
                </AlertDescription>
              </Alert>
            ) : (
              selectedDuct.diaMeter && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Width is automatically calculated based on the calculated diameter and height. Lock the duct size to manually adjust width.
                  </AlertDescription>
                </Alert>
              )
            )}

            <div>
              <Label htmlFor="flow-area">
                Flow Area
                <span className="text-sm text-muted-foreground ml-2">
                  ({unit === Unit.SI ? "m²" : "IN²"})
                </span>
              </Label>
              <Input
                id="flow-area"
                value={selectedDuct.flowArea || ""}
                disabled
                readOnly
              />
            </div>
          </CardContent>
        </Card>

        {/* Possible Sizing */}
        <Card>
          <CardHeader>
            <CardTitle>Possible Sizing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2 text-sm font-medium text-center border-b pb-2">
                <div>
                  Width<br />
                  <span className="text-xs text-muted-foreground">
                    ({unit === Unit.SI ? "MM" : "IN"})
                  </span>
                </div>
                <div>×</div>
                <div>
                  Height<br />
                  <span className="text-xs text-muted-foreground">
                    ({unit === Unit.SI ? "MM" : "IN"})
                  </span>
                </div>
                <div>Ratio</div>
              </div>

              {unit === Unit.SI ? (
                <>
                  {[250, 300, 350, 400, 500, 600].map((height, index) => {
                    const ratio = selectedDuct[`ratio${index + 1}` as keyof DuctData] as any
                    // Robust parse: handle formats like "1:4", "1 : 4.5", or "4:1"
                    const isHighRatio = (() => {
                      if (!ratio || typeof ratio !== 'string') return false
                      const parts = ratio.replace(/\s/g, '').split(':')
                      if (parts.length !== 2) return false
                      const a = parseFloat(parts[0])
                      const b = parseFloat(parts[1])
                      if (!isFinite(a) || !isFinite(b) || a <= 0 || b <= 0) return false
                      const big = Math.max(a, b)
                      const small = Math.min(a, b)
                      return big / small > 4
                    })()
                    return (
                      <div key={height} className="grid grid-cols-4 gap-2 text-sm text-center py-1">
                        <div>{selectedDuct[`width${index + 1}` as keyof DuctData] || ""}</div>
                        <div>×</div>
                        <div>{height}</div>
                        <div className={isHighRatio ? "text-red-600 font-medium" : ""}>
                          {selectedDuct[`ratio${index + 1}` as keyof DuctData] || ""}
                        </div>
                      </div>
                    )
                  })}
                </>
              ) : (
                <>
                  {[12, 14, 16, 18, 20, 22].map((height, index) => {
                    const ratio = selectedDuct[`ratio${index + 1}` as keyof DuctData] as any
                    // Robust parse: handle formats like "1:4", "1 : 4.5", or "4:1"
                    const isHighRatio = (() => {
                      if (!ratio || typeof ratio !== 'string') return false
                      const parts = ratio.replace(/\s/g, '').split(':')
                      if (parts.length !== 2) return false
                      const a = parseFloat(parts[0])
                      const b = parseFloat(parts[1])
                      if (!isFinite(a) || !isFinite(b) || a <= 0 || b <= 0) return false
                      const big = Math.max(a, b)
                      const small = Math.min(a, b)
                      return big / small > 4
                    })()
                    return (
                      <div key={height} className="grid grid-cols-4 gap-2 text-sm text-center py-1">
                        <div>{selectedDuct[`width${index + 1}` as keyof DuctData] || ""}</div>
                        <div>×</div>
                        <div>{height}</div>
                        <div className={isHighRatio ? "text-red-600 font-medium" : ""}>
                          {selectedDuct[`ratio${index + 1}` as keyof DuctData] || ""}
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </div>

            {/* Live Width × Height Ratio Display - Only show after calculation */}
            {selectedDuct.diaMeter && selectedDuct.width && (() => {
              const liveRatio = calculateLiveAspectRatio()
              // Robustly parse liveRatio string to check if > 1:4
              const isLiveHighRatio = (() => {
                if (!liveRatio || typeof liveRatio !== 'string') {
                  // Fallback to width/height calculation if ratio is not a string
                  const width = parseFloat(selectedDuct.width || "0")
                  const height = parseFloat(String(selectedDuct.height || "0"))
                  if (width > 0 && height > 0) {
                    const big = Math.max(width, height)
                    const small = Math.min(width, height)
                    return big / small > 4
                  }
                  return false
                }
                const parts = liveRatio.replace(/\s/g, '').split(':')
                if (parts.length !== 2) {
                  // Fallback if parsing fails
                  const width = parseFloat(selectedDuct.width || "0")
                  const height = parseFloat(String(selectedDuct.height || "0"))
                  if (width > 0 && height > 0) {
                    const big = Math.max(width, height)
                    const small = Math.min(width, height)
                    return big / small > 4
                  }
                  return false
                }
                const a = parseFloat(parts[0])
                const b = parseFloat(parts[1])
                if (!isFinite(a) || !isFinite(b) || a <= 0 || b <= 0) return false
                const big = Math.max(a, b)
                const small = Math.min(a, b)
                return big / small > 4
              })()
              return (
                <div className="mt-4 pt-3 border-t">
                  <div className="bg-blue-50/30 rounded px-2 py-1">
                    <div className="grid grid-cols-4 gap-2 text-sm text-center py-1">
                      <div className="font-medium text-blue-700">
                        {selectedDuct.width || "0"}
                      </div>
                      <div className="text-gray-500">×</div>
                      <div className="font-medium text-blue-700">
                        {selectedDuct.height || "0"}
                      </div>
                      <div className={`font-medium ${isLiveHighRatio ? "text-red-600" : "text-blue-700"}`}>
                        {liveRatio}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}
          </CardContent>
        </Card>
      </div>

      {/* Validation Warnings */}
      {unit === Unit.SI && selectedDuct.velocity && (
        (parseFloat(selectedDuct.velocity) < 3 || parseFloat(selectedDuct.velocity) > 9.5)
      ) && (
          <Alert>
            <AlertDescription>
              Warning: Velocity should be between 3-9.5 m/s for optimal performance.
            </AlertDescription>
          </Alert>
        )}

      {unit === Unit.IMPERIAL && selectedDuct.velocity && (
        (parseFloat(selectedDuct.velocity) < 590 || parseFloat(selectedDuct.velocity) > 1771)
      ) && (
          <Alert>
            <AlertDescription>
              Warning: Velocity should be between 590-1968 FPM for optimal performance.
            </AlertDescription>
          </Alert>
        )}

      <section className="py-16 bg-white">
        <div className=" mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              How to Calculate Duct Size with Our Tool
            </h2>
            <p className="text-lg text-gray-600">
              Get the dimensions you need in three simple steps:
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center text-xl font-bold mb-4">
                1
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Enter Airflow (CFM)
              </h3>
              <p className="text-gray-600">
                Input total cubic feet per minute required for the space or duct run.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center text-xl font-bold mb-4">
                2
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Set Friction Loss Rate
              </h3>
              <p className="text-gray-600">
                Enter your target friction loss rate (e.g., 0.1 in WG/100 ft).
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center text-xl font-bold mb-4">
                3
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Get Instant Dimensions
              </h3>
              <p className="text-gray-600">
                The calculator provides ideal round and equivalent rectangular duct sizes.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-0 sm:py-16 ">
        <div className=" px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl items-center overflow-hidden">
            <div className="grid md:grid-cols-2 gap-0">
              {/* Left Column - Text Content */}
              <div className="p-4 sm:p-12">
                <h2 className="text-3xl font-bold text-gray-900 mb-6">
                  Your Calculation is Done. Now, Let's Build the Project.
                </h2>
                <p className="text-lg text-gray-600 mb-8">
                  Once your calculation is complete, connect it to Duct Architect's platform for quotes, inventory, and field management.
                </p>

                {/* Checklist */}
                <ul className="space-y-4 mb-8">
                  <li className="flex items-start">
                    <svg className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-gray-700">Instant quotes based on your calculations</span>
                  </li>
                  <li className="flex items-start">
                    <svg className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-gray-700">Real-time inventory tracking</span>
                  </li>
                  <li className="flex items-start">
                    <svg className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-gray-700">Streamlined field management tools</span>
                  </li>
                  <li className="flex items-start">
                    <svg className="w-6 h-6 text-blue-600 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-gray-700">Integrated project documentation</span>
                  </li>
                </ul>
              </div>

              {/* Right Column - Image Placeholder */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100 p-12 flex items-center justify-center">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden">
                  <Image
                    src="/dashboard.webp"
                    alt="HVAC system technology"
                    className="w-full h-full object-cover"
                    priority={false}
                    width={400}
                    height={225}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>


      <section className="py-0 sm:py-16">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">
            Why Accurate Duct Sizing Matters for Contractors
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Card 1 */}
            <div className="bg-white rounded-2xl p-8 shadow-sm border">
              <div className="w-16 h-16 bg-indigo-100 rounded-xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                Preventing Callbacks
              </h3>
              <p className="text-gray-600">
                Correct sizing eliminates noisy airflow and hot/cold spots, ensuring your clients are satisfied from day one and reducing costly return visits.
              </p>
            </div>

            {/* Card 2 */}
            <div className="bg-white rounded-2xl p-8 shadow-sm border">
              <div className="w-16 h-16 bg-blue-100 rounded-xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                Protecting Equipment
              </h3>
              <p className="text-gray-600">
                Reduces strain on fan motors and components for a longer system lifespan, minimizing maintenance costs and equipment failures.
              </p>
            </div>

            {/* Card 3 */}
            <div className="bg-white rounded-2xl p-8 shadow-sm border">
              <div className="w-16 h-16 bg-green-100 rounded-xl flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                Boosting Your Reputation
              </h3>
              <p className="text-gray-600">
                Deliver energy-efficient systems that perform as promised, building trust and generating referrals for future projects.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20 md:py-24 overflow-x-hidden">
        <div className=" px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-4 sm:mb-6 px-4 sm:px-0">
              Frequently Asked Questions
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto px-4 sm:px-0">
              Quick answers to questions you may have about Free Calculator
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
                        <h3 className="text-lg sm:text-xl text-gray-900">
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
      <ContactForm
        isOpen={showContactForm}
        onClose={handleCloseContactForm}
      />
      {/* Lead Capture Modal */}
      <FreeCalculatorLeadModal
        isOpen={showLeadModal}
        onClose={() => setShowLeadModal(false)}
        onVerified={() => {
          setIsLeadVerified(true)
          setShowLeadModal(false)
          // Run the calculation now that verification succeeded, skip the check
          handleMainCalculation(true)
        }}
      />
    </div>
  )
}
