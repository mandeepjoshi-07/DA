import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision'

const getwidth = (d: number, h: number): number => {
  if (!d && !h) {
    return 0
  }
  if (h == 0) {
    return 0
  }
  let w = 10
  while (-(1.3 * Math.pow(w * h, 0.625)) / Math.pow(w + h, 0.25) + d * 1000 > 0.00000001) {
    w += 1
  }
  return w
}

const calculateDiameterFromFriction = (flow: number, fr: number): number => {
  if (flow == null || isNaN(flow) || flow === 0 || fr == null || isNaN(fr) || fr === 0) {
    throw new Error("Invalid input. Flow and friction must be non-null numbers and not equal to 0.")
  }

  const dia = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)

  return dia
}

const calculateFrictionFromVelocity = (velo: number, dia: number): number => {
  if (velo == null || isNaN(velo) || velo === 0 || dia == null || isNaN(dia) || dia === 0) {
    throw new Error("Invalid input. Velocity and diameter must be non-null numbers and not equal to 0.")
  }

  const fr = ((0.0129 / 0.9) * 0.9 * Math.pow(velo, 1.82)) / Math.pow(dia, 1.22)
  return fr
}

const calculateVelocityFromDiameter = (flow: number, dia: number, fr: number): number => {
  if (dia == null || isNaN(dia) || dia === 0 || fr == null || isNaN(fr) || fr === 0) {
    throw new Error("Invalid input. Flow, diameter, and friction must be non-null numbers and not equal to 0.")
  }
  const velo = Math.pow((fr * Math.pow(dia, 1.22)) / (0.0129 * 0.9), 1 / 1.82)
  return velo
}

const calculateDuctWidth = (dia: number, h: number, r: number): number | undefined => {
  if (dia == null || isNaN(dia) || dia === 0 || h == null || isNaN(h) || r == null || isNaN(r) || r === 0) {
    return
  }

  const width = Math.round(getwidth(dia, Number.parseInt(h.toString())) / r) * r
  return width
}

const calculateDiameterFromVelocity = (flow: number, velo: number): number => {
  if (flow == null || isNaN(flow) || flow === 0 || velo == null || isNaN(velo) || velo === 0) {
    throw new Error("Invalid input. Flow and velocity must be non-null numbers and not equal to 0.")
  }

  const area = flow / 1000 / velo
  const dia = Math.sqrt((area * 4) / Math.PI)
  return dia
}

function calculateVelo(fr: number, dia: number): number {
  if (fr == null || isNaN(fr) || fr === 0 || dia == null || isNaN(dia) || dia === 0) {
    throw new Error("Invalid input. Friction and diameter must be non-null numbers and not equal to 0.")
  }

  return 10.91 * Math.pow(fr, 0.54) * Math.pow(dia, 0.67)
}

function calculateDia(fr: number, flow: number): number {
  if (fr == null || isNaN(fr) || fr === 0 || flow == null || isNaN(flow) || flow === 0) {
    throw new Error("Invalid input. Friction and flow must be non-null numbers and not equal to 0.")
  }

  return 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
}

function calculateAspectRatio(width: number, height: number): string {
  if (width === 0 || height === 0) {
    return "0 : 0"
  }
  // Determine which side is smaller and construct the ratio accordingly
  if (width < height) {
    const ratio = height / width
    return `1 : ${Number.isInteger(ratio) ? ratio : formatToPrecision(ratio, CalculationType.GENERAL)}`
  } else {
    const ratio = width / height
    return `${Number.isInteger(ratio) ? ratio : formatToPrecision(ratio, CalculationType.GENERAL)} : 1`
  }
}

const CalcualteImperialDuctDiameter = (FlowArea: number): number => {
  return Math.round(Math.pow((FlowArea * 4) / Math.PI, 0.5))
}

