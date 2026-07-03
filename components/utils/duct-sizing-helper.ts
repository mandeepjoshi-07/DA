// Comprehensive Duct Sizing Helper Functions
// Based on the duct-sizing.md context and free calculator implementation

import { formatDuctValue, formatDuctValueNumber } from '@/lib/utils/duct-formatting'

export interface DuctData {
  id: string
  name: string
  frictionLoss: string
  velocity: string
  width: string
  height: number
  lockStatus: boolean
  airQuantity: string
  velocityStatus: boolean
  velocityinputStatus: boolean
  diaMeter: string
  flowArea: string
  width1: string
  ratio1: string
  width2: string
  ratio2: string
  width3: string
  ratio3: string
  width4: string
  ratio4: string
  width5: string
  ratio5: string
  width6: string
  ratio6: string
  frictioninputStatus: boolean
  frictionStatus: boolean
  length: string
  // Imperial specific fields
  h1?: number
  h2?: number
  h3?: number
  h4?: number
  h5?: number
  h6?: number
}

export enum Unit {
  SI = "SI",
  IMPERIAL = "Imperial",
}

// Core calculation functions
export const getwidth = (d: number, h: number): number => {
  if (!d && !h) {
    return 0
  }
  if (h == 0) {
    return 0
  }
  let w = 10
  while (
    -(1.3 * Math.pow(w * h, 0.625)) / Math.pow(w + h, 0.25) + d * 1000 >
    0.00000001
  ) {
    w += 1
  }
  return w
}

export const getwidthImperial = (d: number, h: number): number => {
  if (!d && !h) {
    return 0
  }
  if (h == 0) {
    return 0
  }
  let w = 10
  while (
    -(1.3 * Math.pow(w * h, 0.625)) / Math.pow(w + h, 0.25) + d * 1000 >
    0.00000001
  ) {
    w++
  }
  w = Math.round(w / 50.8) * 2
  return w
}

export const calculateDiameterFromFriction = (flow: number, fr: number): number => {
  if (
    flow == null ||
    isNaN(flow) ||
    flow === 0 ||
    fr == null ||
    isNaN(fr) ||
    fr === 0
  ) {
    throw new Error(
      "Invalid input. Flow and friction must be non-null numbers and not equal to 0."
    )
  }

  const dia =
    0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)

  return dia
}

export const calculateFrictionFromVelocity = (velo: number, dia: number): number => {
  if (
    velo == null ||
    isNaN(velo) ||
    velo === 0 ||
    dia == null ||
    isNaN(dia) ||
    dia === 0
  ) {
    throw new Error(
      "Invalid input. Velocity and diameter must be non-null numbers and not equal to 0."
    )
  }

  const fr =
    ((0.0129 / 0.9) * 0.9 * Math.pow(velo, 1.82)) / Math.pow(dia, 1.22)
  return fr
}

export const calculateVelocityFromDiameter = (flow: number, dia: number, fr: number): number => {
  if (
    dia == null ||
    isNaN(dia) ||
    dia === 0 ||
    fr == null ||
    isNaN(fr) ||
    fr === 0
  ) {
    throw new Error(
      "Invalid input. Flow, diameter, and friction must be non-null numbers and not equal to 0."
    )
  }
  const velo = Math.pow((fr * Math.pow(dia, 1.22)) / (0.0129 * 0.9), 1 / 1.82)
  return velo
}

export const calculateDuctWidth = (dia: number, h: number, r: number): number => {
  if (
    dia == null ||
    isNaN(dia) ||
    dia === 0 ||
    h == null ||
    isNaN(h) ||
    r == null ||
    isNaN(r) ||
    r === 0
  ) {
    return 0
  }

  const width = Math.round(getwidth(dia, h) / r) * r
  return width
}

export const calculateDiameterFromVelocity = (flow: number, velo: number): number => {
  if (
    flow == null ||
    isNaN(flow) ||
    flow === 0 ||
    velo == null ||
    isNaN(velo) ||
    velo === 0
  ) {
    throw new Error(
      "Invalid input. Flow and velocity must be non-null numbers and not equal to 0."
    )
  }

  const area = flow / 1000 / velo
  const dia = Math.sqrt((area * 4) / Math.PI)
  return dia
}

export const calculateVelo = (fr: number, dia: number): number => {
  if (
    fr == null ||
    isNaN(fr) ||
    fr === 0 ||
    dia == null ||
    isNaN(dia) ||
    dia === 0
  ) {
    throw new Error(
      "Invalid input. Friction and diameter must be non-null numbers and not equal to 0."
    )
  }

  return 10.91 * Math.pow(fr, 0.54) * Math.pow(dia, 0.67)
}

export const calculateDia = (fr: number, flow: number): number => {
  if (
    fr == null ||
    isNaN(fr) ||
    fr === 0 ||
    flow == null ||
    isNaN(flow) ||
    flow === 0
  ) {
    throw new Error(
      "Invalid input. Friction and flow must be non-null numbers and not equal to 0."
    )
  }

  return 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
}

export const calculateAspectRatio = (width: number, height: number): string => {
  if (width === 0 || height === 0) {
    return "0 : 0"
  }
  // Determine which side is smaller and construct the ratio accordingly
  if (width < height) {
    const ratio = height / width
    return `1 : ${Number.isInteger(ratio) ? ratio : formatDuctValue(ratio)}`
  } else {
    const ratio = width / height
    return `${Number.isInteger(ratio) ? ratio : formatDuctValue(ratio)} : 1`
  }
}

