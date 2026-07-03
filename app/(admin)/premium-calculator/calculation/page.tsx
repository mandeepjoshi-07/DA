"use client"

import React, { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ArrowLeft, Plus, Trash2, RefreshCw, Save, FileText, Download, Lock, Unlock, AlertTriangle, ChevronDown, ChevronRight, Copy, Eye, EyeOff, Network, BarChart3, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { v4 as uuidv4 } from 'uuid'
import api from "@/lib/axios"
import { getDefaultUnitSystem } from "@/lib/utils/location-utils"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { useSubscription } from "@/hooks/use-subscription"
import { PlanWarningDialog } from "@/components/plan-warning-dialog"
import { isSubscriptionActive } from "@/lib/utils/subscription-utils"
import { UnitSystem } from "@/lib/constants/preferences"
import { getUnitSystem } from "@/lib/utils/unit-utils"
import { convertDuctTree, convertDuctValues } from "@/lib/utils/duct-unit-conversion"


// Import all helper functions from centralized helper file
import {
  Unit,
  getwidthImperial,
  calculateDiameterFromFriction,
  calculateFrictionFromVelocity,
  calculateVelocityFromDiameter,
  calculateDuctWidth,
  calculateDiameterFromVelocity,
  calculateAspectRatio,
  CalcualteImperialDuctDiameter,
  calculateFrictionLoss,
  calculateDiameter,
  calculateVelocity,
  calculateFrictionLossByAirAndDia,
  calculateFlowArea,
  calculateImperialFlowAreaFromDuct,
  validateAirQuantity,
  validateFrictionLoss,
  validateVelocity,
  validateHeight,
  DEFAULT_VALUES,
} from "@/components/utils/duct-sizing-helper"
import DuctTree from "@/components/duct-tree"
import CollapsibleDuctTree from "@/components/collapsible-duct-tree"

// Slider configuration interfaces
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
  length: SliderConfig
}

interface ValidationErrors {
  airQuantity?: string
  frictionLoss?: string
  velocity?: string
  width?: string
  height?: string
  general?: string
}

// Tree utility functions
const findNode = (treeData: any[], key: string): any => {
  if (!treeData || treeData.length === 0) return null
  for (let i = 0; i < treeData.length; i++) {
    const node = treeData[i]
    if (node.id === key) return node
    if (node.children) {
      const result = findNode(node.children, key)
      if (result) return result
    }
  }
  return null
}

const findParent = (treeData: any[], key: string): any => {
  if (!treeData || treeData.length === 0) return null
  for (let i = 0; i < treeData.length; i++) {
    const node = treeData[i]
    if (node.children) {
      for (let j = 0; j < node.children.length; j++) {
        const child = node.children[j]
        if (child.id === key) return node
      }
      const result = findParent(node.children, key)
      if (result) return result
    }
  }
  return null
}

// Helper function to calculate total air quantity of all children
const calculateChildrenTotalAirQuantity = (node: any): number => {
  if (!node?.children || node.children.length === 0) return 0
  return node.children.reduce((sum: number, child: any) => {
    const childAirQty = parseFloat(child.airQuantity?.toString() || "0")
    return sum + (isNaN(childAirQty) ? 0 : childAirQty)
  }, 0)
}

// Validation function to check if child air quantity exceeds parent
const validateChildAirQuantityAgainstParent = (
  childId: string,
  newChildAirQty: number,
  ducts: any[]
): { valid: boolean; message?: string; parentName?: string; parentAirQty?: number; siblingsTotal?: number } => {
  const parent = findParent(ducts, childId)
  if (!parent) return { valid: true } // No parent, no restriction

  const parentAirQty = parseFloat(parent.airQuantity?.toString() || "0")
  if (!parentAirQty || isNaN(parentAirQty)) {
    return { valid: false, message: "Parent air quantity is not set", parentName: parent.name }
  }

  // Calculate sum of siblings (excluding current child)
  const siblingsTotal = parent.children
    .filter((child: any) => child.id !== childId)
    .reduce((sum: number, child: any) => {
      const qty = parseFloat(child.airQuantity?.toString() || "0")
      return sum + (isNaN(qty) ? 0 : qty)
    }, 0)

  const totalWithNewValue = siblingsTotal + newChildAirQty

  if (totalWithNewValue > parentAirQty) {
    return {
      valid: false,
      message: `Sum of braches (${totalWithNewValue.toFixed(2)}) cannot exceed parent "${parent.name}" air quantity (${parentAirQty})`,
      parentName: parent.name,
      parentAirQty: parentAirQty,
      siblingsTotal: siblingsTotal
    }
  }

  return { valid: true }
}

// Validation function to check if a parent's children exceed new parent air quantity
const validateParentAirQuantityChange = (
  parentId: string,
  newParentAirQty: number,
  ducts: any[]
): { valid: boolean; message?: string; childrenTotal?: number } => {
  const parent = findNode(ducts, parentId)
  if (!parent?.children || parent.children.length === 0) {
    return { valid: true } // No children, no restriction
  }

  const childrenTotal = calculateChildrenTotalAirQuantity(parent)

  if (childrenTotal > newParentAirQty) {
    return {
      valid: false,
      message: `Current Branch total (${childrenTotal.toFixed(2)}) exceeds new Main Duct air quantity (${newParentAirQty.toFixed(2)}). Please adjust children values first.`,
      childrenTotal: childrenTotal
    }
  }

  return { valid: true }
}

const findRecord = (branchId: string, data: any[]): any => {
  for (const item of data) {
    if (item.id === branchId) return item
    if (item.children && item.children.length > 0) {
      const found = findRecord(branchId, item.children)
      if (found) return found
    }
  }
  return null
}

// Helper function to get inherited values from parent duct
const getInheritedValues = (parentNode: any) => {
  const inheritedFrictionLoss = parentNode?.frictionLoss || ""
  const inheritedVelocity = parentNode?.velocity || ""
  const inheritedAirQuantity = parentNode?.airQuantity || ""
  const hasInheritedFriction = !!inheritedFrictionLoss

  return {
    airQuantity: inheritedAirQuantity,
    frictionLoss: inheritedFrictionLoss,
    velocity: hasInheritedFriction ? "" : inheritedVelocity,
    frictionStatus: false,
    frictioninputStatus: false,
    velocityStatus: hasInheritedFriction,
    velocityinputStatus: hasInheritedFriction,
    inheritanceInfo: inheritedFrictionLoss ?
      ` (inherited friction loss: ${inheritedFrictionLoss})` :
      inheritedVelocity ? ` (inherited velocity: ${inheritedVelocity})` : ""
  }
}

const findHighestBranchIndex = (node: any, highestIndex: number): number => {
  if (!node.children || node.children.length === 0) return highestIndex
  for (const child of node.children) {
    const branchIndex = parseInt(child?.childDuctName.split("-")[1], 10)
    if (!isNaN(branchIndex) && branchIndex > highestIndex) {
      highestIndex = branchIndex
    }
    highestIndex = findHighestBranchIndex(child, highestIndex)
  }
  return highestIndex
}

// Function to generate hierarchical numbering for duct tree
const generateHierarchicalNumbers = (ductData: any[]): any[] => {
  const addNumbers = (nodes: any[], parentNumber: string = ""): any[] => {
    return nodes.map((node, index) => {
      const currentNumber = parentNumber ? `${parentNumber}.${index + 1}` : `${index + 1}`
      const updatedNode = {
        ...node,
        hierarchicalNumber: currentNumber
      }

      if (node.children && node.children.length > 0) {
        updatedNode.children = addNumbers(node.children, currentNumber)
      }

      return updatedNode
    })
  }

  return addNumbers(ductData)
}