function calculateFrictionLoss(flow: number, txtVelocity: number, txtRoughness: number): number {
  if (!flow || !txtVelocity || !txtRoughness || flow == 0 || txtVelocity == 0 || txtRoughness == 0) {
    return 0
  }
  var adjustedVelocity = txtVelocity / 196.8
  var area = flow / 2.1188799727597 / 1000 / adjustedVelocity
  var dia = Math.sqrt((area * 4) / Math.PI)
  var fr = ((0.0129 / 0.9) * txtRoughness * Math.pow(adjustedVelocity, 1.82)) / Math.pow(dia, 1.22)
  return fr * 0.0040146307866177 * 30.48
}

const calculateDiameter = (width: number, height: number): number => {
  return (1.3 * Math.pow(width * height, 0.625)) / Math.pow(width + height, 0.25)
}

const calculateVelocity = (airQuantity: number, diameter: number): number => {
  const fr = (0.9 * Math.pow(0.0344198, 4.86) * Math.pow(airQuantity, 1.82)) / Math.pow(diameter / 1000, 4.86)
  return 10.91 * Math.pow(fr, 0.54) * Math.pow(diameter / 1000, 0.67)
}

const calculateFrictionLossByAirAndDia = (airQuantity: number, diameter: number): number => {
  return (0.9 * Math.pow(0.0344198, 4.86) * Math.pow(airQuantity, 1.82)) / Math.pow(diameter / 1000, 4.86)
}

const calculateFlowArea = (airQuantity: number, velocity: number): string => {
  return formatToPrecision(airQuantity / 1000 / velocity, CalculationType.DUCT_SIZING)
}

function getwidthImperial(d: number, h: number): number {
  if (!d && !h) {
    return 0
  }
  if (h == 0) {
    return 0
  }
  let w = 10
  while (-(1.3 * Math.pow(w * h, 0.625)) / Math.pow(w + h, 0.25) + d * 1000 > 0.00000001) {
    w++
  }
  w = Math.round(w / 50.8) * 2
  return w
}

export interface DuctData {
  id: string
  name: string
  children?: DuctData[]
  parentDuctName?: string
  childDuctName?: string
}

export const findHighestBranchIndex = (node: { children: DuctData[] }, currentHighest: number): number => {
  let highest = currentHighest

  const traverse = (items: DuctData[]) => {
    items.forEach((item) => {
      if (item.name && item.name.startsWith("Branch-")) {
        const match = item.name.match(/Branch-(\d+)/)
        if (match) {
          const index = Number.parseInt(match[1])
          if (index > highest) {
            highest = index
          }
        }
      }
      if (item.children && item.children.length > 0) {
        traverse(item.children)
      }
    })
  }

  traverse(node.children)
  return highest
}

export const findNode = (ducts: DuctData[], id: string): DuctData | null => {
  for (const duct of ducts) {
    if (duct.id === id) {
      return duct
    }
    if (duct.children && duct.children.length > 0) {
      const found = findNode(duct.children, id)
      if (found) {
        return found
      }
    }
  }
  return null
}

export const findParent = (ducts: DuctData[], childId: string): DuctData | null => {
  for (const duct of ducts) {
    if (duct.children && duct.children.length > 0) {
      // Check if any direct child has the target id
      if (duct.children.some((child) => child.id === childId)) {
        return duct
      }
      // Recursively search in children
      const found = findParent(duct.children, childId)
      if (found) {
        return found
      }
    }
  }
  return null
}

export const findRecord = (id: string, ducts: DuctData[]): DuctData | null => {
  for (const duct of ducts) {
    if (duct.id === id) {
      return duct
    }
    if (duct.children && duct.children.length > 0) {
      const found = findRecord(id, duct.children)
      if (found) {
        return found
      }
    }
  }
  return null
}

export {
  calculateDiameter,
  calculateVelocity,
  calculateFlowArea,
  CalcualteImperialDuctDiameter,
  calculateDiameterFromVelocity,
  calculateFrictionLoss,
  calculateFrictionLossByAirAndDia,
  calculateDia,
  calculateVelo,
  getwidth,
  calculateDiameterFromFriction,
  calculateFrictionFromVelocity,
  calculateVelocityFromDiameter,
  calculateDuctWidth,
  calculateAspectRatio,
  getwidthImperial,
}
