"use client"

import { useState, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Cpu, Star, ShoppingCart, ExternalLink, ArrowLeft, CheckCircle2, Search, Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useFormatting } from "@/lib/hooks/use-formatting"
import api from "@/lib/axios"
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface InventoryItem {
  id: string
  name: string
  description?: string
  category: string
  sku?: string
  brand?: string
  model?: string
  unitPrice?: number
  quantity: number
  unit: string
  status: string
  specifications?: string
  capacity?: number
}

interface MachineCombination {
  items: InventoryItem[]
  totalCapacity: number
  totalPrice: number
  oversizePercent: number
  explanation?: string
}

// Helper: parse capacity from strings like "1.5 Ton", "1.5TR", "18000 BTU", "12000BTU/hr"
function extractCapacityTRFromText(text?: string): number | null {
  if (!text) return null
  const t = text.toLowerCase()
  // Match TR (tons of refrigeration)
  const trMatch = t.match(/(\d+(?:[\.,]\d+)?)\s*(?:tr|ton|tons)\b/)
  if (trMatch) {
    const num = parseFloat(trMatch[1].replace(",", "."))
    if (!isNaN(num) && num > 0) return num
  }
  // Match BTU ratings and convert to TR (1 TR = 12000 BTU/h)
  const btuMatch = t.match(/(\d{4,6})(?:\s*|\s*[,\s])?btu\b/)
  if (btuMatch) {
    const btu = parseInt(btuMatch[1].replace(/,/g, ""))
    if (!isNaN(btu) && btu > 0) return +(btu / 12000).toFixed(2)
  }
  return null
}

function getItemCapacityTR(item: InventoryItem): number | null {
  // Prioritize database capacity field over text extraction
  if (item.capacity && item.capacity > 0) {
    return item.capacity
  }
  // Fallback to text extraction for backward compatibility
  return (
    extractCapacityTRFromText(item.name) ||
    extractCapacityTRFromText(item.model) ||
    extractCapacityTRFromText(item.specifications) ||
    null
  )
}

// Snap to common standard tonnages for selection convenience
function nearestStandardTR(tr: number): string {
  const standards = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 16, 20]
  if (!tr || tr <= 0) return ""
  let best = standards[0]
  let bestDiff = Math.abs(tr - best)
  for (const s of standards) {
    const d = Math.abs(tr - s)
    if (d < bestDiff) {
      best = s
      bestDiff = d
    }
  }
  return String(best)
}

