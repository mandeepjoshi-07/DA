import { Unit } from "@/components/utils/duct-sizing-helper"

// ── Conversion factors ────────────────────────────────────────────────────────
const L_S_TO_CFM     = 2.1188799727597   // multiply L/s → CFM
const CFM_TO_L_S     = 1 / L_S_TO_CFM   // multiply CFM → L/s

const PA_M_TO_INWG   = 1 / 8.1673        // multiply Pa/m → in.wg/100ft
const INWG_TO_PA_M   = 8.1673            // multiply in.wg/100ft → Pa/m

const M_S_TO_FPM     = 196.85            // multiply m/s → FPM
const FPM_TO_M_S     = 1 / 196.85        // multiply FPM → m/s

const MM_TO_IN       = 1 / 25.4          // multiply mm → inches
const IN_TO_MM       = 25.4              // multiply in → mm

const M_TO_FT        = 1 / 0.3048        // multiply m → ft
const FT_TO_M        = 0.3048            // multiply ft → m

// ── Helper: convert a numeric string field ────────────────────────────────────
function conv(value: string | number | undefined, factor: number, decimals = 4): string {
  if (value === "" || value === undefined || value === null) return ""
  const n = typeof value === "number" ? value : parseFloat(value as string)
  if (isNaN(n) || n === 0) return value?.toString() ?? ""
  return parseFloat((n * factor).toFixed(decimals)).toString()
}

function convNum(value: number | undefined, factor: number, decimals = 2): number {
  if (!value || isNaN(value)) return value ?? 0
  return parseFloat((value * factor).toFixed(decimals))
}

// ── Convert a single duct node's values ──────────────────────────────────────
export function convertDuctValues(duct: any, fromUnit: Unit, toUnit: Unit): any {
  if (!duct || fromUnit === toUnit) return duct

  const toImperial = toUnit === Unit.IMPERIAL // SI → Imperial
  const aq  = toImperial ? L_S_TO_CFM   : CFM_TO_L_S
  const fl  = toImperial ? PA_M_TO_INWG : INWG_TO_PA_M
  const vel = toImperial ? M_S_TO_FPM   : FPM_TO_M_S
  const dim = toImperial ? MM_TO_IN     : IN_TO_MM        // height/width/diameter
  const len = toImperial ? M_TO_FT      : FT_TO_M

  return {
    ...duct,
    airQuantity:  conv(duct.airQuantity,  aq,  2),
    frictionLoss: conv(duct.frictionLoss, fl,  4),
    velocity:     conv(duct.velocity,     vel, 2),
    height:       duct.height ? convNum(duct.height, dim, 2) : duct.height,
    width:        conv(duct.width,  dim, 2),
    diaMeter:     conv(duct.diaMeter, dim, 2),
    length:       conv(duct.length, len, 2),

    // width1..6 (rectangular duct options)
    width1: conv(duct.width1, dim, 2),
    width2: conv(duct.width2, dim, 2),
    width3: conv(duct.width3, dim, 2),
    width4: conv(duct.width4, dim, 2),
    width5: conv(duct.width5, dim, 2),
    width6: conv(duct.width6, dim, 2),

    // h1..h6 imperial height variants (if present)
    ...(duct.h1 !== undefined ? { h1: convNum(duct.h1, dim, 2) } : {}),
    ...(duct.h2 !== undefined ? { h2: convNum(duct.h2, dim, 2) } : {}),
    ...(duct.h3 !== undefined ? { h3: convNum(duct.h3, dim, 2) } : {}),
    ...(duct.h4 !== undefined ? { h4: convNum(duct.h4, dim, 2) } : {}),
    ...(duct.h5 !== undefined ? { h5: convNum(duct.h5, dim, 2) } : {}),
    ...(duct.h6 !== undefined ? { h6: convNum(duct.h6, dim, 2) } : {}),

    // ratio fields are dimensionless — no conversion
    children: duct.children
      ? convertDuctTree(duct.children, fromUnit, toUnit)
      : duct.children,
  }
}

// ── Recursively convert an entire duct tree ───────────────────────────────────
export function convertDuctTree(ducts: any[], fromUnit: Unit, toUnit: Unit): any[] {
  if (!ducts || fromUnit === toUnit) return ducts
  return ducts.map((d) => convertDuctValues(d, fromUnit, toUnit))
}