export const CalcualteImperialDuctDiameter = (FlowArea: number): number => {
  return Math.round(Math.pow((FlowArea * 4) / Math.PI, 0.5))
}

export const calculateFrictionLoss = (flow: number, txtVelocity: number, txtRoughness: number): number => {
  if (!flow || !txtVelocity || !txtRoughness || flow == 0 || txtVelocity == 0 || txtRoughness == 0) {
    return 0
  }
  var adjustedVelocity = txtVelocity / 196.8
  var area = flow / 2.1188799727597 / 1000 / adjustedVelocity
  var dia = Math.sqrt((area * 4) / Math.PI)
  var fr =
    ((0.0129 / 0.9) * txtRoughness * Math.pow(adjustedVelocity, 1.82)) /
    Math.pow(dia, 1.22)
  return fr * 0.0040146307866177 * 30.48
}

export const calculateDiameter = (width: number, height: number): number => {
  return (
    (1.3 * Math.pow(width * height, 0.625)) / Math.pow(width + height, 0.25)
  )
}

export const calculateVelocity = (airQuantity: number, diameter: number): number => {
  let fr = 0.9 * Math.pow(0.0344198, 4.86) * Math.pow(airQuantity, 1.82) / Math.pow(diameter / 1000, 4.86)
  return (
    10.91 * Math.pow(fr, 0.54) * Math.pow(diameter / 1000, 0.67)
  )
}

export const calculateFrictionLossByAirAndDia = (airQuantity: number, diameter: number): number => {
  return (
    (0.9 * Math.pow(0.0344198, 4.86) * Math.pow(airQuantity, 1.82)) /
    Math.pow(diameter / 1000, 4.86)
  )
}

export const calculateFlowArea = (airQuantity: number, velocity: number): string => {
  return formatDuctValue(airQuantity / 1000 / velocity)
}

// Imperial specific calculations
export const calcuateImperialFlowArea = (airQuantity: number, velocity: number): number => {
  if (!airQuantity || airQuantity == 0 || velocity == 0 || !velocity) {
    return 0
  }
  return Math.round(
    airQuantity /
    2.1188799 /
    1000 /
    (velocity / 196.8) /
    (0.0254 * 0.0254)
  )
}

// Alternative function for when air quantity and velocity are from selected duct
export const calculateImperialFlowAreaFromDuct = (selectedDuct: any): number => {
  const { airQuantity, velocity } = selectedDuct || {}
  if (!airQuantity || airQuantity == 0 || velocity == 0 || !velocity) {
    return 0
  }
  return formatDuctValueNumber(
    airQuantity /
    2.1188799727597 /
    1000 /
    (velocity / 196.8) /
    (0.0254 * 0.0254)
  )
}

export const getWidthWithHeightInImperial = (h: number, air: number, velo: number, width: number): number => {
  if(air == null || velo == null || width == null || h == null){ // Changed from "" to null for number types
    return 0
  }
  let flow = air / 2.1188799
  let area = flow / 1000 / (velo / 196.8)
  let dia = Math.pow((area * 4) / Math.PI, 0.5)
  h = h * 25.4
  width = getwidthImperial(dia, h)
  return width
}

// Utility functions
export const inchesToMillimeters = (inches: number): number => {
  return inches * 25.4
}

export const millimetersToInches = (mm: number): number => {
  return mm / 25.4
}

export const lpsToCfm = (lps: number): number => {
  return lps * 2.1188799727597
}

export const cfmToLps = (cfm: number): number => {
  return cfm / 2.1188799727597
}

export const paToInWg = (pa: number): number => {
  return pa * 0.0040146307866177
}

export const inWgToPa = (inWg: number): number => {
  return inWg / 0.0040146307866177
}

export const msToFpm = (ms: number): number => {
  return ms * 196.8
}

export const fpmToMs = (fpm: number): number => {
  return fpm / 196.8
}

// Validation functions
export const validateAirQuantity = (value: number, unit: Unit): boolean => {
  if (unit === Unit.SI) {
    return value >= 1 && value <= 1000000
  } else {
    return value >= 1 && value <= 1000000
  }
}

export const validateFrictionLoss = (value: number, unit: Unit): boolean => {
  if (unit === Unit.SI) {
    return value >= 0.1 && value <= 80.0
  } else {
    return value >= 0.01 && value <= 10.00
  }
}

export const validateVelocity = (value: number, unit: Unit): boolean => {
  if (unit === Unit.SI) {
    return value >= 1.5 && value <= 60.0
  } else {
    return value >= 300 && value <= 12000
  }
}

export const validateHeight = (value: number, unit: Unit): boolean => {
  if (unit === Unit.SI) {
    return value >= 100 && value <= 1000
  } else {
    return value >= 4 && value <= 40
  }
}

// Default values and constants
export const DEFAULT_VALUES = {
  SI: {
    height: 200,
    frictionLoss: 0.5,
    velocity: 5,
    roughness: 0.9,
    length: ""
  },
  IMPERIAL: {
    height: 10,
    frictionLoss: 0.08,
    velocity: 985,
    roughness: 0.9,
    length: ""
  }
}

// Slider marks for UI components
export const SLIDER_MARKS = {
  SI: {
    frictionLoss: [0.05, 0.25, 0.5, 0.75, 1.0],
    velocity: [3, 5, 7, 9, 10],
    height: [100, 300, 500, 700, 1000]
  },
  IMPERIAL: {
    frictionLoss: [0.006, 0.03, 0.06, 0.09, 0.122],
    velocity: [590, 985, 1379, 1771, 1968],
    height: [4, 12, 20, 28, 40]
  }
}