export default function ACRecommendationsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { formatCurrency, formatDate } = useFormatting()
  const projectId = searchParams.get("projectId")
  const taskId = searchParams.get("taskId")

  const [requirements, setRequirements] = useState({
    coolingCapacity: "",
    roomType: "",
    budget: "",
    efficiency: "",
    brand: "",
    search: "",
  })

  const [recommendations, setRecommendations] = useState<InventoryItem[]>([])
  const [combinationRecommendations, setCombinationRecommendations] = useState<MachineCombination[]>([])
  const [showRecommendations, setShowRecommendations] = useState(false)
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [filteredItems, setFilteredItems] = useState<InventoryItem[]>([])
  const [selectedItems, setSelectedItems] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [hvacData, setHvacData] = useState<any>(null)
  const [addingToTask, setAddingToTask] = useState(false)
  const [showSuccessMessage, setShowSuccessMessage] = useState(false)
  const [requiredTR, setRequiredTR] = useState<number>(0)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiSingleNotes, setAiSingleNotes] = useState<Record<string, string>>({})
  const [aiComboNotes, setAiComboNotes] = useState<Record<string, string>>({})
  const [alreadyAddedProductIds, setAlreadyAddedProductIds] = useState<Set<string>>(new Set())
  const [fetchingTaskProducts, setFetchingTaskProducts] = useState(false)
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null)
  const [alreadyAddedProducts, setAlreadyAddedProducts] = useState<any[]>([]) // Store full product data
  const [isClosestFallback, setIsClosestFallback] = useState(false) // true when no exact match exists

  // Fetch HVAC data and inventory items on component mount
  useEffect(() => {
    if (projectId) {
      fetchInitialData()
    }
  }, [projectId])

  // Fetch already-added products from task when taskId is available
  useEffect(() => {
    if (taskId) {
      fetchAlreadyAddedProducts()
    }
  }, [taskId])

  // Filter inventory items when requirements change
  useEffect(() => {
    filterInventoryItems()
  }, [requirements, inventoryItems])

  // Auto-generate recommendations when requiredTR is available and inventory is loaded
  useEffect(() => {
    // Only auto-generate if:
    // 1. Initial loading is complete
    // 2. We have a projectId
    // 3. RequiredTR is set and > 0
    // 4. Inventory items are loaded
    // 5. Filtered items are ready (filterInventoryItems has run)
    // 6. We haven't already shown recommendations
    // 7. Not currently searching
    if (
      !initialLoading &&
      projectId &&
      requiredTR > 0 &&
      inventoryItems.length > 0 &&
      filteredItems.length > 0 &&
      !showRecommendations &&
      !searching
    ) {
      // Small delay to ensure all data is ready and filtered
      const timer = setTimeout(() => {
        generateRecommendations()
      }, 800)
      return () => clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLoading, requiredTR, inventoryItems.length, filteredItems.length, projectId, showRecommendations, searching])

  // Fetch HVAC TR values to get cooling capacity requirements
  const fetchHvacData = async () => {
    try {
      const response = await api.get(`/api/hvac-calculations/tr?projectId=${projectId}`)
      if (response.data.success && response.data.data) {
        const trData = response.data.data
        // Use maxTR from the API response (already calculated from all spaces)
        const reqTR = trData.maxTR || 0
        setRequiredTR(reqTR)
        if (reqTR > 0) {
          setRequirements(prev => ({
            ...prev,
            coolingCapacity: nearestStandardTR(reqTR)
          }))
        }
      }
    } catch (error) {
      console.error("Error fetching HVAC TR data:", error)
      toast.error("Failed to fetch HVAC calculation data")
    }
  }

  // Fetch inventory items for AC systems
  const fetchInventoryItems = async () => {
    try {
      const response = await api.get("/api/inventory?tab=ac-systems&limit=100")
      if (response.data.success) {
        setInventoryItems(response.data.data.items || [])
      }
    } catch (error) {
      console.error("Error fetching inventory items:", error)
      toast.error("Failed to fetch inventory items")
    }
  }

  // Fetch already-added products from the task
  const fetchAlreadyAddedProducts = async () => {
    if (!taskId) return
    
    try {
      setFetchingTaskProducts(true)
      const response = await api.get(`/api/workflow/tasks/${taskId}`)
      
      if (response.data.success && response.data.data) {
        const task = response.data.data
        let addedProducts: any[] = []
        
        // Get selected products from the task (prioritize selectedProducts field, fallback to description)
        const taskWithProducts = task as any
        if (taskWithProducts.selectedProducts && Array.isArray(taskWithProducts.selectedProducts)) {
          addedProducts = taskWithProducts.selectedProducts
        } else if (task.description) {
          // Fallback: parse from description
          const desc = task.description as string
          if (desc.includes("[SELECTED_PRODUCTS]")) {
            try {
              const productsMatch = desc.match(/\[SELECTED_PRODUCTS\] ([\s\S]*)$/)
              if (productsMatch && productsMatch[1]) {
                addedProducts = JSON.parse(productsMatch[1])
              }
            } catch (e) {
              console.error("Error parsing selected products from description:", e)
            }
          }
        }
        
        // Extract product IDs from already-added products and store full product data
        const addedIds = new Set<string>()
        addedProducts.forEach((product: any) => {
          if (product.id) {
            addedIds.add(product.id)
          }
        })
        
        setAlreadyAddedProductIds(addedIds)
        setAlreadyAddedProducts(addedProducts) // Store full product data for deletion
      }
    } catch (error) {
      console.error("Error fetching already-added products:", error)
      // Don't show error toast - it's not critical if this fails
    } finally {
      setFetchingTaskProducts(false)
    }
  }

  // Fetch both data sources in parallel
  const fetchInitialData = async () => {
    setInitialLoading(true)
    try {
      await Promise.all([
        fetchHvacData(),
        fetchInventoryItems()
      ])
    } finally {
      setInitialLoading(false)
    }
  }

  // Filter inventory items based on requirements
  const filterInventoryItems = () => {
    let filtered = [...inventoryItems]

    // Filter by search term
    if (requirements.search) {
      const searchTerm = requirements.search.toLowerCase()
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(searchTerm) ||
        item.description?.toLowerCase().includes(searchTerm) ||
        item.brand?.toLowerCase().includes(searchTerm) ||
        item.model?.toLowerCase().includes(searchTerm) ||
        item.sku?.toLowerCase().includes(searchTerm)
      )
    }

    // Filter by cooling capacity (if specified)
    if (requirements.coolingCapacity) {
      const capacityReq = parseFloat(requirements.coolingCapacity)
      if (!isNaN(capacityReq) && capacityReq > 0) {
        // Get items with capacity (prioritizing database capacity)
        let byCap = filtered
          .map(it => ({
            it,
            cap: getItemCapacityTR(it),
            hasDbCapacity: it.capacity && it.capacity > 0 // Track if from database
          }))
          .filter(x => x.cap && x.cap > 0) as Array<{ it: InventoryItem; cap: number; hasDbCapacity: boolean }>

        const within = byCap.filter(x => Math.abs(x.cap - capacityReq) <= 0.2 * capacityReq)
        let chosen = within.length > 0 ? within : byCap // fallback to all with capacity if none within

        // Sort: prioritize database capacity, then by closeness to required, then by price
        chosen.sort((a, b) => {
          // First, prioritize items with database capacity
          if (a.hasDbCapacity !== b.hasDbCapacity) {
            return a.hasDbCapacity ? -1 : 1
          }
          // Then sort by closeness to required capacity
          const diff = Math.abs(a.cap - capacityReq) - Math.abs(b.cap - capacityReq)
          if (diff !== 0) return diff
          // Finally, sort by price (ascending)
          const pa = a.it.unitPrice ?? Number.POSITIVE_INFINITY
          const pb = b.it.unitPrice ?? Number.POSITIVE_INFINITY
          return pa - pb
        })

        filtered = chosen.map(x => x.it)
      }
    }

    // Filter by brand preference
    if (requirements.brand && requirements.brand !== "any") {
      filtered = filtered.filter(item =>
        item.brand?.toLowerCase() === requirements.brand.toLowerCase()
      )
    }

    // Filter by budget
    if (requirements.budget) {
      const budget = parseInt(requirements.budget)
      filtered = filtered.filter(item =>
        !item.unitPrice || item.unitPrice <= budget
      )
    }

    // Filter by room type/application (if specified)
    if (requirements.roomType) {
      // Placeholder: could map certain models to applications
    }

    setFilteredItems(filtered)
  }

  const handleInputChange = (field: string, value: string) => {
    setRequirements((prev) => ({ ...prev, [field]: value }))
  }

  const handleItemSelection = (itemId: string, checked: boolean) => {
    // Prevent selecting items that are already added to the task
    if (checked && alreadyAddedProductIds.has(itemId)) {
      toast.error("This item is already added to the task")
      return
    }
    
    if (checked) {
      setSelectedItems(prev => [...prev, itemId])
    } else {
      setSelectedItems(prev => prev.filter(id => id !== itemId))
    }
  }

  // Handle deleting an already-added product from the recommendations page
  const handleDeleteAlreadyAdded = async (productId: string) => {
    if (!taskId) {
      toast.error("No task selected")
      return
    }

    try {
      setDeletingProductId(productId)
      
      // Get current already-added products and remove the one being deleted
      const updatedProducts = alreadyAddedProducts.filter((product: any) => product.id !== productId)
      
      // Call API to update the task with the updated products array
      const response = await api.post(`/api/workflow-tasks/${taskId}/update-products`, {
        selectedProducts: updatedProducts
      })

      if (response.data.success) {
        toast.success("Product removed successfully")
        // Refresh the already-added products list
        await fetchAlreadyAddedProducts()
      } else {
        toast.error(response.data.error || "Failed to remove product")
      }
    } catch (error: any) {
      console.error("Error deleting product:", error)
      toast.error(error.response?.data?.error || "Failed to remove product")
    } finally {
      setDeletingProductId(null)
    }
  }

  const handleCombinationSelection = (combination: MachineCombination, checked: boolean) => {
    if (checked) {
      // Select all items in the combination
      const itemIds = combination.items.map(item => item.id)
      setSelectedItems(prev => {
        const newSelection = [...prev]
        itemIds.forEach(id => {
          if (!newSelection.includes(id)) {
            newSelection.push(id)
          }
        })
        return newSelection
      })
    } else {
      // Deselect all items in the combination
      const itemIds = combination.items.map(item => item.id)
      setSelectedItems(prev => prev.filter(id => !itemIds.includes(id)))
    }
  }

  const isCombinationSelected = (combination: MachineCombination): boolean => {
    return combination.items.every(item => selectedItems.includes(item.id))
  }

  // Generate all combinations of machines (2-5 machines)
  const generateCombinations = (
    items: Array<{ item: InventoryItem; capacity: number }>,
    requiredTR: number,
    maxCombinations: number = 10,
    maxOversizePercent: number = 20
  ): MachineCombination[] => {
    const combinations: MachineCombination[] = []
    const maxMachines = 5

    // Limit items to top candidates to improve performance
    const candidateItems = items.slice(0, 20) // Consider top 20 items by capacity

    // Helper to generate combinations recursively
    const generateRecursive = (
      current: Array<{ item: InventoryItem; capacity: number }>,
      startIndex: number,
      remainingMachines: number
    ) => {
      if (combinations.length >= maxCombinations) return

      const currentTotal = current.reduce((sum, x) => sum + x.capacity, 0)

      // If we meet or exceed the requirement, add this combination
      if (currentTotal >= requiredTR) {
        const oversizePercent = ((currentTotal - requiredTR) / requiredTR) * 100

        // Only add if oversize is acceptable
        if (oversizePercent <= maxOversizePercent) {
          const totalPrice = current.reduce((sum, x) => sum + (x.item.unitPrice || 0), 0)
          // Generate explanation - will be enhanced by AI if available
          const explanation = current.length > 1
            ? `⚠️ Multi-unit system required: Single unit capacity insufficient for ${requiredTR.toFixed(2)} TR requirement. This ${current.length}-unit combination provides ${currentTotal.toFixed(2)} TR coverage with ${oversizePercent.toFixed(1)}% oversizing.`
            : undefined

          combinations.push({
            items: current.map(x => x.item),
            totalCapacity: currentTotal,
            totalPrice,
            oversizePercent,
            explanation
          })
        }
        return
      }

      // If we've used max machines or run out of items, stop
      if (remainingMachines === 0 || startIndex >= candidateItems.length) return

      // Try adding each remaining item
      for (let i = startIndex; i < candidateItems.length && combinations.length < maxCombinations; i++) {
        generateRecursive([...current, candidateItems[i]], i + 1, remainingMachines - 1)
      }
    }

    // Generate combinations starting from 2 machines up to maxMachines
    for (let numMachines = 2; numMachines <= maxMachines && combinations.length < maxCombinations; numMachines++) {
      generateRecursive([], 0, numMachines)
    }

    // Remove duplicate combinations (same items, regardless of order)
    const uniqueCombinations = new Map<string, MachineCombination>()
    for (const combo of combinations) {
      // Create unique key from sorted item IDs
      const itemIds = combo.items.map(item => item.id).sort().join('+')
      if (!uniqueCombinations.has(itemIds)) {
        uniqueCombinations.set(itemIds, combo)
      } else {
        // If duplicate exists, keep the one with better metrics (lower oversize or price)
        const existing = uniqueCombinations.get(itemIds)!
        if (combo.oversizePercent < existing.oversizePercent ||
          (combo.oversizePercent === existing.oversizePercent && combo.totalPrice < existing.totalPrice)) {
          uniqueCombinations.set(itemIds, combo)
        }
      }
    }
    const deduplicatedCombinations = Array.from(uniqueCombinations.values())

    // Sort: prioritize combinations with database capacity, then by minimal oversize, then by total price
    deduplicatedCombinations.sort((a, b) => {
      // Count items with database capacity in each combination
      const aDbCapacityCount = a.items.filter(it => it.capacity && it.capacity > 0).length
      const bDbCapacityCount = b.items.filter(it => it.capacity && it.capacity > 0).length

      // First, prioritize combinations with more database capacity items
      if (aDbCapacityCount !== bDbCapacityCount) {
        return bDbCapacityCount - aDbCapacityCount
      }

      // Then by minimal oversize
      if (Math.abs(a.oversizePercent - b.oversizePercent) > 0.1) {
        return a.oversizePercent - b.oversizePercent
      }

      // Finally by total price
      return a.totalPrice - b.totalPrice
    })

    return deduplicatedCombinations.slice(0, maxCombinations)
  }

  const generateRecommendations = async () => {
    try {
      setSearching(true)

      // Get items with valid capacity (prioritizing database capacity)
      const itemsWithCapacity = filteredItems
        .map(item => ({
          item,
          capacity: getItemCapacityTR(item) || 0,
          hasDbCapacity: item.capacity && item.capacity > 0 // Track if from database
        }))
        .filter(x => x.capacity > 0)
        .sort((a, b) => {
          // First, prioritize items with database capacity
          if (a.hasDbCapacity !== b.hasDbCapacity) {
            return a.hasDbCapacity ? -1 : 1
          }
          // Then sort by capacity descending
          return b.capacity - a.capacity
        })

      if (itemsWithCapacity.length === 0) {
        toast.error("No matches - Try relaxing filters or picking a nearby tonnage.")
        setShowRecommendations(true)
        setRecommendations([])
        setCombinationRecommendations([])
        setIsClosestFallback(false)
        return
      }

      // Get actual required TR (use hvacData if available, otherwise use capacity requirement)
      const reqTR = requiredTR > 0
        ? requiredTR
        : (parseFloat(requirements.coolingCapacity) || 0)

      if (reqTR === 0) {
        // No capacity requirement specified, just show filtered items
        setRecommendations(filteredItems)
        setCombinationRecommendations([])
        setIsClosestFallback(false)
        setShowRecommendations(true)
        return
      }

      // Check if any single machine can handle the load.
      // Allow up to 50% oversize for standard-sized AC units (e.g. 2 TR unit for 1.5 TR need is valid).
      // Cap at reqTR * 1.5 to avoid recommending a grossly oversized machine as "Best Match".
      const singleMachineMatches = itemsWithCapacity
        .filter(x => x.capacity >= reqTR && x.capacity <= reqTR * 1.5)
        .sort((a, b) => {
          if (a.hasDbCapacity !== b.hasDbCapacity) return a.hasDbCapacity ? -1 : 1
          return Math.abs(a.capacity - reqTR) - Math.abs(b.capacity - reqTR)
        })

      // Always generate combinations as well to provide options
      const combinations = generateCombinations(itemsWithCapacity, reqTR, 10, 20)

      if (singleMachineMatches.length > 0) {
        // Single machines can handle it - show singles as primary, but also show combinations as alternatives
        const sortedSingles = singleMachineMatches.map(x => x.item)

        setRecommendations(sortedSingles)
        // Show combinations as alternative options even when singles exist
        setCombinationRecommendations(combinations.slice(0, 3)) // Show top 3 combinations as alternatives
        setIsClosestFallback(false)
        setShowRecommendations(true)

        // Fire-and-forget AI explanations for singles and combinations
        try {
          setAiLoading(true)
          const singlesPayload = sortedSingles.map((it) => ({
            id: it.id,
            name: it.name,
            brand: it.brand,
            model: it.model,
            category: it.category,
            unitPrice: it.unitPrice,
            capacityTR: getItemCapacityTR(it) || undefined,
          }))
          const combosPayload = combinations.slice(0, 3).map((c) => ({
            itemIds: c.items.map(i => i.id),
            totalCapacity: c.totalCapacity,
            totalPrice: c.totalPrice,
          }))
          const res = await fetch('/api/ai-recommendations/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requiredTR: reqTR,
              requirements,
              singles: singlesPayload,
              combinations: combosPayload,
            }),
          })
          const data = await res.json().catch(() => null)
          if (data?.success) {
            if (data?.data?.singleExplanations) {
              setAiSingleNotes(data.data.singleExplanations)
            }
            if (data?.data?.combinationExplanations) {
              setAiComboNotes(data.data.combinationExplanations)
              // Merge AI explanations into UI
              setCombinationRecommendations(prev => prev.map((c) => {
                const key = c.items.map(i => i.id).join('+')
                const ai = data.data.combinationExplanations[key]
                return ai ? { ...c, explanation: ai } : c
              }))
            }
          }
        } catch (_) {
          // ignore AI failures silently
        } finally {
          setAiLoading(false)
        }
        return
      }

      // No single machine can handle it - show combinations as primary recommendations

      if (combinations.length === 0) {
        // Even combinations can't meet requirement - show closest single machines as fallback
        // Sort by proximity to reqTR so the nearest capacity unit appears first
        const closestSingles = [...itemsWithCapacity]
          .sort((a, b) => {
            if (a.hasDbCapacity !== b.hasDbCapacity) return a.hasDbCapacity ? -1 : 1
            return Math.abs(a.capacity - reqTR) - Math.abs(b.capacity - reqTR)
          })
          .slice(0, 5)
          .map(x => x.item)

        setRecommendations(closestSingles)
        setCombinationRecommendations([])
        setIsClosestFallback(true)
      } else {
        setIsClosestFallback(false)
        // Show combinations
        setRecommendations([])
        setCombinationRecommendations(combinations)

        // Fire-and-forget AI explanations for combinations
        try {
          setAiLoading(true)
          const combosPayload = combinations.map((c) => ({
            itemIds: c.items.map(i => i.id),
            totalCapacity: c.totalCapacity,
            totalPrice: c.totalPrice,
          }))
          const res = await fetch('/api/ai-recommendations/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requiredTR: reqTR,
              requirements,
              singles: [],
              combinations: combosPayload,
            }),
          })
          const data = await res.json().catch(() => null)
          if (data?.success && data?.data?.combinationExplanations) {
            setAiComboNotes(data.data.combinationExplanations)
            // Merge AI explanations into UI where possible
            setCombinationRecommendations(prev => prev.map((c) => {
              const key = c.items.map(i => i.id).join('+')
              const ai = data.data.combinationExplanations[key]
              return ai ? { ...c, explanation: ai } : c
            }))
          }
        } catch (_) {
          // ignore
        } finally {
          setAiLoading(false)
        }
      }

      setShowRecommendations(true)
    } finally {
      setSearching(false)
    }
  }

  const addToTask = async () => {
    if (selectedItems.length === 0) {
      toast.error("No items selected - Please select at least one item to add to the task.")
      return
    }

    if (!taskId) {
      toast.error("No task selected - Please navigate from a task to use this feature.")
      return
    }

    try {
      setAddingToTask(true)
      // Get the selected products data with derived capacity
      const selectedProducts = selectedItems.map(itemId => {
        const item = inventoryItems.find(i => i.id === itemId)
        const cap = item ? getItemCapacityTR(item) : null
        return {
          id: item?.id,
          name: item?.name,
          brand: item?.brand,
          capacity: cap ?? undefined,
          efficiency: item?.specifications || 'Standard',
          price: item?.unitPrice,
          type: item?.category
        }
      })

      // Call the API to update the task
      const response = await fetch(`/api/workflow-tasks/${taskId}/update-products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ selectedProducts })
      })

      if (!response.ok) {
        throw new Error('Failed to add products to task')
      }

      const result = await response.json()

      if (result.success) {
        // Get product count from response
        const productCount = result.productCount || selectedProducts.length
        
        // Refresh the already-added products list
        await fetchAlreadyAddedProducts()
        
        // For display purposes, show success message
        // (The API handles merging/adding automatically, avoiding duplicates)
        toast.success(`${selectedProducts.length} product(s) added to the task successfully.`)
      } else {
        throw new Error(result.error || 'Failed to add products to task')
      }

      // Clear selection and show success message
      setSelectedItems([])
      setShowSuccessMessage(true)

      // Redirect back to the project after a short delay
      setTimeout(() => {
        if (projectId) {
          router.push(`/projects/${projectId}?tab=stages&stage=system-type-recommendation`)
        }
      }, 2000)

    } catch (error) {
      console.error('Error adding products to task:', error)
      toast.error("Failed to add products to the task. Please try again.")
    } finally {
      setAddingToTask(false)
    }
  }

  const getEfficiencyColor = (efficiency: string) => {
    switch (efficiency) {
      case "Premium":
        return "bg-secondary text-secondary-foreground border border-border"
      case "Very High":
        return "bg-secondary text-secondary-foreground border border-border"
      case "High":
        return "bg-secondary text-secondary-foreground border border-border"
      default:
        return "bg-secondary text-secondary-foreground border border-border"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800"
      case "inactive":
        return "bg-gray-100 text-gray-800"
      case "discontinued":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const renderDerivedCapacity = (item: InventoryItem) => {
    const cap = getItemCapacityTR(item)
    return cap ? (
      <Badge variant="outline" className="ml-2">{cap} TR</Badge>
    ) : null
  }

  // Show animated loader while initial data is loading or while searching
  if (initialLoading || searching) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-6">


          {/* Loading Text */}
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-gray-900">
              {initialLoading ? 'Finding the best AC units for your project' : 'Generating Recommendations...'}
            </h3>
            <p className="text-sm text-gray-500">
              {initialLoading
                ? 'Fetching HVAC TR values and inventory items'
                : 'Finding the best AC units for your project'}
            </p>
          </div>

          {/* Progress dots */}
          <div className="flex justify-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (projectId) {
              router.push(`/projects/${projectId}?tab=stages&stage=system-type-recommendation`)
            } else {
              router.back()
            }
          }}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AC Unit Recommendations</h1>
          <p className="text-muted-foreground">
            Get personalized AC unit recommendations based on your project requirements and heat load calculations.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Requirements Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5" />
              Project Requirements
            </CardTitle>
            <CardDescription>Enter your project specifications to get tailored recommendations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search Products</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="search"
                  placeholder="Search by name, brand, model..."
                  value={requirements.search}
                  onChange={(e) => handleInputChange("search", e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Required Cooling Capacity</Label>
              <Select
                value={requirements.coolingCapacity}
                onValueChange={(v) => {
                  handleInputChange("coolingCapacity", v)
                  const n = parseFloat(v)
                  if (!isNaN(n) && n > 0) setRequiredTR(n)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select capacity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Ton</SelectItem>
                  <SelectItem value="1.5">1.5 Tons</SelectItem>
                  <SelectItem value="2">2 Tons</SelectItem>
                  <SelectItem value="2.5">2.5 Tons</SelectItem>
                  <SelectItem value="3">3 Tons</SelectItem>
                  <SelectItem value="3.5">3.5 Tons</SelectItem>
                  <SelectItem value="4">4 Tons</SelectItem>
                  <SelectItem value="5">5 Tons</SelectItem>
                  <SelectItem value="6">6 Tons</SelectItem>
                  <SelectItem value="8">8 Tons</SelectItem>
                  <SelectItem value="10">10 Tons</SelectItem>
                  <SelectItem value="12">12 Tons</SelectItem>
                  <SelectItem value="16">16 Tons</SelectItem>
                  <SelectItem value="20">20 Tons</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Application Type</Label>
              <Select
                value={requirements.roomType}
                onValueChange={(v) => handleInputChange("roomType", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select application" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="residential">Residential Home</SelectItem>
                  <SelectItem value="office">Office Building</SelectItem>
                  <SelectItem value="retail">Retail Space</SelectItem>
                  <SelectItem value="industrial">Industrial Facility</SelectItem>
                  <SelectItem value="healthcare">Healthcare Facility</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Budget Range</Label>
              <Select
                value={requirements.budget}
                onValueChange={(v) => handleInputChange("budget", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select budget" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2000">Under {formatCurrency(2000)}</SelectItem>
                  <SelectItem value="3000">{formatCurrency(2000)} - {formatCurrency(3000)}</SelectItem>
                  <SelectItem value="4000">{formatCurrency(3000)} - {formatCurrency(4000)}</SelectItem>
                  <SelectItem value="5000">{formatCurrency(4000)} - {formatCurrency(5000)}</SelectItem>
                  <SelectItem value="10000">Above {formatCurrency(5000)}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Efficiency Priority</Label>
              <Select
                value={requirements.efficiency}
                onValueChange={(v) => handleInputChange("efficiency", v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard Efficiency</SelectItem>
                  <SelectItem value="high">High Efficiency</SelectItem>
                  <SelectItem value="premium">Premium Efficiency</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Preferred Brand</Label>
              <Select
                value={requirements.brand || "any"}
                onValueChange={(v) => handleInputChange("brand", v === "any" ? "" : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Any brand" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any Brand</SelectItem>
                  <SelectItem value="carrier">Carrier</SelectItem>
                  <SelectItem value="trane">Trane</SelectItem>
                  <SelectItem value="goodman">Goodman</SelectItem>
                  <SelectItem value="lennox">Lennox</SelectItem>
                  <SelectItem value="rheem">Rheem</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={generateRecommendations} className="w-full" size="lg" disabled={searching || loading}>
              {searching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Cpu className="mr-2 h-4 w-4" />}
              {searching ? "Finding matches..." : "Get Recommendations"}
            </Button>
          </CardContent>
        </Card>

        {/* Recommendations Results */}
        <div className="lg:col-span-2">
          {showRecommendations ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">Recommended AC Units</h2>
                <Badge variant="outline">
                  {recommendations.length + combinationRecommendations.length} {combinationRecommendations.length > 0 ? 'combination(s)' : 'match(es)'} found
                </Badge>
              </div>

              {recommendations.length === 0 && combinationRecommendations.length === 0 ? (
                <Card>
                  <CardContent className="py-12">
                    <div className="text-center text-muted-foreground">
                      <Cpu className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-medium mb-2">No matches found</h3>
                      <p className="text-sm">
                        Try adjusting your search criteria or requirements to find matching AC units.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Show banner when no exact match exists — only closest options are shown */}
                  {isClosestFallback && requiredTR > 0 && (
                    <Card className="border-border bg-muted/50">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground mb-1">Showing Closest Available Options</h3>
                            <p className="text-sm text-muted-foreground">
                              No single unit or combination can meet the required <strong>{requiredTR.toFixed(2)} TR</strong> exactly.
                              The options below are the closest available units from your inventory.
                              Consider adding more inventory items or adjusting the capacity requirement.
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Show banner when combinations are primary recommendations */}
                  {recommendations.length === 0 && combinationRecommendations.length > 0 && requiredTR > 0 && !isClosestFallback && (
                    <Card className="border-amber-200 bg-amber-50">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <Cpu className="h-5 w-5 text-amber-600" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-amber-900 mb-1">Multi-Unit System Required</h3>
                            <p className="text-sm text-amber-800">
                              No single AC unit can meet the required cooling capacity of <strong>{requiredTR.toFixed(2)} TR</strong>.
                              The following multi-unit combinations provide the necessary cooling capacity to meet your project requirements.
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Single Machine Recommendations */}
                  {recommendations.map((item, index) => {
                    const isAlreadyAdded = alreadyAddedProductIds.has(item.id)
                    const isSelected = selectedItems.includes(item.id)
                    
                    return (
                      <Card
                        key={item.id}
                        className={`${
                          index === 0 && !isClosestFallback ? "border-blue-500 shadow-lg" :
                          index === 0 && isClosestFallback ? "border-blue-300 shadow-md" :
                          isAlreadyAdded ? "border-green-500" : ""
                        }`}
                      >
                        <CardHeader>
                          <div className="flex justify-between items-start">
                            <div>
                              <CardTitle className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  {item.name}
                                  {renderDerivedCapacity(item)}
                                  {index === 0 && !isClosestFallback && <Badge className="bg-blue-600 text-white">Best Match</Badge>}
                                  {index === 0 && isClosestFallback && <Badge className="bg-blue-400 text-white">Closest Match</Badge>}
                                  {isAlreadyAdded && (
                                    <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                                      Already Added
                                    </Badge>
                                  )}
                                </div>
                                {isAlreadyAdded && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeleteAlreadyAdded(item.id)}
                                    disabled={deletingProductId === item.id}
                                    className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Remove from task"
                                  >
                                    {deletingProductId === item.id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3 w-3" />
                                    )}
                                  </Button>
                                )}
                              </CardTitle>
                              <CardDescription>
                                {item.category} • {item.brand && `${item.brand} `}{item.model && `${item.model}`}
                              </CardDescription>
                            </div>
                            <div className="text-right">
                              {item.unitPrice && (
                                <div className="text-2xl font-bold">{formatCurrency(item.unitPrice)}</div>
                              )}
                              <Badge className={getStatusColor(item.status)} variant="outline">
                                {item.status}
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex items-center gap-4">
                            <Badge variant="outline">{item.category}</Badge>
                            {item.sku && (
                              <div className="text-sm text-muted-foreground">
                                SKU: {item.sku}
                              </div>
                            )}
                          </div>

                          {item.description && (
                            <div>
                              <h4 className="font-medium mb-2">Description:</h4>
                              <p className="text-sm text-muted-foreground">{item.description}</p>
                            </div>
                          )}

                          {item.specifications && (
                            <div>
                              <h4 className="font-medium mb-2">Specifications:</h4>
                              <p className="text-sm text-muted-foreground">{item.specifications}</p>
                            </div>
                          )}

                          {/* AI explanation for single unit (if available) */}
                          {aiSingleNotes[item.id] && (
                            <div className="bg-muted border border-border rounded-md p-3">
                              <p className="text-sm text-foreground">{aiSingleNotes[item.id]}</p>
                            </div>
                          )}

                          <Separator />

                          <div className="flex justify-between items-center flex-wrap gap-2">
                            <div className="text-sm text-muted-foreground">
                              Stock: {item.quantity} {item.unit}
                            </div>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm">
                                <ExternalLink className="mr-2 h-4 w-4" />
                                View Details
                              </Button>
                              <Button 
                                size="sm" 
                                disabled={isAlreadyAdded}
                                onClick={() => handleItemSelection(item.id, !isSelected)}
                              >
                                <ShoppingCart className="mr-2 h-4 w-4" />
                                {isAlreadyAdded ? 'Already Added' : isSelected ? 'Remove' : 'Add to Task'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )})}

                  {/* Multi-Machine Combinations */}
                  {combinationRecommendations.map((combination, index) => {
                    const isSelected = isCombinationSelected(combination)
                    return (
                      <Card key={`combination-${index}`} className={index === 0 && recommendations.length === 0 ? "border-blue-500 shadow-lg" : ""}>
                        <CardHeader>
                          <div className="flex justify-between items-start">
                            <div>
                              <CardTitle className="flex items-center gap-2">
                                {combination.items.length}-Unit Combination
                                <Badge variant="outline" className="ml-2">
                                  {combination.totalCapacity.toFixed(2)} TR
                                </Badge>
                                {requiredTR > 0 && (
                                  <Badge variant="secondary" className="ml-2">
                                    {requiredTR.toFixed(2)} TR required
                                  </Badge>
                                )}
                                {index === 0 && recommendations.length === 0 && (
                                  <Badge className="bg-blue-600 text-white ml-2">Best Match</Badge>
                                )}
                              </CardTitle>
                              {/* <CardDescription>
                                {combination.explanation || "Multi-unit system to meet cooling requirements"}
                              </CardDescription> */}
                            </div>
                            <div className="text-right">
                              {combination.totalPrice > 0 && (
                                <div className="text-2xl font-bold">{formatCurrency(combination.totalPrice)}</div>
                              )}
                              <Badge variant="outline" className="mt-2">
                                {combination.items.length} units
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            {/* {combination.explanation && (
                              <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                                <p className="text-sm text-blue-800">{combination.explanation}</p>
                              </div>
                            )} */}

                            <div>
                              <h4 className="font-medium mb-3">Machines in this combination:</h4>
                              <div className="space-y-2">
                                {combination.items.map((item, itemIndex) => {
                                  const isItemAlreadyAdded = alreadyAddedProductIds.has(item.id)
                                  return (
                                    <div 
                                      key={item.id} 
                                      className={`flex items-center justify-between p-3 border rounded-md ${
                                        isItemAlreadyAdded ? 'bg-green-50 border-green-300' : ''
                                      }`}
                                    >
                                      <div className="flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            <div className="font-medium text-sm">{item.name}</div>
                                            {isItemAlreadyAdded && (
                                              <Badge variant="outline" className="text-xs bg-green-100 text-green-800 border-green-200">
                                                Already Added
                                              </Badge>
                                            )}
                                          </div>
                                          {isItemAlreadyAdded && (
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() => handleDeleteAlreadyAdded(item.id)}
                                              disabled={deletingProductId === item.id}
                                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                              title="Remove from task"
                                            >
                                              {deletingProductId === item.id ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                              ) : (
                                                <Trash2 className="h-3 w-3" />
                                              )}
                                            </Button>
                                          )}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                          {item.brand && `${item.brand} `}{item.model && `${item.model}`}
                                          {item.category && ` • ${item.category}`}
                                        </div>
                                        <div className="mt-1 flex items-center gap-2">
                                          {renderDerivedCapacity(item)}
                                          {item.unitPrice && (
                                            <span className="text-xs text-muted-foreground">
                                              {formatCurrency(item.unitPrice)}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>

                            <Separator />

                            <div className="flex justify-between items-center flex-wrap gap-2">
                              <div className="text-sm text-muted-foreground space-y-1">
                                <div>Total Capacity: <strong>{combination.totalCapacity.toFixed(2)} TR</strong></div>
                                {requiredTR > 0 && (
                                  <div>Coverage: <strong>{((combination.totalCapacity / requiredTR) * 100).toFixed(1)}%</strong></div>
                                )}
                                {combination.oversizePercent > 0 && (
                                  <div>Oversizing: <strong>{combination.oversizePercent.toFixed(1)}%</strong></div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleCombinationSelection(combination, !isSelected)}
                                  variant={isSelected ? "outline" : "default"}
                                >
                                  <ShoppingCart className="mr-2 h-4 w-4" />
                                  {isSelected ? 'Remove All' : 'Add All to Task'}
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </>
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12">
                <div className="text-center text-muted-foreground">
                  <Cpu className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-medium mb-2">Ready for Recommendations</h3>
                  <p className="text-sm">
                    Fill out the requirements form and click "Get Recommendations" to see personalized AC unit
                    suggestions.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Inventory Items Selection */}
      {filteredItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Available AC Systems from Inventory
            </CardTitle>
            <CardDescription>
              Select items from your inventory to add to the task. {selectedItems.length > 0 && `${selectedItems.length} item(s) selected`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredItems.map((item) => {
                  const isAlreadyAdded = alreadyAddedProductIds.has(item.id)
                  const isSelected = selectedItems.includes(item.id)
                  
                  return (
                    <Card 
                      key={item.id} 
                      className={`${
                        isSelected ? 'border-primary bg-primary/10' :
                        isAlreadyAdded ? 'border-green-500 bg-green-500/10' : ''
                      }`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={isSelected}
                            disabled={isAlreadyAdded}
                            onCheckedChange={(checked) => handleItemSelection(item.id, checked as boolean)}
                          />
                          <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <h4 className="font-medium text-sm">
                                  {item.name}
                                  {renderDerivedCapacity(item)}
                                </h4>
                                {isAlreadyAdded && (
                                  <Badge variant="outline" className="text-xs bg-green-100 text-green-800 border-green-200">
                                    Already Added
                                  </Badge>
                                )}
                              </div>
                              {isAlreadyAdded && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteAlreadyAdded(item.id)}
                                  disabled={deletingProductId === item.id}
                                  className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Remove from task"
                                >
                                  {deletingProductId === item.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3 w-3" />
                                  )}
                                </Button>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {item.brand && `${item.brand} `}{item.model && `${item.model}`}
                            </p>
                            <div className="mt-2 space-y-1">
                              <Badge variant="outline" className="text-xs">{item.category}</Badge>
                              {item.unitPrice && (
                                <div className="text-xs text-green-600 font-medium">
                                  {formatCurrency(item.unitPrice)}
                                </div>
                              )}
                              <div className="text-xs text-gray-500">
                                Stock: {item.quantity} {item.unit}
                              </div>
                              <Badge className={`text-xs ${getStatusColor(item.status)}`}>
                                {item.status}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              {selectedItems.length > 0 && (
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button variant="outline" onClick={() => setSelectedItems([])}>
                    Clear Selection
                  </Button>
                  <Button onClick={addToTask} disabled={addingToTask}>
                    {addingToTask ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {addingToTask ? "Adding to Task..." : "Add to Task"}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Success Message */}
      {showSuccessMessage && (
        <Card className="border-green-500/40 bg-green-50 dark:bg-green-500/10">
          <CardContent className="p-6 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-green-800 dark:text-white mb-2">Products Added Successfully!</h3>
            <p className="text-green-700 dark:text-white/80 mb-4">
              The selected products have been added to your task. You will be redirected back to the project page shortly.
            </p>
            <Button
              variant="outline"
              onClick={() => router.push(`/projects/${projectId}?tab=stages&stage=system-type-recommendation`)}
              className="border-green-300 dark:border-white/30 text-green-700 dark:text-white hover:bg-green-100 dark:hover:bg-white/10"
            >
              Go to Project
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Comparison Tool */}
      {showRecommendations && (recommendations.length > 1 || combinationRecommendations.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Quick Comparison</CardTitle>
            <CardDescription>Compare key specifications of recommended units</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollableTable>
              <table className="w-full text-sm min-w-[900px]">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Product / Combination</th>
                    <th className="text-left p-2">Capacity</th>
                    <th className="text-left p-2">Type</th>
                    <th className="text-left p-2">Units</th>
                    <th className="text-left p-2">Price</th>
                    <th className="text-left p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recommendations.slice(0, 4).map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="p-2 font-medium">{item.name}</td>
                      <td className="p-2">{getItemCapacityTR(item) ?? '—'} {getItemCapacityTR(item) ? 'TR' : ''}</td>
                      <td className="p-2">Single Unit</td>
                      <td className="p-2">1</td>
                      <td className="p-2">{item.unitPrice ? formatCurrency(item.unitPrice) : ''}</td>
                      <td className="p-2">
                        <Badge className={getStatusColor(item.status)} variant="outline">
                          {item.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {combinationRecommendations.slice(0, 4).map((combination, idx) => (
                    <tr key={`combo-${idx}`} className="border-b">
                      <td className="p-2 font-medium">{combination.items.length}-Unit Combination</td>
                      <td className="p-2">{combination.totalCapacity.toFixed(2)} TR</td>
                      <td className="p-2">Multi-Unit</td>
                      <td className="p-2">{combination.items.length}</td>
                      <td className="p-2">{combination.totalPrice > 0 ? formatCurrency(combination.totalPrice) : 'N/A'}</td>
                      <td className="p-2">
                        <Badge variant="outline">Combination</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollableTable>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