// Tree component with collapseable functionality
// Friction Loss Reference Component
const FrictionLossReferenceComponent = ({ ducts, unit }: { ducts: any[], unit: Unit }) => {
  const [userDucts, setUserDucts] = useState<any[]>([])

  useEffect(() => {
    const processDuctData = (duct: any, level = 0): any[] => {
      const results: any[] = []

      if (duct.frictionLoss && duct.name) {
        results.push({
          name: duct.name,
          frictionLoss: parseFloat(duct.frictionLoss.toString()),
          level,
          type: level === 0 ? 'Main' : 'Branch',
          airQuantity: duct.airQuantity ? parseFloat(duct.airQuantity.toString()) : 0
        })
      }

      if (duct.children && duct.children.length > 0) {
        duct.children.forEach((child: any) => {
          results.push(...processDuctData(child, level + 1))
        })
      }

      return results
    }

    const allDucts = ducts.flatMap(duct => processDuctData(duct))
    setUserDucts(allDucts)
  }, [ducts])

  // Market standard friction loss values for different applications
  const getStandardFrictionLoss = () => {
    if (unit === Unit.SI) {
      return [
        { application: "Low Pressure Systems", main: 0.1, branch: 0.05, description: "Residential, quiet operation" },
        { application: "Medium Pressure Systems", main: 0.2, branch: 0.1, description: "Commercial standard" },
        { application: "High Pressure Systems", main: 0.4, branch: 0.2, description: "Industrial applications" },
        { application: "Very High Pressure", main: 0.6, branch: 0.3, description: "Specialized industrial" },
        { application: "Low Velocity Systems", main: 0.05, branch: 0.03, description: "Energy efficient design" },
        { application: "High Velocity Systems", main: 0.8, branch: 0.4, description: "Compact ductwork" }
      ]
    } else {
      return [
        { application: "Low Pressure Systems", main: 0.012, branch: 0.006, description: "Residential, quiet operation" },
        { application: "Medium Pressure Systems", main: 0.024, branch: 0.012, description: "Commercial standard" },
        { application: "High Pressure Systems", main: 0.048, branch: 0.024, description: "Industrial applications" },
        { application: "Very High Pressure", main: 0.072, branch: 0.036, description: "Specialized industrial" },
        { application: "Low Velocity Systems", main: 0.006, branch: 0.004, description: "Energy efficient design" },
        { application: "High Velocity Systems", main: 0.096, branch: 0.048, description: "Compact ductwork" }
      ]
    }
  }

  const standardFrictionLoss = getStandardFrictionLoss()
  const frictionUnit = unit === Unit.SI ? 'Pa/m' : 'in.w.g./100ft'
  const airflowUnit = unit === Unit.SI ? 'L/s' : 'CFM'

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold">Friction Loss Reference Standards</h3>
        <p className="text-sm text-muted-foreground">
          Market standard friction loss values for different system types
        </p>
      </div>

      {/* Standard Friction Loss Reference Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-border">
          <thead>
            <tr className="bg-muted">
              <th className="border border-border px-3 py-2 text-left font-semibold">System Type</th>
              <th className="border border-border px-3 py-2 text-center font-semibold">Main Duct ({frictionUnit})</th>
              <th className="border border-border px-3 py-2 text-center font-semibold">Branch Duct ({frictionUnit})</th>
              <th className="border border-border px-3 py-2 text-left font-semibold">Application</th>
            </tr>
          </thead>
          <tbody>
            {standardFrictionLoss.map((row, index) => (
              <tr key={index} className="hover:bg-muted/50">
                <td className="border border-border px-3 py-2 font-medium">{row.application}</td>
                <td className="border border-border px-3 py-2 text-center font-mono">{row.main}</td>
                <td className="border border-border px-3 py-2 text-center font-mono">{row.branch}</td>
                <td className="border border-border px-3 py-2 text-sm text-muted-foreground">{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* User's Current Ducts Comparison */}
      {userDucts.length > 0 && (
        <div className="space-y-4">
          <h4 className="font-semibold text-lg">Your Current Ducts</h4>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-border">
              <thead>
                <tr className="bg-primary/10">
                  <th className="border border-border px-3 py-2 text-left font-semibold">Duct Name</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Type</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Airflow ({airflowUnit})</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Friction Loss ({frictionUnit})</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {userDucts.map((duct, index) => {
                  const airflowValue = unit === Unit.SI ?
                    (duct.airQuantity || 0) :
                    (duct.airQuantity || 0) * 2.1188799

                  // Determine recommended friction loss based on airflow
                  let recommendedMain, recommendedBranch
                  if (airflowValue < 500) {
                    recommendedMain = unit === Unit.SI ? 0.1 : 0.012
                    recommendedBranch = unit === Unit.SI ? 0.05 : 0.006
                  } else if (airflowValue < 2000) {
                    recommendedMain = unit === Unit.SI ? 0.2 : 0.024
                    recommendedBranch = unit === Unit.SI ? 0.1 : 0.012
                  } else if (airflowValue < 10000) {
                    recommendedMain = unit === Unit.SI ? 0.4 : 0.048
                    recommendedBranch = unit === Unit.SI ? 0.2 : 0.024
                  } else {
                    recommendedMain = unit === Unit.SI ? 0.6 : 0.072
                    recommendedBranch = unit === Unit.SI ? 0.3 : 0.036
                  }

                  const isMainDuct = duct.type === 'Main'
                  const recommended = isMainDuct ? recommendedMain : recommendedBranch
                  const isOptimal = Math.abs(duct.frictionLoss - recommended) <= (recommended * 0.25) // Within 25%
                  const isTooLow = duct.frictionLoss < recommended * 0.75
                  const isTooHigh = duct.frictionLoss > recommended * 1.25

                  let status = "Optimal"
                  let statusColor = "text-green-600 dark:text-green-400"

                  if (isTooLow) {
                    status = "Too Low"
                    statusColor = "text-yellow-600 dark:text-yellow-400"
                  } else if (isTooHigh) {
                    status = "Too High"
                    statusColor = "text-red-600 dark:text-red-400"
                  }

                  return (
                    <tr key={index} className="hover:bg-muted/50">
                      <td className="border border-border px-3 py-2 font-medium">{duct.name}</td>
                      <td className="border border-border px-3 py-2 text-center">
                        <span className={`px-2 py-1 rounded text-xs ${isMainDuct ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'bg-green-500/15 text-green-600 dark:text-green-400'
                          }`}>
                          {duct.type}
                        </span>
                      </td>
                      <td className="border border-border px-3 py-2 text-center font-mono">
                        {airflowValue.toFixed(0)}
                      </td>
                      <td className="border border-border px-3 py-2 text-center font-mono">
                        {duct.frictionLoss.toFixed(3)}
                      </td>
                      <td className="border border-border px-3 py-2 text-center">
                        <span className={`font-medium ${statusColor}`}>
                          {status}
                        </span>
                        <div className="text-xs text-muted-foreground">
                          Rec: {recommended.toFixed(3)} {frictionUnit}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guidelines */}
      <div className="bg-primary/10 border border-primary/20 p-4 rounded-lg">
        <h4 className="font-semibold text-foreground mb-2">Friction Loss Guidelines</h4>
        <div className="text-sm text-foreground space-y-1">
          <p>• <strong>Low Pressure (0.05-0.1 Pa/m):</strong> Residential, quiet operation, energy efficient</p>
          <p>• <strong>Medium Pressure (0.1-0.4 Pa/m):</strong> Commercial standard, balanced performance</p>
          <p>• <strong>High Pressure (0.4-0.8 Pa/m):</strong> Industrial, compact ductwork</p>
          <p>• <strong>Too Low:</strong> Oversized ducts, higher material costs</p>
          <p>• <strong>Too High:</strong> Excessive pressure loss, energy waste, noise</p>
          <p>• <strong>Optimal Range:</strong> Within ±25% of recommended values</p>
        </div>
      </div>
    </div>
  )
}

// Velocity Reference Component
const VelocityReferenceComponent = ({ ducts, unit }: { ducts: any[], unit: Unit }) => {
  const [userDucts, setUserDucts] = useState<any[]>([])

  useEffect(() => {
    const processDuctData = (duct: any, level = 0): any[] => {
      const results: any[] = []

      if (duct.velocity && duct.name) {
        results.push({
          name: duct.name,
          velocity: parseFloat(duct.velocity.toString()),
          level,
          type: level === 0 ? 'Main' : 'Branch',
          airQuantity: duct.airQuantity ? parseFloat(duct.airQuantity.toString()) : 0
        })
      }

      if (duct.children && duct.children.length > 0) {
        duct.children.forEach((child: any) => {
          results.push(...processDuctData(child, level + 1))
        })
      }

      return results
    }

    const allDucts = ducts.flatMap(duct => processDuctData(duct))
    setUserDucts(allDucts)
  }, [ducts])

  // Market standard velocity values for different airflow rates
  const getStandardVelocities = () => {
    if (unit === Unit.SI) {
      return [
        { airflow: 100, main: 2.5, branch: 2.0, description: "Low airflow - quiet operation" },
        { airflow: 200, main: 3.5, branch: 2.8, description: "Residential low" },
        { airflow: 500, main: 4.5, branch: 3.5, description: "Residential standard" },
        { airflow: 1000, main: 5.5, branch: 4.2, description: "Commercial low" },
        { airflow: 2000, main: 6.5, branch: 5.0, description: "Commercial standard" },
        { airflow: 5000, main: 7.5, branch: 6.0, description: "Commercial high" },
        { airflow: 10000, main: 8.5, branch: 6.8, description: "Industrial standard" },
        { airflow: 20000, main: 9.0, branch: 7.5, description: "Industrial high" }
      ]
    } else {
      return [
        { airflow: 100, main: 492, branch: 394, description: "Low airflow - quiet operation" },
        { airflow: 200, main: 689, branch: 551, description: "Residential low" },
        { airflow: 500, main: 886, branch: 689, description: "Residential standard" },
        { airflow: 1000, main: 1083, branch: 826, description: "Commercial low" },
        { airflow: 2000, main: 1279, branch: 984, description: "Commercial standard" },
        { airflow: 5000, main: 1476, branch: 1181, description: "Commercial high" },
        { airflow: 10000, main: 1673, branch: 1339, description: "Industrial standard" },
        { airflow: 20000, main: 1772, branch: 1476, description: "Industrial high" }
      ]
    }
  }

  const standardVelocities = getStandardVelocities()
  const velocityUnit = unit === Unit.SI ? 'm/s' : 'FPM'
  const airflowUnit = unit === Unit.SI ? 'L/s' : 'CFM'

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold">Velocity Reference Standards</h3>
        <p className="text-sm text-muted-foreground">
          Market standard velocity values for different airflow rates
        </p>
      </div>

      {/* Standard Velocity Reference Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-border">
          <thead>
            <tr className="bg-muted">
              <th className="border border-border px-3 py-2 text-left font-semibold">Airflow ({airflowUnit})</th>
              <th className="border border-border px-3 py-2 text-center font-semibold">Main Duct ({velocityUnit})</th>
              <th className="border border-border px-3 py-2 text-center font-semibold">Branch Duct ({velocityUnit})</th>
              <th className="border border-border px-3 py-2 text-left font-semibold">Application</th>
            </tr>
          </thead>
          <tbody>
            {standardVelocities.map((row, index) => (
              <tr key={index} className="hover:bg-muted/50">
                <td className="border border-border px-3 py-2 font-mono">{row.airflow.toLocaleString()}</td>
                <td className="border border-border px-3 py-2 text-center font-mono">{row.main}</td>
                <td className="border border-border px-3 py-2 text-center font-mono">{row.branch}</td>
                <td className="border border-border px-3 py-2 text-sm text-muted-foreground">{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* User's Current Ducts Comparison */}
      {userDucts.length > 0 && (
        <div className="space-y-4">
          <h4 className="font-semibold text-lg">Your Current Ducts</h4>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-border">
              <thead>
                <tr className="bg-primary/10">
                  <th className="border border-border px-3 py-2 text-left font-semibold">Duct Name</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Type</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Airflow ({airflowUnit})</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Velocity ({velocityUnit})</th>
                  <th className="border border-border px-3 py-2 text-center font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {userDucts.map((duct, index) => {
                  const airflowValue = unit === Unit.SI ?
                    (duct.airQuantity || 0) :
                    (duct.airQuantity || 0) * 2.1188799

                  const recommendedMain = standardVelocities.find(s => s.airflow >= airflowValue)?.main ||
                    standardVelocities[standardVelocities.length - 1].main
                  const recommendedBranch = standardVelocities.find(s => s.airflow >= airflowValue)?.branch ||
                    standardVelocities[standardVelocities.length - 1].branch

                  const isMainDuct = duct.type === 'Main'
                  const recommended = isMainDuct ? recommendedMain : recommendedBranch
                  const isOptimal = Math.abs(duct.velocity - recommended) <= (recommended * 0.15) // Within 15%
                  const isTooLow = duct.velocity < recommended * 0.85
                  const isTooHigh = duct.velocity > recommended * 1.15

                  let status = "Optimal"
                  let statusColor = "text-green-600 dark:text-green-400"

                  if (isTooLow) {
                    status = "Too Low"
                    statusColor = "text-yellow-600 dark:text-yellow-400"
                  } else if (isTooHigh) {
                    status = "Too High"
                    statusColor = "text-red-600 dark:text-red-400"
                  }

                  return (
                    <tr key={index} className="hover:bg-muted/50">
                      <td className="border border-border px-3 py-2 font-medium">{duct.name}</td>
                      <td className="border border-border px-3 py-2 text-center">
                        <span className={`px-2 py-1 rounded text-xs ${isMainDuct ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'bg-green-500/15 text-green-600 dark:text-green-400'
                          }`}>
                          {duct.type}
                        </span>
                      </td>
                      <td className="border border-border px-3 py-2 text-center font-mono">
                        {airflowValue.toFixed(0)}
                      </td>
                      <td className="border border-border px-3 py-2 text-center font-mono">
                        {duct.velocity.toFixed(2)}
                      </td>
                      <td className="border border-border px-3 py-2 text-center">
                        <span className={`font-medium ${statusColor}`}>
                          {status}
                        </span>
                        <div className="text-xs text-muted-foreground">
                          Rec: {recommended.toFixed(1)} {velocityUnit}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guidelines */}
      <div className="bg-primary/10 border border-primary/20 p-4 rounded-lg">
        <h4 className="font-semibold text-foreground mb-2">Velocity Guidelines</h4>
        <div className="text-sm text-foreground space-y-1">
          <p>• <strong>Main Ducts:</strong> Higher velocity (3-9 m/s / 590-1771 FPM) for efficient air transport</p>
          <p>• <strong>Branch Ducts:</strong> Lower velocity (2-7 m/s / 394-1378 FPM) for comfort and noise control</p>
          <p>• <strong>Too Low:</strong> Poor air distribution, potential condensation issues</p>
          <p>• <strong>Too High:</strong> Excessive noise, pressure loss, energy waste</p>
          <p>• <strong>Optimal Range:</strong> Within ±15% of recommended values</p>
        </div>
      </div>
    </div>
  )
}

const DirectoryTreeView = ({ data, onSelected, selectedID, unit, setSelected, setSelectedDuct, addBranchToDuct, removeDuct, canAddBranches, getBranchLimitMessage }: any) => {
  const [expandedNodes, setExpandedNodes] = React.useState<Set<string>>(new Set())

  // Generate hierarchical numbers for the data
  const numberedData = React.useMemo(() => {
    return generateHierarchicalNumbers(data)
  }, [data])

  const toggleExpanded = (nodeId: string, event: React.MouseEvent) => {
    event.stopPropagation()
    const newExpanded = new Set(expandedNodes)
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId)
    } else {
      newExpanded.add(nodeId)
    }
    setExpandedNodes(newExpanded)
  }

  const renderNode = (node: any, level: number = 0, onSelected?: any, setSelected?: any, setSelectedDuct?: any, addBranchToDuct?: any, removeDuct?: any) => {
    const isSelected = selectedID && selectedID?.id === node.id
    const hasChildren = node.children && node.children.length > 0
    const isMainDuct = level === 0
    const isExpanded = expandedNodes.has(node.id)

    return (
      <div key={node.id}>
        <div
          className={`cursor-pointer p-3 rounded-lg mb-2 transition-all duration-200 border ${isSelected
            ? 'bg-primary/15 border-primary/40 shadow-sm'
            : 'border-transparent hover:bg-muted/50 hover:border-muted-foreground/20'
            }`}
          style={{ marginLeft: 16 * level }}
          onClick={() => onSelected({ element: node })}
        >
          <div className="flex items-center space-x-2">
            {/* Expand/Collapse Button */}
            {hasChildren && (
              <button
                onClick={(e) => toggleExpanded(node.id, e)}
                className={`p-1 rounded transition-colors ${isSelected
                  ? 'hover:bg-primary/20 text-foreground'
                  : 'hover:bg-muted/50'
                  }`}
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
            )}
            {!hasChildren && <div className="w-5"></div>}

            {/* Duct Type Indicator */}
            {isMainDuct ? (
              <div className={`w-3 h-3 rounded flex-shrink-0 ${isSelected ? 'bg-primary' : 'bg-blue-500'
                }`}></div>
            ) : (
              <div className={`w-2 h-2 rounded flex-shrink-0 ${isSelected ? 'bg-primary' : 'bg-orange-500'
                }`}></div>
            )}

            {/* Hierarchical Number */}
            {node.hierarchicalNumber && (
              <span className={`text-xs font-mono flex-shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'
                }`}>
                {node.hierarchicalNumber}
              </span>
            )}

            {/* Duct Name */}
            <span className={`font-medium text-sm flex-1 truncate text-foreground`}>
              {node.name || `${isMainDuct ? 'Main' : 'Branch'}-${node.id ? node.id.slice(0, 4) : 'Unknown'}`}
            </span>

            {/* Children Count Badge */}
            {hasChildren && (
              <span className={`text-xs px-2 py-1 rounded-full flex-shrink-0 ${isSelected
                ? 'bg-primary/20 text-primary'
                : 'bg-muted text-muted-foreground'
                }`}>
                {node.children.length}
              </span>
            )}

            {/* Action Buttons */}
            <div className="flex items-center space-x-1 flex-shrink-0">
              {/* Add Branch Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  // Only add branch if this node is currently selected
                  if (isSelected) {
                    addBranchToDuct(1)
                  } else {
                    // If not selected, just select the node without adding branch
                    setSelected({ element: node })
                    setSelectedDuct(node)
                  }
                }}
                disabled={isSelected && canAddBranches && !canAddBranches()}
                className={`p-1 rounded transition-colors ${isSelected
                  ? canAddBranches && !canAddBranches()
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'hover:bg-primary/20 text-foreground'
                  : 'hover:bg-muted text-muted-foreground'
                  }`}
                title={isSelected ? (canAddBranches ? getBranchLimitMessage?.() : "Add Branch") : "Select to add branch"}
              >
                <Plus className="h-3 w-3" />
              </button>

              {/* Delete Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  // Only delete if this node is currently selected
                  if (isSelected) {
                    removeDuct()
                  } else {
                    // If not selected, just select the node without deleting
                    setSelected({ element: node })
                    setSelectedDuct(node)
                  }
                }}
                className={`p-1 rounded transition-colors ${isSelected
                  ? 'hover:bg-red-500/20 text-red-600 dark:text-red-400'
                  : 'hover:bg-red-500/15 text-red-600 dark:text-red-400'
                  }`}
                title={isSelected ? "Delete Duct" : "Select to delete"}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Air Quantity and Flow Parameters Info */}
          {(node.airQuantity || node.frictionLoss || node.velocity) && (
            <div className={`text-xs mt-1 ml-7 truncate text-muted-foreground`}>
              {node.airQuantity && `${node.airQuantity} ${unit === Unit.SI ? 'L/S' : 'CFM'}`}
              {node.frictionLoss && (
                <span className="ml-2">
                  • FL: {node.frictionLoss} {unit === Unit.SI ? 'Pa/m' : 'in.w.g./100ft'}
                  {!isMainDuct && (
                    <span className="ml-1 text-orange-400" title="Inherited from parent">↓</span>
                  )}
                </span>
              )}
              {node.velocity && (
                <span className="ml-2">
                  • V: {node.velocity} {unit === Unit.SI ? 'm/s' : 'FPM'}
                  {!isMainDuct && !node.frictionLoss && (
                    <span className="ml-1 text-orange-400" title="Inherited from parent">↓</span>
                  )}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Render Children (only if expanded) */}
        {hasChildren && isExpanded && node.children.map((child: any) => renderNode(child, level + 1, onSelected, setSelected, setSelectedDuct, addBranchToDuct, removeDuct))}
      </div>
    )
  }

  // Auto-expand nodes that have selected children
  React.useEffect(() => {
    if (selectedID) {
      const findPathToNode = (nodes: any[], targetId: string, path: string[] = []): string[] | null => {
        for (const node of nodes) {
          const currentPath = [...path, node.id]
          if (node.id === targetId) {
            return currentPath.slice(0, -1) // Don't include the target node itself
          }
          if (node.children) {
            const childPath = findPathToNode(node.children, targetId, currentPath)
            if (childPath) return childPath
          }
        }
        return null
      }

      const pathToSelected = findPathToNode(numberedData, selectedID.id)
      if (pathToSelected) {
        setExpandedNodes(prev => new Set([...prev, ...pathToSelected]))
      }
    }
  }, [selectedID, numberedData])

  return (
    <div className="max-h-80 overflow-y-auto border rounded-lg p-3 pt-0 bg-background">
      {data.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <div className="text-sm">No ducts added yet</div>
          <div className="text-xs mt-1">Click "Add Main Duct" to start</div>
        </div>
      ) : (
        <>
          <div className="sticky top-0 z-10 bg-background border-b flex justify-between items-center mb-3 p-2 flex-wrap gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              {numberedData.length} Main • {numberedData.reduce((total: number, duct: any) => total + (duct.children?.length || 0), 0)} Branches
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setExpandedNodes(new Set(numberedData.flatMap((d: any) => [d.id, ...(d.children?.map((c: any) => c.id) || [])])))}
                className="text-xs px-2 py-1 hover:bg-muted rounded transition-colors"
                title="Expand All"
              >
                Expand All
              </button>
              <button
                onClick={() => setExpandedNodes(new Set())}
                className="text-xs px-2 py-1 hover:bg-muted rounded transition-colors"
                title="Collapse All"
              >
                Collapse All
              </button>
            </div>
          </div>
          {numberedData.map((node: any) => renderNode(node, 0, onSelected, setSelected, setSelectedDuct, addBranchToDuct, removeDuct))}
        </>
      )}
    </div>
  )
}

interface DuctProject {
  id: string
  name: string
  description?: string
  unit: "SI" | "Imperial"
  status: string
  projectId?: string
  createdAt: Date
  updatedAt: Date
  companyId: string
  createdById: string
}

// Main component that uses useSearchParams
function CalculationPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { preferences, isLoading: preferencesLoading } = usePreferences()
  const { subscription } = useSubscription()
  const [isPlanWarningOpen, setIsPlanWarningOpen] = useState(false)
  const projectId = searchParams.get('projectId');
  const taskId = searchParams.get('taskId');
  const hasProjectId = !!(projectId && projectId.toString().trim().length > 0)
  const hasTaskId = !!(taskId && taskId.toString().trim().length > 0)
  const [loading, setLoading] = useState(false)
  const [ductProject, setDuctProject] = useState<DuctProject | null>(null)
  const [unit, setUnit] = useState(Unit.SI) // Will be updated based on project/company/location
  const [projectUnitSystem, setProjectUnitSystem] = useState<string | null>(null)
  // true once the project-unit API call has completed (success OR error)
  const [projectUnitFetchDone, setProjectUnitFetchDone] = useState(!hasProjectId)
  // Raw duct data loaded from DB — held until project unit resolves, then converted
  const [rawLoadedData, setRawLoadedData] = useState<{ ducts: any[]; savedUnit: Unit } | null>(null)
  const [showUnitChangeConfirm, setShowUnitChangeConfirm] = useState(false)
  const [pendingUnit, setPendingUnit] = useState<Unit | null>(null)
  // Determine if company has unit system set
  const hasCompanyUnitSystem = !!(preferences?.unitSystem && preferences.unitSystem !== null && preferences.unitSystem !== undefined)
  const [ducts, setDucts] = useState<any[]>([])
  const [selectedDuct, setSelectedDuct] = useState<any>({
    id: uuidv4(),
    name: "",
    airQuantity: 0, // Start empty to test disabling logic
    frictionLoss: 0.01,
    velocity: "",
    width: "",
    height: DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height,
    lockStatus: false,
    frictionStatus: false,
    velocityStatus: false,
    frictioninputStatus: false,
    velocityinputStatus: false,
    diaMeter: "",
    flowArea: "",
    widthStatus: true,
    width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
    ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
    remark: "",
    parentDuctName: "",
    childDuctName: "",
    children: [],
    length: "",
  })
  const [selected, setSelected] = useState<any>(null)
  const [isCalculating, setIsCalculating] = useState(false)
  const [clearAllDialog, setClearAllDialog] = useState(false)
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})
  const [showResultsModal, setShowResultsModal] = useState(false)
  const [expandedResults, setExpandedResults] = useState<Set<string>>(new Set())
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set())
  const [showDuctTreeModal, setShowDuctTreeModal] = useState(false)
  const [showCollapsibleTreeModal, setShowCollapsibleTreeModal] = useState(false)
  const [showVelocityChartModal, setShowVelocityChartModal] = useState(false)
  const [showFrictionLossModal, setShowFrictionLossModal] = useState(false)
  const [hasCalculated, setHasCalculated] = useState(false)
  // State to track the last changed input for auto-calculation
  const [lastChangedInput, setLastChangedInput] = useState<'frictionLoss' | 'velocity' | null>(null)
  // State to show auto-calculation indicator
  const [isAutoCalculating, setIsAutoCalculating] = useState(false)

  // Helper function to format velocity intelligently
  const formatVelocity = React.useCallback((velocity: number): string => {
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

  // Helper function to format friction loss intelligently
  const formatFrictionLoss = React.useCallback((frictionLoss: number): string => {
    const frictionStr = frictionLoss.toString()
    const decimalIndex = frictionStr.indexOf('.')

    if (decimalIndex === -1) {
      // No decimal point - whole number
      return frictionStr
    }

    const decimalPart = frictionStr.substring(decimalIndex + 1)
    if (decimalPart.length <= 1) {
      // One or no decimal places - keep as is
      return frictionStr
    }

    // More than one decimal place - apply toFixed(2)
    return frictionLoss.toFixed(2)
  }, [])

  // Check if Air Quantity is empty
  const isAirQuantityEmpty = React.useCallback(() => {
    const isEmpty = !selectedDuct?.airQuantity ||
      (typeof selectedDuct.airQuantity === 'string' && selectedDuct.airQuantity.trim() === "") ||
      selectedDuct.airQuantity === ""
    return isEmpty
  }, [selectedDuct?.airQuantity])

  // Helper function to check if friction loss input should be disabled
  const isFrictionLossDisabled = React.useCallback(() => {
    const airEmpty = isAirQuantityEmpty()
    const lockDisabled = selectedDuct?.lockStatus ? selectedDuct?.frictionStatus : false
    return airEmpty || lockDisabled
  }, [isAirQuantityEmpty, selectedDuct?.lockStatus, selectedDuct?.frictionStatus])

  // Helper function to check if velocity input should be disabled
  const isVelocityDisabled = React.useCallback(() => {
    const airEmpty = isAirQuantityEmpty()
    const lockDisabled = selectedDuct?.lockStatus ? selectedDuct?.velocityStatus : false
    return airEmpty || lockDisabled
  }, [isAirQuantityEmpty, selectedDuct?.lockStatus, selectedDuct?.velocityStatus])

  // Calculate live aspect ratio from current width and height
  const calculateLiveAspectRatio = React.useCallback(() => {
    const width = parseFloat(selectedDuct?.width || "0")
    const height = selectedDuct?.height || 0

    if (width > 0 && height > 0) {
      const ratio = width / height
      if (ratio >= 1) {
        return `${ratio.toFixed(2)} : 1`
      } else {
        return `1 : ${(1 / ratio).toFixed(2)}`
      }
    }
    return "0 : 0"
  }, [selectedDuct?.width, selectedDuct?.height])

  // Helper function: Calculate velocity from friction (SI)
  const calculateVelocityFromFrictionSI = React.useCallback((airQty: number, friction: number) => {
    const flow = airQty
    const diameter = calculateDiameterFromFriction(flow, friction)
    const velocity = calculateVelocityFromDiameter(flow, diameter, friction)
    return velocity
  }, [])

  // Helper function: Calculate velocity from friction (Imperial)
  const calculateVelocityFromFrictionImperial = React.useCallback((airQty: number, friction: number) => {
    const flow = airQty / 2.1188799727597
    let fr = friction
    fr *= 249.08890833333 / 30.48
    const diameter = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
    const velocity = 10.91 * Math.pow(fr, 0.54) * Math.pow(diameter, 0.67)
    return velocity * 196.8 // Convert to FPM
  }, [])

  // Helper function: Calculate friction from velocity (SI)
  const calculateFrictionFromVelocitySI = React.useCallback((airQty: number, velocity: number) => {
    const flow = airQty
    const diameter = calculateDiameterFromVelocity(flow, velocity)
    const friction = calculateFrictionFromVelocity(velocity, diameter)
    return friction
  }, [])

  // Helper function: Calculate friction from velocity (Imperial)
  const calculateFrictionFromVelocityImperial = React.useCallback((airQty: number, velocity: number, roughness: number = 0.9) => {
    const frictionLossCalc = calculateFrictionLoss(airQty, velocity, roughness)
    return frictionLossCalc
  }, [])

  // Auto-calculation functions - now using the same formulas as handleMainCalculation
  const autoCalculateFromFriction = React.useCallback((frictionValue: string, forceCalculate: boolean = false) => {
    if (!frictionValue || frictionValue === "" || !selectedDuct.airQuantity) return

    const airQty = parseFloat(selectedDuct.airQuantity)
    const friction = parseFloat(frictionValue)
    if (isNaN(airQty) || isNaN(friction) || airQty <= 0 || friction <= 0) return

    // Don't calculate if lastChangedInput is 'velocity' (user is actively changing velocity) unless forced
    if (!forceCalculate && lastChangedInput === 'velocity') return

    setIsAutoCalculating(true)

    try {
      if (unit === Unit.SI) {
        // SI calculations - using same formula as handleCalculations
        const velocity = calculateVelocityFromFrictionSI(airQty, friction)
        setSelectedDuct((prev: any) => ({
          ...prev,
          velocity: formatVelocity(velocity).toString()
        }))
      } else {
        // Imperial calculations - using same formula as handleImperialCalculation
        const velocity = calculateVelocityFromFrictionImperial(airQty, friction)
        setSelectedDuct((prev: any) => ({
          ...prev,
          velocity: formatVelocity(Math.round(velocity))
        }))
      }
    } catch (error) {
      console.error("Auto-calculation from friction error:", error)
    } finally {
      // Hide indicator after a short delay
      setTimeout(() => setIsAutoCalculating(false), 500)
    }
  }, [selectedDuct.airQuantity, lastChangedInput, unit, formatVelocity, calculateVelocityFromFrictionSI, calculateVelocityFromFrictionImperial])

  const autoCalculateFromVelocity = React.useCallback((velocityValue: string, forceCalculate: boolean = false) => {
    if (!velocityValue || velocityValue === "" || !selectedDuct.airQuantity) return

    const airQty = parseFloat(selectedDuct.airQuantity)
    const velocity = parseFloat(velocityValue)

    if (isNaN(airQty) || isNaN(velocity) || airQty <= 0 || velocity <= 0) return

    // Don't calculate if lastChangedInput is 'frictionLoss' (user is actively changing friction) unless forced
    if (!forceCalculate && lastChangedInput === 'frictionLoss') return

    setIsAutoCalculating(true)

    try {
      if (unit === Unit.SI) {
        // SI calculations - using same formula as handleCalculations
        const friction = calculateFrictionFromVelocitySI(airQty, velocity)

        setSelectedDuct((prev: any) => ({
          ...prev,
          frictionLoss: formatFrictionLoss(friction)
        }))
      } else {
        // Imperial calculations - using same formula as handleImperialCalculation
        const roughness = 0.9
        const friction = calculateFrictionFromVelocityImperial(airQty, velocity, roughness)

        setSelectedDuct((prev: any) => ({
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
  }, [selectedDuct.airQuantity, lastChangedInput, unit, formatVelocity, calculateFrictionFromVelocitySI, calculateFrictionFromVelocityImperial, formatFrictionLoss])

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
      },
      length: {
        min: 0,
        max: 500,
        step: 0.1,
        default: 0,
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
      },
      length: {
        min: 0,
        max: 1640,
        step: 1,
        default: 0,
      }
    }
  }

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

  // Helper functions for slider value management
  const getSliderValue = (field: keyof UnitSliderConfigs, currentValue?: string | number): number => {
    const config = sliderConfigs[unit][field]
    if (!currentValue || currentValue === "" || isNaN(Number(currentValue))) {
      return config.default
    }
    const numValue = Number(currentValue)
    // Ensure value is within bounds
    return Math.max(config.min, Math.min(config.max, numValue))
  }

  const handleLengthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSelectedDuct((prev: any) => ({ ...prev, length: value }))
    const updateDuct = (ducts: any[]): any[] =>
      ducts.map((duct: any) => {
        if (duct.id === selectedDuct?.id) {
          return { ...duct, length: value }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    setDucts(updateDuct(ducts))
  }

  // Debounced slider change handler to prevent hanging
  const [sliderTimeouts, setSliderTimeouts] = useState<Record<string, NodeJS.Timeout>>({})

  const handleSliderChange = (field: keyof UnitSliderConfigs, value: number) => {
    const config = sliderConfigs[unit][field]
    // Round to appropriate precision based on step
    const precision = config.step < 1 ? 2 : 0
    const roundedValue = Number(value.toFixed(precision))

    console.log("roundedValue", roundedValue, "1129");

    // Clear existing timeout for this field
    if (sliderTimeouts[field]) {
      clearTimeout(sliderTimeouts[field])
    }

    // Immediate UI update for smooth slider movement
    setSelectedDuct((prev: any) => ({
      ...prev,
      [field]: roundedValue.toString()
    }))

    // Debounced update for heavy operations
    const newTimeout = setTimeout(() => {
      switch (field) {
        case 'frictionLoss':
          handleFrictionLossChange({ target: { value: roundedValue.toString() } })
          break
        case 'velocity':
          handleVelocityChange({ target: { value: roundedValue.toString() } })
          break
        case 'height':
          handleHeightChange({ target: { name: 'height', value: roundedValue } })
          break
        case 'width':
          handleWidthChange({ target: { name: 'width', value: roundedValue } })
          break
        case 'length':
          handleLengthChange({ target: { value: roundedValue.toString() } } as React.ChangeEvent<HTMLInputElement>)
          break
      }
    }, 100) // 100ms debounce

    setSliderTimeouts(prev => ({
      ...prev,
      [field]: newTimeout
    }))
  }

  // Fetch project unit system when projectId is present
  useEffect(() => {
    if (!hasProjectId) return
    api.get(`/api/projects/${projectId}`)
      .then((res) => {
        const data = res.data
        if (data.success && data.data?.unitSystem) {
          setProjectUnitSystem(data.data.unitSystem)
        }
      })
      .catch(() => { /* ignore, will fall back to company */ })
      .finally(() => setProjectUnitFetchDone(true))
  }, [projectId, hasProjectId])

  // Set default unit system: project → company → location
  useEffect(() => {
    // Wait for preferences to load before setting unit
    if (preferencesLoading) return

    const setDefaultUnit = async () => {
      // 1. Project unit system takes highest priority
      if (projectUnitSystem) {
        setUnit(projectUnitSystem === 'SI' ? Unit.SI : Unit.IMPERIAL)
        return
      }
      // 2. Fall back to company unit system
      if (hasCompanyUnitSystem) {
        const unitSystem = getUnitSystem(preferences?.unitSystem || null, null)
        setUnit(unitSystem === UnitSystem.SI ? Unit.SI : Unit.IMPERIAL)
        return
      }
      // 3. Fall back to location-based detection
      try {
        const defaultUnit = await getDefaultUnitSystem()
        setUnit(defaultUnit === 'IMPERIAL' ? Unit.IMPERIAL : Unit.SI)
      } catch (error) {
        console.warn('Could not detect location, using SI as default:', error)
        setUnit(Unit.SI)
      }
    }

    setDefaultUnit()
  }, [preferencesLoading, hasCompanyUnitSystem, preferences?.unitSystem, projectUnitSystem])

  // Apply raw loaded ducts once the project unit system is resolved.
  // Converts savedUnit → project unit if they differ, then sets ducts into state.
  useEffect(() => {
    if (!rawLoadedData) return
    if (!projectUnitFetchDone) return // Wait for project unit API to complete

    const { ducts: rawDucts, savedUnit } = rawLoadedData

    // Determine the resolved target unit: project > company > location (already in `unit` state
    // by the time projectUnitFetchDone becomes true, but use projectUnitSystem directly to be safe)
    const targetUnit = projectUnitSystem
      ? (projectUnitSystem === 'SI' ? Unit.SI : Unit.IMPERIAL)
      : unit  // fallback: company/location unit already set in `unit`

    // Sync unit state to match (handles the case where setDefaultUnit hasn't run yet)
    setUnit(targetUnit)

    // Convert values if saved unit differs from target unit
    let finalDucts = rawDucts
    if (savedUnit !== targetUnit) {
      finalDucts = convertDuctTree(rawDucts, savedUnit, targetUnit)
    }

    setDucts(finalDucts)
    if (finalDucts.length > 0) {
      const firstDuct = { ...finalDucts[0], lockStatus: false }
      setSelectedDuct(firstDuct)
      setSelected({ element: firstDuct })
    }

    setRawLoadedData(null) // Done — clear raw data
  }, [rawLoadedData, projectUnitFetchDone, projectUnitSystem])

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(sliderTimeouts).forEach(timeout => {
        if (timeout) clearTimeout(timeout)
      })
    }
  }, [sliderTimeouts])

  // Fetch project data
  useEffect(() => {
    if (hasProjectId) {
      fetchProjectData()
    }
  }, [hasProjectId])

  const fetchProjectData = async () => {
    try {
      setLoading(true)
      const response = await api.get(`/api/operations/duct-projects/${projectId}`)
      const result = response.data;
      if (result.success && result.data) {
        setDuctProject(result.data)
        // Load existing calculations if any
        const calcResponse = await api.get(`/api/calculations/${result.data.id}`)
        const calcResult = calcResponse.data

        if (calcResult.success && calcResult.data) {
          // Determine what unit the saved data is in
          const savedUnit = calcResult.data.unit === "Imperial" ? Unit.IMPERIAL : Unit.SI

          const defaultHeight = DEFAULT_VALUES[savedUnit === Unit.SI ? "SI" : "IMPERIAL"].height

          // Fix any ducts that have wrong height due to old bug
          const fixDuctHeight = (ducts: any[]): any[] =>
            ducts.map((d: any) => ({
              ...d,
              height: (!d.height || d.height === 0 ||
                (savedUnit === Unit.SI && d.height < 50) ||
                (savedUnit === Unit.IMPERIAL && d.height > 100))
                ? defaultHeight
                : d.height,
              children: d.children ? fixDuctHeight(d.children) : [],
            }))

          const fixedDucts = fixDuctHeight(calcResult.data.ductData || [])

          // Store raw data — the apply effect will convert to project unit once it resolves
          setRawLoadedData({ ducts: fixedDucts, savedUnit })
        }
      } else {
        toast.error("Failed to fetch project data")
        router.push('/premium-calculator')
      }
    } catch (error) {
      console.error("Error fetching project:", error)
      toast.error("Failed to fetch project data")
    } finally {
      setLoading(false)
    }
  }

  // Initialize default duct
  useEffect(() => {
    const defaultHeight = DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height
    if (ducts.length === 0) {
      const newDuct = {
        id: uuidv4(),
        name: "Main-Duct-1",
        airQuantity: "",
        frictionLoss: "",
        velocity: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false,
        diaMeter: "",
        width: "",
        height: defaultHeight,
        flowArea: "",
        widthStatus: true,
        width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
        ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
        lockStatus: false,
        remark: "",
        parentDuctName: "Main-Duct-1",
        childDuctName: "Main-Duct-1",
        children: [],
        length: "",
      }
      setDucts([newDuct])
      setSelectedDuct(newDuct)
      setSelected({ element: newDuct })
    } else {
      // When unit changes, reset height on the selected duct if it hasn't been calculated yet
      if (!selectedDuct?.diaMeter) {
        const updatedDuct = { ...selectedDuct, height: defaultHeight }
        setSelectedDuct(updatedDuct)
        const updatedDucts = ducts.map((d: any) =>
          d.id === selectedDuct?.id ? { ...d, height: defaultHeight } : d
        )
        setDucts(updatedDucts)
      }
    }
  }, [unit])

  // Auto-select first duct when ducts are loaded and no duct is selected
  useEffect(() => {
    if (ducts.length > 0 && !selectedDuct?.id) {
      const firstDuct = ducts[0]
      setSelectedDuct(firstDuct)
      setSelected({ element: firstDuct })
    }
  }, [ducts, selectedDuct?.id])

  // Validation functions
  const validateInputs = (): ValidationErrors => {
    const errors: ValidationErrors = {}

    // Air quantity validation
    if (!selectedDuct.airQuantity || (typeof selectedDuct.airQuantity === 'string' && selectedDuct.airQuantity.trim() === "") || selectedDuct.airQuantity === "") {
      errors.airQuantity = "Air quantity is required"
    } else {
      const airQty = parseFloat(selectedDuct.airQuantity.toString())
      if (isNaN(airQty)) {
        errors.airQuantity = "Air quantity must be a valid number"
      } else if (!validateAirQuantity(airQty, unit)) {
        errors.airQuantity = "Air quantity must be between 1 and 1000000"
      } else if (selectedDuct.id) {
        // Check if this is a parent with children
        const hasChildren = selectedDuct?.children && selectedDuct.children.length > 0

        if (hasChildren) {
          // Validate that new parent air quantity is not less than children total
          const childrenTotal = calculateChildrenTotalAirQuantity(selectedDuct)
          if (airQty < childrenTotal) {
            errors.airQuantity = `Parent air quantity (${airQty.toFixed(2)}) cannot be less than branch total (${childrenTotal.toFixed(2)}). Reduce branch air quantities or increase parent to ≥ ${childrenTotal.toFixed(2)}`
          }
        }

        // Validate air quantity against parent if it's a child branch
        const validation = validateChildAirQuantityAgainstParent(
          selectedDuct.id,
          airQty,
          ducts
        )
        if (!validation.valid) {
          errors.airQuantity = validation.message
        }
      }
    }

    // Friction loss and velocity validation
    const hasFriction = selectedDuct.frictionLoss && (typeof selectedDuct.frictionLoss === 'string' ? selectedDuct.frictionLoss.trim() !== "" : selectedDuct.frictionLoss !== "")
    const hasVelocity = selectedDuct.velocity && (typeof selectedDuct.velocity === 'string' ? selectedDuct.velocity.trim() !== "" : selectedDuct.velocity !== "")

    if (!selectedDuct.lockStatus) {
      if (!hasCalculated) {
        if (!hasFriction && !hasVelocity) {
          errors.general = "Please provide either friction loss or velocity"
        }
      }

      // Friction loss validation
      if (hasFriction) {
        const friction = parseFloat(selectedDuct.frictionLoss.toString())
        if (isNaN(friction)) {
          errors.frictionLoss = "Friction loss must be a valid number"
        } else if (friction <= 0) {
          errors.frictionLoss = "Friction loss must be greater than 0"
        } else if (!validateFrictionLoss(friction, unit)) {
          errors.frictionLoss = unit === Unit.SI
            ? "Friction loss must be between 0.1 and 80.0 Pa/m"
            : "Friction loss must be between 0.01 and 10.00 IN/100FT"
        }
      }

      // Velocity validation
      if (hasVelocity) {
        const velocity = parseFloat(selectedDuct.velocity.toString())
        if (isNaN(velocity)) {
          errors.velocity = "Velocity must be a valid number"
        } else if (velocity <= 0) {
          errors.velocity = "Velocity must be greater than 0"
        } else if (!validateVelocity(velocity, unit)) {
          errors.velocity = unit === Unit.SI
            ? "Velocity must be between 1.5 and 60.0 m/s"
            : "Velocity must be between 300 and 12000 FPM"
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
      if (!selectedDuct.width || (typeof selectedDuct.width === 'string' && selectedDuct.width.trim() === "") || selectedDuct.width === "") {
        errors.width = "Width is required when duct size is locked"
      } else {
        const width = parseFloat(selectedDuct.width.toString())
        if (isNaN(width) || width <= 0) {
          errors.width = "Width must be a valid positive number"
        }
      }
    }

    return errors
  }


  const handleMainCalculation = () => {
    setIsCalculating(true)

    // Clear previous validation errors
    setValidationErrors({})

    // Validate inputs
    const errors = validateInputs()
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      setIsCalculating(false)

      // Show the first error as a toast
      const firstError = Object.values(errors)[0]
      if (firstError) {
        toast.error(firstError)
      }
      return
    }

    try {
      setLoading(true)
      if (unit === Unit.SI) {
        handleCalculations()
      } else {
        handleImperialCalculation()
      }
      setLoading(false)
      setIsCalculating(false)
      setHasCalculated(true);
      toast.success("Calculation completed successfully!")
    } catch (e) {
      console.error("Calculation error:", e)
      toast.error("Calculation failed")
      setLoading(false)
      setIsCalculating(false)
    }
  }


  const handleCalculations = () => {
    const { name, airQuantity, lockStatus, frictionLoss, velocity, height } = selectedDuct || {}
    let selectedDuct2 = { ...selectedDuct }

    if (frictionLoss && !validateFrictionLoss(parseFloat(frictionLoss.toString()), unit) && !lockStatus) {
      toast.error("Please enter valid friction loss range.")
      return
    }

    if (velocity && !validateVelocity(parseFloat(velocity.toString()), unit) && !lockStatus) {
      toast.error("Please enter valid velocity range.")
      return
    }

    const flow = parseFloat(airQuantity.toString())
    let dia = 0, fr = 0, velo = 0

    if (!lockStatus) {
      // Use lastChangedInput to determine which calculation to prioritize
      if (lastChangedInput === 'frictionLoss' && frictionLoss) {
        fr = parseFloat(frictionLoss.toString())
        // Use the same helper function as auto-calculate
        velo = calculateVelocityFromFrictionSI(flow, fr)
        // Calculate diameter for dimension calculations
        dia = calculateDiameterFromFriction(flow, fr)
      } else if (lastChangedInput === 'velocity' && velocity) {
        velo = parseFloat(velocity.toString())
        fr = calculateFrictionFromVelocitySI(flow, velo)
        // Calculate diameter for dimension calculations
        dia = calculateDiameterFromVelocity(flow, velo)
      } else if (frictionLoss) {
        // Fallback to friction loss if no lastChangedInput or velocity not available
        fr = parseFloat(frictionLoss.toString())
        velo = calculateVelocityFromFrictionSI(flow, fr)
        dia = calculateDiameterFromFriction(flow, fr)
      } else if (velocity) {
        // Fallback to velocity if no lastChangedInput or friction loss not available
        velo = parseFloat(velocity.toString())
        fr = calculateFrictionFromVelocitySI(flow, velo)
        dia = calculateDiameterFromVelocity(flow, velo)
      }

      const r = 50
      const w = calculateDuctWidth(dia, parseFloat(height.toString()), r)


      selectedDuct2 = {
        ...selectedDuct2,
        width: w.toString(),
        diaMeter: Math.round(dia * 1000).toString(),
        velocity: velo ? formatVelocity(velo) : "",
        frictionLoss: typeof fr === "number" ? formatFrictionLoss(fr) : fr,
        flowArea: flow > 0 && velo > 0 ? (flow / 1000 / velo).toFixed(2) : null,
      }

      // Calculate possible sizing options
      for (let i = 1; i <= 6; i++) {
        const hi = [250, 300, 350, 400, 500, 600][i - 1]
        const wi = calculateDuctWidth(dia, hi, r)
        selectedDuct2[`width${i}`] = wi.toString()
        selectedDuct2[`ratio${i}`] = calculateAspectRatio(wi, hi)
      }
    }

    selectedDuct2.frictioninputStatus = selectedDuct.frictioninputStatus
    selectedDuct2.frictionStatus = selectedDuct.frictionStatus

    const updatedDucts = updateDuctList(ducts, selectedDuct2)
    setDucts(updatedDucts)
    setSelectedDuct(selectedDuct2)
  }

  const handleImperialCalculation = () => {
    const { name, airQuantity, frictionLoss, velocity, height, lockStatus } = selectedDuct || {}
    let selectedDuct2 = { ...selectedDuct }
    let roughness = DEFAULT_VALUES["IMPERIAL"].roughness

    if (frictionLoss && !validateFrictionLoss(parseFloat(frictionLoss.toString()), unit) && !lockStatus) {
      toast.error("Please enter valid friction loss range.")
      return
    }

    if (velocity && !validateVelocity(parseFloat(velocity.toString()), unit) && !lockStatus) {
      toast.error("Please enter valid velocity range.")
      return
    }

    // Use lastChangedInput to determine which calculation to prioritize
    if (lastChangedInput === 'velocity' && velocity) {
      const flow = parseFloat(airQuantity.toString()) / 2.1188799
      const FlowArea = calculateImperialFlowAreaFromDuct(selectedDuct)
      const RoundDuctDiameter = CalcualteImperialDuctDiameter(FlowArea)
      // Use the same helper function as auto-calculate
      const frictionLossCalc = calculateFrictionFromVelocityImperial(parseFloat(airQuantity.toString()), parseFloat(velocity.toString()), roughness)
      let h = parseFloat(height.toString())
      h *= 25.4
      const area = flow / 1000 / (parseFloat(velocity.toString()) / 196.8)
      const dia = Math.pow((area * 4) / Math.PI, 0.5)

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: RoundDuctDiameter.toString(),
        frictionLoss: formatFrictionLoss(frictionLossCalc),
        flowArea: FlowArea.toString(),
      }

      // Calculate possible sizing options for Imperial
      for (let i = 0; i < 6; i++) {
        selectedDuct2[`h${i + 1}`] = (12 + i * 2) * 25.4
        selectedDuct2[`width${i + 1}`] = getwidthImperial(dia, selectedDuct2[`h${i + 1}`]).toString()
        selectedDuct2[`ratio${i + 1}`] = calculateAspectRatio(Number(selectedDuct2[`width${i + 1}`]), 12 + i * 2)
      }
    } else if (lastChangedInput === 'frictionLoss' && frictionLoss) {
      const flow = parseFloat(airQuantity.toString()) / 2.1188799727597
      let h = parseFloat(height.toString()) * 25.4
      let fr = parseFloat(frictionLoss.toString())
      fr *= 249.08890833333 / 30.48
      const dia = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
      // Use the same helper function as auto-calculate
      const velo = calculateVelocityFromFrictionImperial(parseFloat(airQuantity.toString()), parseFloat(frictionLoss.toString()))
      const area = (Math.PI * Math.pow(dia, 2)) / 4

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: Math.round(dia / 0.0254).toString(),
        velocity: formatVelocity(Math.round(velo)),
        flowArea: (area / (0.0254 * 0.0254)).toFixed(1),
      }

      // Calculate possible sizing options for Imperial
      for (let i = 0; i < 6; i++) {
        selectedDuct2[`h${i + 1}`] = (12 + i * 2) * 25.4
        selectedDuct2[`width${i + 1}`] = getwidthImperial(dia, selectedDuct2[`h${i + 1}`]).toString()
        selectedDuct2[`ratio${i + 1}`] = calculateAspectRatio(Number(selectedDuct2[`width${i + 1}`]), 12 + i * 2)
      }
    } else if (velocity) {
      // Fallback to velocity if no lastChangedInput or friction loss not available
      const flow = parseFloat(airQuantity.toString()) / 2.1188799
      const FlowArea = calculateImperialFlowAreaFromDuct(selectedDuct)
      const RoundDuctDiameter = CalcualteImperialDuctDiameter(FlowArea)
      // Use the same helper function as auto-calculate
      const frictionLossCalc = calculateFrictionFromVelocityImperial(parseFloat(airQuantity.toString()), parseFloat(velocity.toString()), roughness)
      let h = parseFloat(height.toString())
      h *= 25.4
      const area = flow / 1000 / (parseFloat(velocity.toString()) / 196.8)
      const dia = Math.pow((area * 4) / Math.PI, 0.5)

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: RoundDuctDiameter.toString(),
        frictionLoss: formatFrictionLoss(frictionLossCalc),
        flowArea: FlowArea.toString(),
      }

      // Calculate possible sizing options for Imperial
      for (let i = 0; i < 6; i++) {
        selectedDuct2[`h${i + 1}`] = (12 + i * 2) * 25.4
        selectedDuct2[`width${i + 1}`] = getwidthImperial(dia, selectedDuct2[`h${i + 1}`]).toString()
        selectedDuct2[`ratio${i + 1}`] = calculateAspectRatio(Number(selectedDuct2[`width${i + 1}`]), 12 + i * 2)
      }
    } else if (frictionLoss) {
      // Fallback to friction loss if no lastChangedInput or velocity not available
      const flow = parseFloat(airQuantity.toString()) / 2.1188799727597
      let h = parseFloat(height.toString()) * 25.4
      let fr = parseFloat(frictionLoss.toString())
      fr *= 249.08890833333 / 30.48
      const dia = 0.0344198 * Math.pow(0.9 / fr, 1 / 4.86) * Math.pow(flow, 1.82 / 4.86)
      // Use the same helper function as auto-calculate
      const velo = calculateVelocityFromFrictionImperial(parseFloat(airQuantity.toString()), parseFloat(frictionLoss.toString()))
      const area = (Math.PI * Math.pow(dia, 2)) / 4

      selectedDuct2 = {
        ...selectedDuct2,
        width: getwidthImperial(dia, h).toString(),
        diaMeter: Math.round(dia / 0.0254).toString(),
        velocity: formatVelocity(Math.round(velo)),
        flowArea: (area / (0.0254 * 0.0254)).toFixed(1),
      }

      // Calculate possible sizing options for Imperial
      for (let i = 0; i < 6; i++) {
        selectedDuct2[`h${i + 1}`] = (12 + i * 2) * 25.4
        selectedDuct2[`width${i + 1}`] = getwidthImperial(dia, selectedDuct2[`h${i + 1}`]).toString()
        selectedDuct2[`ratio${i + 1}`] = calculateAspectRatio(Number(selectedDuct2[`width${i + 1}`]), 12 + i * 2)
      }
    }

    selectedDuct2.frictioninputStatus = selectedDuct.frictioninputStatus || false
    selectedDuct2.frictionStatus = selectedDuct.frictioninputStatus
    selectedDuct2.velocityinputStatus = !selectedDuct.frictioninputStatus
    selectedDuct2.velocityStatus = !selectedDuct.frictioninputStatus

    const updatedDucts = updateDuctList(ducts, selectedDuct2)
    setDucts(updatedDucts)
    setSelectedDuct(selectedDuct2)
  }







  const updateDuctList = (ducts: any[], selectedDuct2: any): any[] => {
    return ducts.map((duct: any) => {
      if (duct.id === selectedDuct2.id) {
        return { ...duct, ...selectedDuct2 }
      } else if (duct.children && duct.children.length > 0) {
        return { ...duct, children: updateDuctList(duct.children, selectedDuct2) }
      }
      return duct
    })
  }

  // Event handlers
  const handleSelected = (selectedNode: any) => {
    const foundRecords = ducts.find((item) => item.id === selectedNode?.element?.id)
    const selectedBranch = findRecord(selectedNode.element.id, ducts)

    if (foundRecords) {
      setSelectedDuct({ ...foundRecords, lockStatus: false })
    } else {
      setSelectedDuct(selectedBranch)
    }
    setSelected(selectedNode)
  }

  const handleFrictionLossChange = (event: any) => {
    const rawValue = event.target.value
    const newValue = rawValue === "" ? "" : rawValue;



    if (newValue === "") {
      setSelectedDuct((prevState: any) => ({
        ...prevState,
        frictionLoss: "",
        velocityStatus: false,
        velocityinputStatus: false,
        frictionStatus: false,
        frictioninputStatus: false
      }))

      // Clear validation errors
      setValidationErrors(prev => ({
        ...prev,
        frictionLoss: undefined,
        velocity: undefined,
        general: undefined
      }))

      // Update ducts array
      const updatedDucts = updateDuctList(ducts, {
        ...selectedDuct,
        frictionLoss: "",
        velocityStatus: false,
        velocityinputStatus: false,
        frictionStatus: false,
        frictioninputStatus: false
      })
      setDucts(updatedDucts)
      // If user cleared friction, do not override lastChanged if velocity remains
      if (!selectedDuct.velocity) {
        setLastChangedInput(null)
      }
      return
    }



    // Track that friction loss was changed last
    setLastChangedInput("frictionLoss")

    setSelectedDuct((prevSelectedDuct: any) => ({
      ...prevSelectedDuct,
      frictionLoss: newValue,
      velocity: newValue ? prevSelectedDuct.velocity : prevSelectedDuct.velocity,
      velocityStatus: !!newValue,
      velocityinputStatus: !!newValue,
      frictionStatus: false,
      frictioninputStatus: false,
    }))

    // Auto-calculate velocity from friction loss (with delay to avoid race conditions)
    if (newValue && newValue !== "" && selectedDuct.airQuantity) {
      setTimeout(() => {
        autoCalculateFromFriction(newValue, true)
      }, 0)
    }

    // Clear validation errors
    setValidationErrors(prev => ({
      ...prev,
      frictionLoss: undefined,
      velocity: undefined,
      general: undefined
    }))

    // Update ducts array
    const updatedDucts = updateDuctList(ducts, {
      ...selectedDuct,
      frictionLoss: newValue,
      velocity: newValue ? "" : selectedDuct.velocity,
    })
    setDucts(updatedDucts)
  }

  const handleVelocityChange = (event: any) => {
    const rawValue = event.target.value
    const newValue = rawValue === "" ? "" : rawValue

    if (newValue === "") {
      setSelectedDuct((prevState: any) => ({
        ...prevState,
        velocity: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false
      }))

      // Clear validation errors
      setValidationErrors(prev => ({
        ...prev,
        velocity: undefined,
        frictionLoss: undefined,
        general: undefined
      }))

      // Update ducts array
      const updatedDucts = updateDuctList(ducts, {
        ...selectedDuct,
        velocity: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false
      })
      setDucts(updatedDucts)
      // If user cleared velocity, do not override lastChanged if friction remains
      if (!selectedDuct.frictionLoss) {
        setLastChangedInput(null)
      }
      return
    }



    // Track that velocity was changed last
    setLastChangedInput("velocity")

    setSelectedDuct((prevSelectedDuct: any) => ({
      ...prevSelectedDuct,
      velocity: newValue,
      frictionLoss: newValue ? prevSelectedDuct.frictionLoss : prevSelectedDuct.frictionLoss,
      frictionStatus: !!newValue,
      frictioninputStatus: !!newValue,
      velocityinputStatus: false,
      velocityStatus: false,
    }))

    // Auto-calculate friction loss from velocity (with delay to avoid race conditions)
    if (newValue && newValue !== "" && selectedDuct.airQuantity) {
      setTimeout(() => {
        autoCalculateFromVelocity(newValue, true)
      }, 0)
    }

    // Clear validation errors
    setValidationErrors(prev => ({
      ...prev,
      velocity: undefined,
      frictionLoss: undefined,
      general: undefined
    }))

    // Update ducts array
    const updatedDucts = updateDuctList(ducts, {
      ...selectedDuct,
      velocity: newValue,
      frictionLoss: newValue ? "" : selectedDuct.frictionLoss,
    })
    setDucts(updatedDucts)
  }

  const handleHeightChange = (e: any) => {
    const { name, value } = e.target

    if (value !== "" && !validateHeight(parseFloat(value), unit)) {
      return
    }

    if (selectedDuct?.width === 0 || selectedDuct?.width === "0.00") {
      toast.error("Width cannot be zero.")
      return
    }

    let updatedWidth = selectedDuct.width
    if (selectedDuct.lockStatus === true) {
      if (unit === Unit.SI) {
        handleCalculationforHeight(e.target)
      } else if (unit === Unit.IMPERIAL) {
        imperialSliderCalculation(e.target)
      }
    } else {
      if (unit === Unit.SI) {
        updatedWidth = calculateDuctWidth(parseFloat(selectedDuct.diaMeter.toString()) / 1000, parseFloat(value), 50)
      } else if (unit === Unit.IMPERIAL) {
        updatedWidth = getWidthWithHeightInImperial(parseFloat(value), selectedDuct.airQuantity, selectedDuct.velocity, selectedDuct.width)
      }

      const payload = {
        ...selectedDuct,
        [name]: value,
        width: updatedWidth !== undefined ? updatedWidth.toString() : selectedDuct.width,
        velocityStatus: true,
      }
      setSelectedDuct(payload)
    }

    const updateDuct = (ducts: any[]): any[] => {
      return ducts.map((duct: any) => {
        if (duct.name === selected?.element?.name) {
          return {
            ...duct,
            [name]: value,
            width: updatedWidth !== undefined ? updatedWidth.toString() : selectedDuct.width,
            velocityStatus: true,
          }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    }

    const updatedDucts = updateDuct(ducts)
    setDucts(updatedDucts)
  }

  const handleWidthChange = (e: any) => {
    const { name, value } = e.target

    if (value !== "" && !validateHeight(parseFloat(value), unit)) { // Using height validation for width range
      return
    }

    if (selectedDuct?.height === 0 || selectedDuct?.height === " ") {
      toast.error("Height cannot be zero.")
      return
    }

    if (selectedDuct.lockStatus === true) {
      if (unit === Unit.SI) {
        handleCalculationforHeight(e.target)
      } else if (unit === Unit.IMPERIAL) {
        imperialSliderCalculation(e.target)
      }
    }

    const updateDuct = (ducts: any[]): any[] => {
      return ducts.map((duct: any) => {
        if (duct.name === selected?.element?.name) {
          return { ...duct, [name]: value, velocityStatus: true }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    }

    const updatedDucts = updateDuct(ducts)
    setDucts(updatedDucts)
  }

  const handleCalculationforHeight = (e: any) => {
    try {
      const { airQuantity, height, width } = selectedDuct

      if (!airQuantity || isNaN(parseFloat(airQuantity.toString()))) {
        toast.error("Please enter air quantity between 1 to 1000000.")
        return
      }

      const airQtyValue = parseFloat(airQuantity.toString())
      if (airQtyValue <= 0 || airQtyValue > 1000000) {
        toast.error("Please enter air quantity between 1 to 1000000.")
        return
      }

      const inputValue = parseFloat(e.value)
      const newHeight = e.name === "height" ? inputValue : height
      const newWidth = e.name === "width" ? inputValue : width

      const diameter = calculateDiameter(parseFloat(newWidth.toString()), parseFloat(newHeight.toString()))
      const velocity = calculateVelocity(parseFloat(airQuantity.toString()), diameter)
      const frictionLoss = calculateFrictionLossByAirAndDia(airQuantity, diameter)
      const flowArea = calculateFlowArea(airQuantity, velocity)

      setSelectedDuct({
        ...selectedDuct,
        width: newWidth.toString(),
        height: newHeight,
        diaMeter: diameter.toFixed(),
        frictionLoss: frictionLoss.toFixed(1),
        velocity: velocity.toFixed(1),
        flowArea: flowArea
      })
    } catch (error) {
      console.error("Error in calculations:", error)
    }
  }

  const imperialSliderCalculation = (e: any) => {
    let { height, width, airQuantity } = selectedDuct
    const inputHeight = e.name === "height" ? e.value : height
    const inputWidth = e.name === "width" ? e.value : width
    let w, h, dia, fr, velo, area, flow

    w = inputWidth
    h = inputHeight
    flow = airQuantity / 2.1188799727597
    w *= 25.4
    h *= 25.4
    dia = 1.3 * Math.pow(w * h, 0.625) / Math.pow(w + h, 0.25)
    fr = 0.9 * Math.pow(0.0344198, 4.86) * Math.pow(flow, 1.82) / Math.pow(dia / 1000, 4.86)
    velo = 10.91 * Math.pow(fr, 0.54) * Math.pow(dia / 1000, 0.67)
    area = (Math.PI * Math.pow((dia / 1000), 2) / 4)

    setSelectedDuct({
      ...selectedDuct,
      diaMeter: Math.round(dia / 25.4).toString(),
      frictionLoss: (fr * 0.0040146307866177 * 30.48).toFixed(2),
      velocity: Math.round(velo * 196.8).toString(),
      flowArea: (area / (0.0254 * 0.0254)).toFixed(2),
      height: inputHeight,
      width: inputWidth.toString()
    })
  }

  const getWidthWithHeightInImperial = (h: number, air: number, velo: number, width: number) => {
    if (!air || !velo || !width || !h) {
      return
    }
    let flow = air / 2.1188799
    let area = flow / 1000 / (velo / 196.8)
    let dia = Math.pow((area * 4) / Math.PI, 0.5)
    h = h * 25.4
    width = getwidthImperial(dia, h)
    return width
  }

  const handleChangeValues = (e: any) => {
    const { name, value } = e.target

    // Clear validation errors when user starts typing
    if (validationErrors[name as keyof ValidationErrors]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: undefined,
        general: undefined
      }))
    }

    if (value === "") {
      setSelectedDuct((prevState: any) => ({ ...prevState, [name]: "" }))
      return
    }

    if (!isNaN(value) && value >= 0 && value <= 1000000) {
      const updateDuct = (ducts: any[]): any[] => {
        return ducts.map((duct: any) => {
          if (duct.name === selected?.element?.name) {
            return { ...duct, [name]: parseFloat(value) }
          } else if (duct.children && duct.children.length > 0) {
            return { ...duct, children: updateDuct(duct.children) }
          }
          return duct
        })
      }

      const updatedDucts = updateDuct(ducts)
      setDucts(updatedDucts)

      const payload = {
        ...selectedDuct,
        [name]: parseFloat(value),
        width: name === 'airQuantity' ? "" : selectedDuct.width,
      }
      setSelectedDuct(payload)
    }
  }

  const handleChangeValuesForRemarks = (e: any) => {
    const { name, value } = e.target
    const updateDuct = (ducts: any[]): any[] => {
      return ducts.map((duct: any) => {
        if (duct.name === selected?.element?.name) {
          return { ...duct, [name]: value }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    }

    const updatedDucts = updateDuct(ducts)
    setDucts(updatedDucts)

    const payload = { ...selectedDuct, [name]: value }
    setSelectedDuct(payload)
  }

  const handleDuctTreeName = (e: any) => {
    const { name, value } = e.target
    const ductName = value.length <= 50 ? value : value.slice(0, 50)

    const updateDuct = (ducts: any[]): any[] => {
      return ducts.map((duct: any) => {
        if (duct.id === selectedDuct?.id) {
          return { ...duct, [name]: ductName }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    }

    const updatedDucts = updateDuct(ducts)
    setDucts(updatedDucts)
    const payload = { ...selectedDuct, [name]: ductName }
    setSelectedDuct(payload)
  }

  const applyUnitChange = (newUnit: Unit) => {
    const fromUnit = unit
    // Convert entire duct tree
    const convertedDucts = convertDuctTree(ducts, fromUnit, newUnit)
    // Convert selected duct
    const convertedSelected = convertDuctValues(selectedDuct, fromUnit, newUnit)
    setDucts(convertedDucts)
    setSelectedDuct(convertedSelected)
    setUnit(newUnit)
    // Persist to project if one is open
    if (projectId) {
      api.post(`/api/projects/${projectId}`, { id: projectId, unitSystem: newUnit === Unit.SI ? "SI" : "Imperial" })
        .catch(() => { /* non-blocking */ })
    }
  }

  const handleUnitSystem = (value: string) => {
    const newUnit = value as Unit
    if (newUnit === unit) return
    // Check if any duct has data that would be affected
    const hasData = ducts.some((d: any) => d.airQuantity || d.frictionLoss || d.velocity)
    if (hasData) {
      setPendingUnit(newUnit)
      setShowUnitChangeConfirm(true)
    } else {
      applyUnitChange(newUnit)
    }
  }

  // Enhanced duct management functions
  const addMainDuct = (count: number = 1) => {
    const existingNumbers = ducts.map((duct) => {
      const match = duct?.parentDuctName?.match(/Main-Duct-(\d+)/)
      return match ? parseInt(match[1]) : 0
    })

    const maxNumber = Math.max(...existingNumbers)
    const newDucts = []

    for (let i = 0; i < count; i++) {
      const newKey = (maxNumber === -Infinity ? 1 : maxNumber + 1) + i

      const newNode = {
        id: uuidv4(),
        name: `Main-Duct-${newKey}`,
        airQuantity: "", // Start empty to test disabling logic
        frictionLoss: "",
        velocity: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false,
        diaMeter: "",
        width: "",
        height: DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height,
        flowArea: "",
        widthStatus: true,
        width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
        ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
        lockStatus: false,
        remark: "",
        parentDuctName: `Main-Duct-${newKey}`,
        childDuctName: `Main-Duct-${newKey}`,
        children: [],
        length: "",
      }
      newDucts.push(newNode)
    }

    setDucts([...ducts, ...newDucts])
    if (ducts.length === 0 && newDucts.length > 0) {
      setSelectedDuct(newDucts[0])
      setSelected({ element: newDucts[0] })
    }

    toast.success(`Added ${count} main duct${count > 1 ? 's' : ''}`)
  }

  const addBranchToDuct = (count: number = 1) => {
    if (!selected) {
      toast.error("Select a duct first to add branches.")
      return
    }

    const parentNode = findNode(ducts, selectedDuct?.id)
    if (!parentNode) {
      toast.error("Selected duct not found.")
      return
    }

    // Check if parent has air quantity set
    const parentAirQty = parseFloat(parentNode.airQuantity?.toString() || "0")
    if (!parentAirQty || isNaN(parentAirQty)) {
      toast.error(`Please set air quantity for "${parentNode.name}" first before adding branches.`)
      return
    }

    // Calculate current children total air quantity
    const existingChildrenTotal = calculateChildrenTotalAirQuantity(parentNode)

    // Check if adding more branches would exceed parent's air quantity
    // The validation on individual branch air quantities will enforce the limit
    if (existingChildrenTotal >= parentAirQty) {
      toast.error(`Cannot add more branches. Current branch total (${existingChildrenTotal.toFixed(2)}) already equals or exceeds parent "${parentNode.name}" air quantity (${parentAirQty.toFixed(2)}). Please reduce branch air quantities or increase parent air quantity.`)
      return
    }

    // Calculate remaining capacity and distribute it among new branches
    const remainingCapacity = parentAirQty - existingChildrenTotal
    const airQuantityPerBranch = parseFloat((remainingCapacity / count).toFixed(2))

    // Get inherited values from parent duct
    const inheritedValues = getInheritedValues(parentNode)

    let highestIndex = findHighestBranchIndex({ children: ducts }, 0)
    const newBranches = []

    for (let i = 0; i < count; i++) {
      const newIndex = highestIndex + 1 + i

      const newNode = {
        id: uuidv4(),
        name: `Branch-${newIndex}`,
        airQuantity: airQuantityPerBranch, // Set based on remaining capacity divided by count
        frictionLoss: inheritedValues.frictionLoss,
        velocity: inheritedValues.velocity,
        frictionStatus: inheritedValues.frictionStatus,
        frictioninputStatus: inheritedValues.frictioninputStatus,
        velocityStatus: inheritedValues.velocityStatus,
        velocityinputStatus: inheritedValues.velocityinputStatus,
        diaMeter: "",
        width: "",
        height: DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height,
        flowArea: "",
        widthStatus: true,
        width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
        ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
        lockStatus: false,
        remark: "",
        parentDuctName: parentNode?.name || parentNode?.parentDuctName,
        childDuctName: `Branch-${newIndex}`,
        children: [],
        length: "",
      }
      newBranches.push(newNode)
    }

    if (!parentNode.children) {
      parentNode.children = []
    }
    parentNode.children.push(...newBranches)

    // Ensure the parent node is expanded and the last added branch is selected
    try {
      const lastBranch = newBranches[newBranches.length - 1]
      setSelected({ element: lastBranch })
      setSelectedDuct(lastBranch)
      // Expand the newly updated parent in the UI by toggling expansion state
      setExpandedNodes((prev) => new Set(prev).add(parentNode.id))
    } catch { }

    setDucts([...ducts])
    toast.success(`Added ${count} branch${count > 1 ? 'es' : ''} to ${parentNode.name} (${airQuantityPerBranch.toFixed(2)} ${unit === Unit.SI ? 'L/S' : 'CFM'} per branch)`)
  }

  // Results Modal Functions
  const toggleResultExpansion = (ductId: string) => {
    const newExpanded = new Set(expandedResults)
    if (newExpanded.has(ductId)) {
      newExpanded.delete(ductId)
    } else {
      newExpanded.add(ductId)
    }
    setExpandedResults(newExpanded)
  }

  // Count total branches recursively
  const countTotalBranches = (node: any): number => {
    let count = 0
    if (node.children && node.children.length > 0) {
      count += node.children.length
      node.children.forEach((child: any) => {
        count += countTotalBranches(child)
      })
    }
    return count
  }

  // Recursive function to render nested rows
  const renderNestedRows = (node: any, level: number = 0, parentName: string = ''): React.JSX.Element[] => {
    // Safety check: return empty array if node is null or undefined
    if (!node) {
      return []
    }

    const rows: React.JSX.Element[] = []
    const isMainDuct = level === 0
    const hasChildren = node.children && node.children.length > 0
    const isExpanded = node.id ? expandedResults.has(node.id) : false
    const totalBranches = countTotalBranches(node)

    // Determine background color based on level
    const bgColor = isMainDuct ? 'bg-blue-500/10' : level === 1 ? 'bg-orange-500/10' : level === 2 ? 'bg-yellow-500/10' : 'bg-muted'
    const indicatorColor = isMainDuct ? 'bg-blue-500' : level === 1 ? 'bg-orange-500' : level === 2 ? 'bg-yellow-500' : 'bg-gray-500'
    const indicatorSize = isMainDuct ? 'w-3 h-3' : level === 1 ? 'w-2 h-2' : 'w-1.5 h-1.5'

    // Calculate padding based on level
    const paddingLeft = level * 16 // 16px per level

    // Main row for this node
    rows.push(
      <TableRow key={node.id || `node-${Math.random()}`} className={bgColor}>
        <TableCell className="font-medium flex items-center" style={{ paddingLeft: `${paddingLeft + 16}px` }}>
          <div className={`${indicatorSize} rounded ${indicatorColor} mr-2 flex-shrink-0`}></div>
          {node.name || `${isMainDuct ? 'Main' : 'Branch'}-${node.id ? node.id.slice(0, 4) : 'Unknown'}`}
          {!isMainDuct && parentName && (
            <span className="text-orange-400 ml-2" title="Inherited from parent">↓</span>
          )}
        </TableCell>
        <TableCell>{isMainDuct ? 'Main Duct' : `Branch L${level}`}</TableCell>
        <TableCell>{node.airQuantity || '-'} {node.airQuantity ? (unit === Unit.SI ? 'L/S' : 'CFM') : ''}</TableCell>
        <TableCell>{node.frictionLoss || '-'} {node.frictionLoss ? (unit === Unit.SI ? 'Pa/m' : 'in.w.g./100ft') : ''}</TableCell>
        <TableCell>{node.velocity || '-'} {node.velocity ? (unit === Unit.SI ? 'm/s' : 'FPM') : ''}</TableCell>
        <TableCell>{node.diaMeter || '-'} {node.diaMeter ? (unit === Unit.SI ? 'mm' : 'in') : ''}</TableCell>
        <TableCell>{node.width || '-'} {node.width ? (unit === Unit.SI ? 'mm' : 'in') : ''}</TableCell>
        <TableCell>{node.height || '-'} {node.height ? (unit === Unit.SI ? 'mm' : 'in') : ''}</TableCell>
        <TableCell>{node.flowArea || '-'} {node.flowArea ? (unit === Unit.SI ? 'm²' : 'ft²') : ''}</TableCell>
        <TableCell>
          {hasChildren ? (
            <Button
              onClick={() => node.id && toggleResultExpansion(node.id)}
              className="text-xs"
            >
              {isExpanded ? (
                <><EyeOff className="h-3 w-3 mr-1" />Hide</>
              ) : (
                <><Eye className="h-3 w-3 mr-1" />Show ({totalBranches})</>
              )}
            </Button>
          ) : (
            !isMainDuct && (
              <span className="text-xs text-muted-foreground">
                Parent: {parentName}
              </span>
            )
          )}
        </TableCell>
      </TableRow>
    )

    // Recursively render children if expanded
    if (isExpanded && hasChildren) {
      node.children.forEach((child: any) => {
        const childRows = renderNestedRows(child, level + 1, node.name)
        rows.push(...childRows)
      })
    }

    return rows
  }







  const exportResults = () => {
    const resultsData = generateResultsData()
    const csvContent = convertToCSV(resultsData)
    downloadCSV(csvContent, `${ductProject?.name || 'Duct'}_Results.csv`)
    toast.success('Results exported successfully!')
  }

  const generateResultsData = () => {
    const results: any[] = []

    const processNode = (node: any, level: number = 0, parentName: string = '') => {
      const prefix = '  '.repeat(level)
      results.push({
        level,
        name: `${prefix}${node.name}`,
        type: level === 0 ? 'Main Duct' : 'Branch',
        airQuantity: node.airQuantity || '-',
        frictionLoss: node.frictionLoss || '-',
        velocity: node.velocity || '-',
        diameter: node.diaMeter || '-',
        width: node.width || '-',
        height: node.height || '-',
        flowArea: node.flowArea || '-',
        remark: node.remark || '-',
        parent: parentName
      })

      if (node.children && node.children.length > 0) {
        node.children.forEach((child: any) => {
          processNode(child, level + 1, node.name)
        })
      }
    }

    ducts.forEach(duct => processNode(duct))
    return results
  }

  const convertToCSV = (data: any[]) => {
    const headers = [
      'Name', 'Type', 'Air Quantity', 'Friction Loss', 'Velocity',
      'Diameter', 'Width', 'Height', 'Flow Area', 'Remarks', 'Parent'
    ]

    const csvRows = [headers.join(',')]

    data.forEach(row => {
      const values = [
        `"${row.name}"`, row.type, row.airQuantity, row.frictionLoss,
        row.velocity, row.diameter, row.width, row.height,
        row.flowArea, `"${row.remark}"`, `"${row.parent}"`
      ]
      csvRows.push(values.join(','))
    })

    return csvRows.join('\n')
  }

  const downloadCSV = (csvContent: string, fileName: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', fileName)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const duplicateDuct = () => {
    if (!selected) {
      toast.error("Select a duct to duplicate.")
      return
    }

    const nodeToDuplicate = findNode(ducts, selectedDuct?.id)
    if (!nodeToDuplicate) {
      toast.error("Selected duct not found.")
      return
    }

    // Check if it's a main duct or branch
    const isMainDuct = ducts.some(d => d.id === nodeToDuplicate.id)

    if (isMainDuct) {
      const existingNumbers = ducts.map((duct) => {
        const match = duct?.parentDuctName?.match(/Main-Duct-(\d+)/)
        return match ? parseInt(match[1]) : 0
      })
      const maxNumber = Math.max(...existingNumbers)
      const newKey = maxNumber + 1

      const duplicatedDuct = {
        ...nodeToDuplicate,
        id: uuidv4(),
        name: `Main-Duct-${newKey}`,
        parentDuctName: `Main-Duct-${newKey}`,
        childDuctName: `Main-Duct-${newKey}`,
        children: nodeToDuplicate.children?.map((child: any) => ({
          ...child,
          id: uuidv4(),
        })) || [],
      }

      setDucts([...ducts, duplicatedDuct])
      toast.success(`Duplicated ${nodeToDuplicate.name}`)
    } else {
      // It's a branch - duplicate within the same parent
      const parentNode = findParent(ducts, selectedDuct?.id)
      if (parentNode) {
        let highestIndex = findHighestBranchIndex({ children: ducts }, 0)
        const newIndex = highestIndex + 1

        const duplicatedBranch = {
          ...nodeToDuplicate,
          id: uuidv4(),
          name: `Branch-${newIndex}`,
          childDuctName: `Branch-${newIndex}`,
          children: [],
        }

        parentNode.children.push(duplicatedBranch)
        setDucts([...ducts])
        toast.success(`Duplicated ${nodeToDuplicate.name}`)
      }
    }
  }

  const removeDuct = () => {
    if (!selected) {
      toast.error("Select duct/branch.")
      return
    }

    const node = findNode(ducts, selected?.element?.id)
    if (!node) {
      toast.error("Selected duct/branch not found.")
      return
    }

    const parentNode = findParent(ducts, selected?.element?.id)

    if (parentNode) {
      if (parentNode.children) {
        const index = parentNode.children.findIndex((child: any) => child.id === selected?.element?.id)
        if (index !== -1) {
          parentNode.children.splice(index, 1)
          setDucts([...ducts])

          if (parentNode.children.length > 0) {
            const newIndex = Math.min(index, parentNode.children.length - 1)
            setSelected({ element: parentNode.children[newIndex] })
            setSelectedDuct(parentNode.children[newIndex])
          } else {
            setSelected({ element: parentNode })
            setSelectedDuct(parentNode)
          }
        }
      }
    } else {
      const index = ducts.findIndex((mainDuct) => mainDuct.name === selected?.element?.name)
      if (index !== -1) {
        ducts.splice(index, 1)
        setDucts([...ducts])

        if (ducts.length > 0) {
          const newIndex = Math.min(index, ducts.length - 1)
          setSelected({ element: ducts[newIndex] })
          setSelectedDuct(ducts[newIndex])
        } else {
          setSelected(null)
          const newNode = {
            id: uuidv4(),
            name: "",
            airQuantity: "",
            frictionLoss: "",
            velocity: "",
            frictionStatus: false,
            frictioninputStatus: false,
            velocityStatus: false,
            velocityinputStatus: false,
            diaMeter: "",
            width: "",
            height: unit === "SI" ? 200 : 10,
            flowArea: "",
            widthStatus: true,
            width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
            ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
            lockStatus: false,
            remark: "",
            parentDuctName: "",
            childDuctName: "",
            children: [],
            length: "",
          }
          setSelectedDuct(newNode)
        }
      }
    }
  }

  const clearAllDucts = () => {
    setClearAllDialog(true);
    setHasCalculated(false);
  }

  const refreshAll = () => {
    // Clear all validation errors
    setValidationErrors({})

    // Reset calculation state
    setHasCalculated(false)
    setIsCalculating(false)
    setIsAutoCalculating(false)

    // Clear any active input tracking
    setLastChangedInput(null)

    // Reset selected duct to initial state if it exists
    if (selectedDuct) {
      const resetDuct = {
        ...selectedDuct,
        airQuantity: "",
        frictionLoss: "",
        velocity: "",
        diaMeter: "",
        width: "",
        height: DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height,
        flowArea: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false,
        width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
        ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
        length: "",
      }


      // update ducts array and set ducts state base on the ducts selected ele
      const updatedDucts = updateDuctList(ducts, resetDuct)
      setDucts(updatedDucts)
      setSelectedDuct(resetDuct)
    }

    toast.success("Form refreshed - all validation errors cleared")
  }

  const handleClearAllConfirm = async () => {
    try {
      setLoading(true)
      setDucts([])
      setSelectedDuct({
        id: uuidv4(),
        name: "",
        airQuantity: "",
        frictionLoss: "",
        velocity: "",
        frictionStatus: false,
        frictioninputStatus: false,
        velocityStatus: false,
        velocityinputStatus: false,
        diaMeter: "",
        width: "",
        height: DEFAULT_VALUES[unit === Unit.SI ? "SI" : "IMPERIAL"].height,
        flowArea: "",
        widthStatus: true,
        width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
        ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
        lockStatus: false,
        remark: "",
        parentDuctName: "",
        childDuctName: "",
        children: [],
        length: "",
      })

      if (hasProjectId) {
        await saveDuct()
      }
    } catch (error) {
      console.error("Error clearing ducts:", error)
    } finally {
      setLoading(false)
      setClearAllDialog(false)
    }
  }

  const handleLockDuctSize = () => {
    const updateDuct = (ducts: any[]): any[] => {
      return ducts.map((duct: any) => {
        if (duct.name === selectedDuct?.name) {
          return {
            ...duct,
            ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
            width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
            widthStatus: !selectedDuct.lockStatus ? false : true,
            frictionStatus: !selectedDuct.lockStatus ? true : false,
            velocityStatus: !selectedDuct.lockStatus ? true : false,
            frictioninputStatus: !selectedDuct.lockStatus ? true : false,
            velocityinputStatus: !selectedDuct.lockStatus ? true : false,
            lockStatus: !selectedDuct.lockStatus ? true : false,
          }
        } else if (duct.children && duct.children.length > 0) {
          return { ...duct, children: updateDuct(duct.children) }
        }
        return duct
      })
    }

    const updatedDucts = updateDuct(ducts)
    setDucts(updatedDucts)

    const payload = {
      ...selectedDuct,
      ratio1: "", ratio2: "", ratio3: "", ratio4: "", ratio5: "", ratio6: "",
      width1: "", width2: "", width3: "", width4: "", width5: "", width6: "",
      widthStatus: !selectedDuct.lockStatus ? false : true,
      frictionStatus: !selectedDuct.lockStatus ? true : false,
      velocityStatus: !selectedDuct.lockStatus ? true : false,
      frictioninputStatus: !selectedDuct.lockStatus ? true : false,
      velocityinputStatus: !selectedDuct.lockStatus ? true : false,
      lockStatus: !selectedDuct.lockStatus ? true : false,
    }
    setSelectedDuct(payload)
  }


  const saveDuct = async () => {
    if (!isSubscriptionActive(subscription)) {
      setIsPlanWarningOpen(true)
      return
    }
    if (!ductProject?.name) {
      toast.error("Project name is required.")
      return
    }

    setIsCalculating(true)

    // Clear previous validation errors
    setValidationErrors({})

    // Validate inputs
    const errors = validateInputs()
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      setIsCalculating(false)

      // Show the first error as a toast
      const firstError = Object.values(errors)[0]
      if (firstError) {
        toast.error(firstError)
      }
      return
    }

    const hasEmptyDuctName = ducts.some(duct => duct.name === "")
    if (hasEmptyDuctName) {
      toast.error("Enter duct name.")
      return
    }

    try {
      setLoading(true)
      const payload = {
        id: projectId,
        productName: ductProject.name,
        unit: unit,
        ductData: ducts,
        taskId: hasTaskId ? taskId : null,
      }

      const response = await api.post(`/api/calculations/create-update?taskId=${taskId}`, payload)

      const result = response.data

      if (result.success) {
        toast.success("Calculation saved successfully!")
      } else {
        toast.error(result.message || "Failed to save calculation")
      }
    } catch (error) {
      console.error("Error saving calculation:", error)
      toast.error("Failed to save calculation")
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (event: any) => {
    if (event.key === 'e') {
      event.preventDefault()
    }
    if (!(
      (event.key >= '0' && event.key <= '9') ||
      event.key === 'Backspace' ||
      event.key === 'Delete' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight' ||
      event.key === 'Home' ||
      event.key === 'End' ||
      event.key === '.'
    )) {
      event.preventDefault()
    }
  }

  const shouldDisableButton = () => {
    if (!selectedDuct) {
      return true
    }

    // If duct is already locked, allow unlocking regardless of field values
    if (selectedDuct.lockStatus) {
      return false
    }

    // For locking, we need basic dimensions but not necessarily flow parameters
    if (selectedDuct.width === "" || selectedDuct.height === "") {
      return true
    }

    // Need at least one flow parameter (friction loss or velocity) to lock
    if (selectedDuct.frictionLoss === "" && selectedDuct.velocity === "") {
      return true
    }

    return false
  }

  if (loading && !ductProject) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-foreground"></div>
      </div>
    )
  }

  // Wait until the project unit system is resolved before rendering the calculator.
  // Prevents a flash where values render in the wrong unit (e.g., Imperial while project is SI).
  if (hasProjectId && !projectUnitFetchDone) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <span className="text-sm text-muted-foreground">Loading unit system...</span>
      </div>
    )
  }

  // Helper function to check if branches can be added to selected duct
  const canAddBranches = () => {
    if (!selected || !selectedDuct?.id) return false

    const parentNode = findNode(ducts, selectedDuct.id)
    if (!parentNode) return false

    const parentAirQty = parseFloat(parentNode.airQuantity?.toString() || "0")
    if (!parentAirQty || isNaN(parentAirQty)) return false

    const existingChildrenTotal = calculateChildrenTotalAirQuantity(parentNode)
    return existingChildrenTotal < parentAirQty
  }

  const getBranchLimitMessage = () => {
    if (!selected || !selectedDuct?.id) return "Select a duct first"

    const parentNode = findNode(ducts, selectedDuct.id)
    if (!parentNode) return "Duct not found"

    const parentAirQty = parseFloat(parentNode.airQuantity?.toString() || "0")
    if (!parentAirQty || isNaN(parentAirQty)) {
      return `Set air quantity for "${parentNode.name}" first`
    }

    const existingChildrenTotal = calculateChildrenTotalAirQuantity(parentNode)
    const remaining = parentAirQty - existingChildrenTotal

    if (remaining <= 0) {
      return `Branch total (${existingChildrenTotal.toFixed(2)}) equals parent. Increase parent or reduce branch air quantities`
    }

    return `Add branch (${remaining.toFixed(2)} remaining capacity)`
  }

  return (
    <div className="space-y-6">
      {/* Header */}

      <div className="space-y-4">
        <Button
          variant="outline"
          onClick={() => {
            // Navigate back to project work stages if projectId is available
            if (projectId) {
              router.push(`/projects/${projectId}?tab=stages&stage=ductwork-planning`)
            } else {
              // Fallback to browser back if no projectId
              router.back()
            }
          }}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <div className="py-6 px-4 sm:px-8 bg-card border border-border rounded-lg relative">
          {/* Centered text */}
          <div className="text-center">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
              Premium Duct Calculator
            </h1>
            <p className="mt-1 text-muted-foreground text-sm sm:text-base">
              {ductProject?.name || "Professional HVAC Duct Sizing"}
            </p>
          </div>

          {/* Features row */}
          <div className="mt-4 flex flex-col sm:flex-row justify-center sm:space-x-6 space-y-2 sm:space-y-0 text-sm text-muted-foreground">
            <div className="flex items-center justify-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span>Multi-Duct Support</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
              <span>Branch Management</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              <span>Project Saving</span>
            </div>
          </div>
        </div>

      </div>


      {/* Project Info & Unit System - Full Width */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {hasProjectId && (
                <div>
                  <Label>Project Name</Label>
                  <Input value={ductProject?.name || ""} disabled />
                </div>
              )}
              <div>
                <Label htmlFor="unit-system" className="text-sm font-medium">
                  Unit System
                </Label>
                {hasProjectId ? (
                  <>
                    <select
                      id="unit-system"
                      value={unit}
                      disabled
                      className="flex h-10 w-full rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground cursor-not-allowed"
                    >
                      <option value={Unit.SI}>SI (Metric)</option>
                      <option value={Unit.IMPERIAL}>Imperial</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      Set via Project Settings → Edit Project
                    </p>
                  </>
                ) : (
                  <select
                    id="unit-system"
                    value={unit}
                    onChange={(e) => handleUnitSystem(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value={Unit.SI}>SI (Metric)</option>
                    <option value={Unit.IMPERIAL}>Imperial</option>
                  </select>
                )}
              </div>
            </div>

          </div>
        </CardContent>
      </Card>

      {/* General validation errors */}
      {validationErrors.general && (
        <Alert >
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{validationErrors.general}</AlertDescription>
        </Alert>
      )
      }

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Duct Tree */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle>Duct Tree</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
            // className="min-h-[300px]"
            >
              <DirectoryTreeView
                data={ducts}
                onSelected={handleSelected}
                selectedID={selectedDuct}
                unit={unit}
                setSelected={setSelected}
                setSelectedDuct={setSelectedDuct}
                addBranchToDuct={addBranchToDuct}
                removeDuct={removeDuct}
                canAddBranches={canAddBranches}
                getBranchLimitMessage={getBranchLimitMessage}
              />
            </div>

            <div className="space-y-3 pt-4 border-t">
              {/* Quick Add Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button onClick={() => addMainDuct(1)} className="w-full" size="sm" variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Main Duct
                </Button>
                <Button
                  onClick={() => addBranchToDuct(1)}
                  disabled={!selected || ducts.length === 0 || !canAddBranches()}
                  className="w-full"
                  size="sm"
                  variant="outline"
                  title={getBranchLimitMessage()}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Branch
                </Button>
              </div>

              {/* Multiple Add Section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button onClick={() => addMainDuct(3)} className="w-full text-xs py-1 h-7" variant="secondary">
                  +3 Main
                </Button>
                <Button onClick={() => addMainDuct(5)} className="w-full text-xs py-1 h-7" variant="secondary">
                  +5 Main
                </Button>
                <Button onClick={() => addMainDuct(10)} className="w-full text-xs py-1 h-7" variant="secondary">
                  +10 Main
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  onClick={() => addBranchToDuct(3)}
                  disabled={!selected || ducts.length === 0 || !canAddBranches()}
                  className="w-full text-xs py-1 h-7"
                  variant="secondary"
                  title={getBranchLimitMessage()}
                >
                  +3 Branch
                </Button>
                <Button
                  onClick={() => addBranchToDuct(5)}
                  disabled={!selected || ducts.length === 0 || !canAddBranches()}
                  className="w-full text-xs py-1 h-7"
                  variant="secondary"
                  title={getBranchLimitMessage()}
                >
                  +5 Branch
                </Button>
                <Button
                  onClick={() => addBranchToDuct(10)}
                  disabled={!selected || ducts.length === 0 || !canAddBranches()}
                  className="w-full text-xs py-1 h-7"
                  variant="secondary"
                  title={getBranchLimitMessage()}
                >
                  +10 Branch
                </Button>
              </div>

              {/* Actions Section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Button
                  onClick={duplicateDuct}
                  disabled={!selected || ducts.length === 0}
                  variant="outline"
                  className="w-full"
                  size="sm"
                >
                  <Copy className="h-4 w-4 mr-1" />
                  Duplicate
                </Button>
                <Button
                  onClick={removeDuct}
                  disabled={!selected || ducts.length === 0}
                  variant="outline"
                  className="w-full"
                  size="sm"
                  title={selected ? "Remove selected duct" : "Select a duct first"}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Remove
                </Button>
                <Button
                  onClick={clearAllDucts}
                  disabled={ducts.length === 0}
                  variant="outline"
                  className="w-full text-red-600 dark:text-red-400 border-red-500/40 hover:bg-red-500/10 hover:text-red-600"
                  size="sm"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Clear All
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {hasProjectId && (
                  <Button
                    onClick={saveDuct}
                    disabled={ducts.length === 0 || loading}
                    className="w-full"
                    size="sm"
                    variant="outline"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {loading ? "Saving..." : "Save"}
                  </Button>
                )}
                <Button
                  onClick={() => setShowResultsModal(true)}
                  disabled={ducts.length === 0}
                  className="w-full"
                  size="sm"
                  variant="outline"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Results
                </Button>

                {/* <Button
                  onClick={() => setShowDuctTreeModal(true)}
                  disabled={ducts.length === 0}
                  className="w-full"
                  size="sm"
                  variant="outline"
                >
                  <Network className="h-4 w-4 mr-2" />
                  Visual
                </Button> */}

                <Button
                  onClick={() => setShowCollapsibleTreeModal(true)}
                  disabled={ducts.length === 0}
                  className="w-full"
                  size="sm"
                  variant="outline"
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Visual
                </Button>
              </div>
            </div>


          </CardContent>
        </Card>

        {/* Air Data */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Air Data</span>
              {selectedDuct?.lockStatus && (
                <div className="flex items-center space-x-1 text-sm text-red-600 dark:text-red-400 bg-red-500/10 px-2 py-1 rounded-md">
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
                <div className="flex flex-col sm:flex-row items-center sm:space-x-4 space-y-2 sm:space-y-0 text-sm text-center sm:text-left">
                  <div className={`flex items-center space-x-1 ${selectedDuct.frictionLoss ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-muted-foreground'}`}>
                    <div className={`w-2 h-2 rounded-full ${selectedDuct.frictionLoss ? 'bg-blue-600' : 'bg-muted-foreground/40'}`}></div>
                    <span>Friction Mode</span>
                  </div>
                  <span className="text-muted-foreground">OR</span>
                  <div className={`flex items-center space-x-1 ${selectedDuct.velocity ? 'text-green-600 dark:text-green-400 font-medium' : 'text-muted-foreground'}`}>
                    <div className={`w-2 h-2 rounded-full ${selectedDuct.velocity ? 'bg-green-600' : 'bg-muted-foreground/40'}`}></div>
                    <span>Velocity Mode</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="duct-name">Duct Name</Label>
              <Input
                id="duct-name"
                name="name"
                value={selectedDuct?.name || ""}
                onChange={handleDuctTreeName}
                placeholder="Enter duct name"
                maxLength={50}
              />
            </div>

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
                name="airQuantity"
                value={selectedDuct?.airQuantity || ""}
                onChange={handleChangeValues}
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
              {/* Show children total indicator if this duct has children */}
              {(() => {
                const childrenTotal = calculateChildrenTotalAirQuantity(selectedDuct)
                if (childrenTotal > 0) {
                  const parentAirQty = parseFloat(selectedDuct?.airQuantity?.toString() || "0")
                  const remaining = parentAirQty > 0 ? parentAirQty - childrenTotal : 0
                  const percentage = parentAirQty > 0 ? (childrenTotal / parentAirQty) * 100 : 0
                  const statusColor = percentage >= 100 ? "text-red-600 dark:text-red-400" : percentage >= 80 ? "text-yellow-600 dark:text-yellow-400" : "text-green-600 dark:text-green-400"

                  return (
                    <p className={`text-xs mt-1 ${statusColor}`}>
                      Branch total: {childrenTotal.toFixed(2)} {unit === Unit.SI ? 'L/S' : 'CFM'}
                      {remaining > 0 && ` (${remaining.toFixed(2)} remaining)`}
                      {remaining <= 0 && remaining < 0 && ` (exceeds by ${Math.abs(remaining).toFixed(2)})`}
                    </p>
                  )
                }
                return null
              })()}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between mb-2">
                <Label htmlFor="friction-loss">
                  Friction Loss
                  <span className="text-sm text-muted-foreground ml-2">
                    ({unit === Unit.SI ? "Pa/M" : "IN/100FT"})
                  </span>
                </Label>
                <Button
                  onClick={() => setShowFrictionLossModal(true)}
                  className="h-7 px-2 text-xs"
                  variant="secondary"
                  disabled={ducts.length === 0}
                  title="View friction loss reference standards"
                >
                  <BarChart3 className="h-3 w-3 mr-1" />
                  Reference
                </Button>
              </div>
              <Input
                id="friction-loss"
                type="number"
                step="any"
                value={selectedDuct?.frictionLoss || ""}
                onChange={handleFrictionLossChange}
                onKeyDown={handleKeyDown}
                disabled={isFrictionLossDisabled()}
                className={validationErrors.frictionLoss ? "border-red-500" : ""}
                placeholder={isAirQuantityEmpty() ? "Enter air quantity first" : "Enter friction loss"}
              />
              {validationErrors.frictionLoss && (
                <p className="text-sm text-red-500 mt-1 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {validationErrors.frictionLoss}
                </p>
              )}
              <div className="mt-2">
                <div className="relative">
                  <div className={`w-full ${isAirQuantityEmpty() ? "opacity-50" : ""}`}>
                    <Slider
                      value={[getSliderValue('frictionLoss', selectedDuct?.frictionLoss)]}
                      onValueChange={(value) => handleSliderChange('frictionLoss', value[0])}
                      min={sliderConfigs[unit].frictionLoss.min}
                      max={sliderConfigs[unit].frictionLoss.max}
                      step={sliderConfigs[unit].frictionLoss.step}
                      disabled={isFrictionLossDisabled()}
                    />
                  </div>
                  {selectedDuct.frictionLoss && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-primary text-primary-foreground px-2 py-1 rounded text-xs">
                        {selectedDuct.frictionLoss} {unit === Unit.SI ? "Pa/m" : "IN/100FT"}
                      </div>
                    </div>
                  )}
                </div>
                <SliderMarks config={sliderConfigs[unit].frictionLoss} unitLabel={unit === Unit.SI ? "Pa/m" : "IN/100FT"} />
                {isAirQuantityEmpty() && (
                  <div className="text-xs text-muted-foreground text-center mt-1">
                    Slider disabled - enter air quantity first
                  </div>
                )}
              </div>
            </div>



            <div>
              <div className="flex flex-wrap items-center justify-between mb-2">
                <Label htmlFor="velocity">
                  Velocity
                  <span className="text-sm text-muted-foreground ml-2">
                    ({unit === Unit.SI ? "m/s" : "FPM"})
                  </span>
                </Label>
                <Button
                  onClick={() => setShowVelocityChartModal(true)}
                  className="text-xs py-1 h-7" variant="secondary"
                  disabled={ducts.length === 0}
                  title="View velocity chart for all ducts"
                >
                  <BarChart3 className="h-3 w-3 mr-1" />
                  Chart
                </Button>
              </div>
              <Input
                id="velocity"
                type="number"
                step="any"
                min={unit === Unit.IMPERIAL ? 590 : 3}
                value={selectedDuct?.velocity || ""}
                onChange={handleVelocityChange}
                onKeyDown={handleKeyDown}
                disabled={isVelocityDisabled()}
                className={validationErrors.velocity ? "border-red-500" : ""}
                placeholder={isAirQuantityEmpty() ? "Enter air quantity first" : "Enter velocity"}
              />
              {validationErrors.velocity && (
                <p className="text-sm text-red-500 mt-1 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  {validationErrors.velocity}
                </p>
              )}
              <div className="mt-2">
                <div className="relative">
                  <div className={`w-full ${isAirQuantityEmpty() ? "opacity-50" : ""}`}>
                    <Slider
                      value={[getSliderValue('velocity', selectedDuct?.velocity)]}
                      onValueChange={(value) => handleSliderChange('velocity', value[0])}
                      min={sliderConfigs[unit].velocity.min}
                      max={sliderConfigs[unit].velocity.max}
                      // step={sliderConfigs[unit].velocity.step}
                      disabled={isVelocityDisabled()}
                    />
                  </div>
                  {selectedDuct.velocity && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-primary text-primary-foreground px-2 py-1 rounded text-xs">
                        {selectedDuct.velocity} {unit === Unit.SI ? "m/s" : "FPM"}
                      </div>
                    </div>
                  )}
                </div>
                <SliderMarks config={sliderConfigs[unit].velocity} unitLabel={unit === Unit.SI ? "m/s" : "FPM"} />
                {isAirQuantityEmpty() && (
                  <div className="text-xs text-muted-foreground text-center mt-1">
                    Slider disabled - enter air quantity first
                  </div>
                )}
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
                value={selectedDuct?.length || ""}
                onChange={handleLengthChange}
                onKeyDown={handleKeyDown}
                placeholder="Enter length"
              />
              <div className="mt-2">
                <div className="relative">
                  <Slider
                    value={[selectedDuct?.length ? Math.min(Number(selectedDuct.length), sliderConfigs[unit].length.max) : 0]}
                    onValueChange={(value) => handleSliderChange('length', value[0])}
                    min={sliderConfigs[unit].length.min}
                    max={sliderConfigs[unit].length.max}
                    step={sliderConfigs[unit].length.step}
                  />
                  {selectedDuct?.length && Number(selectedDuct.length) > 0 && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-primary text-primary-foreground px-2 py-1 rounded text-xs">
                        {selectedDuct.length} {unit === Unit.SI ? "m" : "ft"}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Label>Duct Material</Label>
              <select disabled className="flex h-10 w-full rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground cursor-not-allowed opacity-50">
                <option value="galvanized">Galvanized Steel</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleMainCalculation}
                disabled={
                  !selectedDuct?.airQuantity ||
                  !(selectedDuct?.velocity || selectedDuct?.frictionLoss) ||
                  !selectedDuct?.height ||
                  ducts.length === 0 ||
                  selectedDuct?.lockStatus
                }
                className="flex-1"
                variant="outline"
                title={selectedDuct?.lockStatus ? "Cannot calculate - duct is locked" : "Calculate duct sizing"}
              >
                {selectedDuct?.lockStatus ? (
                  <>
                    <Lock className="h-4 w-4 mr-2" />
                    Locked
                  </>
                ) : (
                  "Calculate"
                )}
              </Button>
              <Button onClick={refreshAll} disabled={ducts.length === 0} className="flex-1" variant="secondary">
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Duct Size */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Duct Size</span>
              {selectedDuct?.lockStatus && (
                <div className="flex items-center space-x-1 text-sm text-red-600 dark:text-red-400 bg-red-500/10 px-2 py-1 rounded-md">
                  <Lock className="h-4 w-4" />
                  <span>Size Locked</span>
                </div>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>
                Round Duct Diameter {unit === Unit.SI ? "(MM)" : "(IN)"}
              </Label>
              <Input
                type="text"
                value={selectedDuct?.diaMeter !== undefined && !isNaN(selectedDuct?.diaMeter) ? selectedDuct?.diaMeter : 0}
                disabled
              />
            </div>

            <div>
              <Label>
                Rectangular Duct Dimensions {unit === Unit.SI ? "(MM)" : "(IN)"}
              </Label>
            </div>

            <div>
              <Label htmlFor="width">Width</Label>
              <div className="relative">
                <Input
                  id="width"
                  type="number"
                  name="width"
                  value={selectedDuct?.width || ""}
                  onChange={handleWidthChange}
                  onKeyDown={handleKeyDown}
                  disabled={!selectedDuct.lockStatus}
                  className={`${validationErrors.width ? "border-red-500" : ""} ${!selectedDuct.lockStatus && selectedDuct.width ? "bg-blue-500/10 border-blue-500/30" : ""}`}
                  placeholder={selectedDuct.lockStatus ? "Enter width" : "Auto-calculated from height"}
                />
                {validationErrors.width && (
                  <p className="text-sm text-red-500 mt-1 flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    {validationErrors.width}
                  </p>
                )}
                {!selectedDuct.lockStatus && selectedDuct.width && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <span className="text-xs text-blue-600 dark:text-blue-400 bg-blue-500/15 px-1 rounded">Auto</span>
                  </div>
                )}
              </div>
              <div className="mt-2">
                <div className="relative">
                  <div className={`w-full ${!selectedDuct.lockStatus ? "opacity-50" : ""}`}>
                    <Slider
                      value={[getSliderValue('width', selectedDuct?.width)]}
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
                        ? "bg-primary text-primary-foreground"
                        : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                        }`}>
                        {selectedDuct.width} {unit === Unit.SI ? "mm" : "in"}
                        {!selectedDuct.lockStatus && " (Auto)"}
                      </div>
                    </div>
                  )}
                </div>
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
                  <span className="text-xs text-primary ml-2">(affects width)</span>
                )}
              </Label>
              <Input
                id="height"
                type="number"
                name="height"
                value={selectedDuct?.height || ""}
                onChange={handleHeightChange}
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
                      value={[getSliderValue('height', selectedDuct?.height)]}
                      onValueChange={(value) => handleSliderChange('height', value[0])}
                      min={sliderConfigs[unit].height.min}
                      max={sliderConfigs[unit].height.max}
                    // step={sliderConfigs[unit].height.step}
                    />
                  </div>
                  {selectedDuct.height && (
                    <div className="absolute -top-8 left-0 right-0 flex justify-center">
                      <div className="bg-primary text-primary-foreground px-2 py-1 rounded text-xs">
                        {selectedDuct.height} {unit === Unit.SI ? "mm" : "in"}
                      </div>
                    </div>
                  )}
                </div>
                <SliderMarks config={sliderConfigs[unit].height} unitLabel={unit === Unit.SI ? "mm" : "in"} />
              </div>
            </div>

            <Button
              onClick={handleLockDuctSize}
              disabled={shouldDisableButton()}
              className="w-full"
              variant="outline"
            >
              {selectedDuct?.lockStatus ? (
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

            {hasProjectId && (
              <Button onClick={saveDuct} className="w-full" variant="outline">
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
            )}

            {selectedDuct?.lockStatus ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Duct size is locked. Friction loss and velocity will be automatically calculated based on width, height, and air quantity changes.
                </AlertDescription>
              </Alert>
            ) : (
              selectedDuct?.diaMeter && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Width is automatically calculated based on the calculated diameter and height. Lock the duct size to manually adjust width.
                  </AlertDescription>
                </Alert>
              )
            )}

            <div>
              <Label>
                Flow Area {unit === Unit.SI ? "(m²)" : "(IN²)"}
              </Label>
              <Input
                type="text"
                value={!isNaN(selectedDuct?.flowArea) ? selectedDuct?.flowArea || "" : ""}
                disabled
              />
            </div>
          </CardContent>
        </Card>

        {/* Possible Sizing & Remarks */}
        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle>Possible Sizing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm">
              <div className="grid grid-cols-4 gap-2 font-semibold mb-2">
                <div>Width <br /> <span className="text-xs">({unit === Unit.SI ? "MM" : "IN"})</span></div>
                <div>X</div>
                <div>Height <br /> <span className="text-xs">({unit === Unit.SI ? "MM" : "IN"})</span></div>
                <div>Ratio</div>
              </div>

              {unit === Unit.SI ? (
                <>
                  {[250, 300, 350, 400, 500, 600].map((height, index) => {
                    const ratio = selectedDuct?.[`ratio${index + 1}`] as any
                    // Robustly parse ratios like "1:4", "1 : 4.5", or "4:1"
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
                      <div key={height} className="grid grid-cols-4 gap-2 text-sm">
                        <div>{selectedDuct?.[`width${index + 1}`] || ""}</div>
                        <div>X</div>
                        <div>{height}</div>
                        <div className={isHighRatio ? "text-red-600 dark:text-red-400 font-medium" : ""}>
                          {selectedDuct?.[`ratio${index + 1}`] || ""}
                        </div>
                      </div>
                    )
                  })}
                </>
              ) : (
                <>
                  {[12, 14, 16, 18, 20, 22].map((height, index) => {
                    const ratio = selectedDuct?.[`ratio${index + 1}`] as any
                    // Robustly parse ratios like "1:4", "1 : 4.5", or "4:1"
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
                      <div key={height} className="grid grid-cols-4 gap-2 text-sm">
                        <div>{selectedDuct?.[`width${index + 1}`] || ""}</div>
                        <div>X</div>
                        <div>{height}</div>
                        <div className={isHighRatio ? "text-red-600 dark:text-red-400 font-medium" : ""}>
                          {selectedDuct?.[`ratio${index + 1}`] || ""}
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </div>

            {/* Live Width × Height Ratio Display - Only show after calculation */}
            {selectedDuct?.diaMeter && selectedDuct?.width && (() => {
              const liveRatio = calculateLiveAspectRatio()
              // Robustly parse liveRatio string to check if > 1:4
              const isLiveHighRatio = (() => {
                if (!liveRatio || typeof liveRatio !== 'string') {
                  // Fallback to width/height calculation if ratio is not a string
                  const width = parseFloat(selectedDuct?.width || "0")
                  const height = parseFloat(String(selectedDuct?.height || "0"))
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
                  const width = parseFloat(selectedDuct?.width || "0")
                  const height = parseFloat(String(selectedDuct?.height || "0"))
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
                  <div className="bg-primary/10 rounded px-2 py-1">
                    <div className="grid grid-cols-4 gap-2 text-sm text-center py-1">
                      <div className="font-medium text-primary">
                        {selectedDuct?.width || "0"}
                      </div>
                      <div className="text-muted-foreground">X</div>
                      <div className="font-medium text-primary">
                        {selectedDuct?.height || "0"}
                      </div>
                      <div className={`font-medium ${isLiveHighRatio ? "text-red-600 dark:text-red-400" : "text-primary"}`}>
                        {liveRatio}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* Remarks Section - Moved inside Possible Sizing Card */}
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium mb-2">Remarks</h4>
              <Textarea
                name="remark"
                placeholder="Ex.- Remarks"
                rows={3}
                value={selectedDuct?.remark || ""}
                onChange={handleChangeValuesForRemarks}
                className="resize-none"
              />
            </div>
          </CardContent>
        </Card>
      </div>



      {/* Validation Warnings */}
      {
        unit === Unit.SI && selectedDuct?.velocity && (
          (parseFloat(selectedDuct.velocity.toString()) < 3 || parseFloat(selectedDuct.velocity.toString()) > 9.5)
        ) && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Warning: Velocity should be between 3-9.5 m/s for optimal performance.
            </AlertDescription>
          </Alert>
        )
      }

      {
        unit === Unit.IMPERIAL && selectedDuct?.velocity && (
          (parseFloat(selectedDuct.velocity.toString()) < 590 || parseFloat(selectedDuct.velocity.toString()) > 1771)
        ) && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Warning: Velocity should be between 590-1968 FPM for optimal performance.
            </AlertDescription>
          </Alert>
        )
      }

      {/* Unit System Change Confirmation Dialog */}
      <AlertDialog open={showUnitChangeConfirm} onOpenChange={(open) => {
        if (!open) { setShowUnitChangeConfirm(false); setPendingUnit(null) }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Unit System?</AlertDialogTitle>
            <AlertDialogDescription>
              All duct values (air quantity, friction loss, velocity, dimensions) will be
              converted to {pendingUnit === Unit.SI ? "SI (Metric)" : "Imperial"} units.
              {"\n\n"}
              Note: HVAC space calculator inputs are not automatically converted — you may
              need to re-enter them after changing the unit system.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setShowUnitChangeConfirm(false); setPendingUnit(null) }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (pendingUnit) applyUnitChange(pendingUnit)
              setShowUnitChangeConfirm(false)
              setPendingUnit(null)
            }}>
              Convert &amp; Change
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Clear All Confirmation Dialog */}
      <AlertDialog open={clearAllDialog} onOpenChange={setClearAllDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action will remove all ducts and calculations. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAllConfirm} className="bg-red-600 hover:bg-red-700 text-white">
              Clear All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Results Modal */}
      <Dialog open={showResultsModal} onOpenChange={setShowResultsModal}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Calculation Results  {ductProject?.name}</span>

            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto max-h-[75vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Duct Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Air Quantity</TableHead>
                  <TableHead>Friction Loss</TableHead>
                  <TableHead>Velocity</TableHead>
                  <TableHead>Diameter</TableHead>
                  <TableHead>Width</TableHead>
                  <TableHead>Height</TableHead>
                  <TableHead>Flow Area</TableHead>
                  <TableHead className="w-[150px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ducts && ducts.length > 0 ? ducts.flatMap((duct) => duct ? renderNestedRows(duct, 0) : []) : []}
              </TableBody>
            </Table>

            {ducts.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No calculation results available. Add ducts and perform calculations first.
              </div>
            )}
          </div>

          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <div className="text-sm text-muted-foreground">
                Total: {ducts.length} main duct{ducts.length !== 1 ? 's' : ''}, {ducts.reduce((acc, duct) => acc + countTotalBranches(duct), 0)} branch{ducts.reduce((acc, duct) => acc + countTotalBranches(duct), 0) !== 1 ? 'es' : ''} (all levels)
              </div>
              <div className="space-x-2">
                <Button onClick={exportResults} variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>

              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* D3.js Duct Tree Visualization Modal */}
      <Dialog open={showDuctTreeModal} onOpenChange={setShowDuctTreeModal}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>D3.js Duct Tree Visualization - {ductProject?.name}</span>

            </DialogTitle>
          </DialogHeader>

          <div className="overflow-auto max-h-[75vh] border rounded-lg bg-background">
            <DuctTree ductData={ducts} />
          </div>

          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <div className="text-sm text-muted-foreground">
                Interactive D3.js duct tree visualization with airflow information
              </div>
              {/* <Button onClick={() => setShowDuctTreeModal(false)}>
                Close
              </Button> */}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collapsible D3.js Duct Tree Visualization Modal */}
      <Dialog open={showCollapsibleTreeModal} onOpenChange={setShowCollapsibleTreeModal}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{ductProject?.name}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-auto max-h-[75vh] border rounded-lg bg-background">
            <CollapsibleDuctTree
              ductData={ducts}
              onNodeClick={(node) => {
                console.log('Node clicked:', node)
                // You can add additional logic here if needed
              }}
            />
          </div>

         
        </DialogContent>
      </Dialog>

      {/* Velocity Chart Modal */}
      <Dialog open={showVelocityChartModal} onOpenChange={setShowVelocityChartModal}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Velocity Reference Standards - {ductProject?.name}</span>
              {/* <Button onClick={() => setShowVelocityChartModal(false)}  >
                Close
              </Button> */}
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-auto max-h-[75vh] border rounded-lg bg-background p-4">
            <VelocityReferenceComponent ducts={ducts} unit={unit} />
          </div>

          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <div className="text-sm text-muted-foreground">
                Market standard velocity values for different airflow rates
              </div>
              {/* <Button onClick={() => setShowVelocityChartModal(false)}>
                Close
              </Button> */}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Friction Loss Reference Modal */}
      <Dialog open={showFrictionLossModal} onOpenChange={setShowFrictionLossModal}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Friction Loss Reference Standards - {ductProject?.name}</span>
              {/* <Button onClick={() => setShowFrictionLossModal(false)}  >
                Close
              </Button> */}
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-auto max-h-[75vh] border rounded-lg bg-background p-4">
            <FrictionLossReferenceComponent ducts={ducts} unit={unit} />
          </div>

          <DialogFooter>
            <div className="flex items-center justify-between w-full">
              <div className="text-sm text-muted-foreground">
                Market standard friction loss values for different system types
              </div>
              {/* <Button onClick={() => setShowFrictionLossModal(false)}>
                Close
              </Button> */}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Loading overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6 flex items-center space-x-4 border border-border">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-foreground"></div>
            <span>Processing...</span>
          </div>
        </div>
      )
      }
      <PlanWarningDialog
        open={isPlanWarningOpen}
        onOpenChange={setIsPlanWarningOpen}
        action="save a calculation"
      />
    </div >
  )
}

// Loading component for Suspense fallback
function CalculationPageLoading() {
  return (
    <div className=" space-y-6">
      <div className="text-center py-8 bg-card border border-border rounded-lg">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded mb-2 mx-8"></div>
          <div className="h-4 bg-muted rounded w-64 mx-auto"></div>
        </div>
      </div>
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 bg-muted rounded animate-pulse"></div>
        ))}
      </div>
    </div>
  )
}

// Main page component with Suspense boundary
export default function CalculationPage() {
  return (
    <Suspense fallback={<CalculationPageLoading />}>
      <CalculationPageContent />
    </Suspense>
  )
}
