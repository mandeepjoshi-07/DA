'use client'

import { useState, useEffect } from 'react'
import { usePreferences } from '@/lib/contexts/preferences-context'
import { UnitSystem } from '@/lib/constants/preferences'
import api from '@/lib/axios'

/**
 * Resolves the correct unit system for a project page.
 * Priority: project.unitSystem (stored at creation) → company unitSystem at creation time → 'Imperial'
 *
 * Once a project has a unitSystem set, it is NEVER overridden by live settings changes.
 * The API at /api/projects/:id resolves project.unitSystem || company.unitSystem,
 * so the returned value is already the correct locked-in unit for this project.
 *
 * If no projectId, falls back to live preferences (e.g. standalone calculator pages).
 */
export function useProjectUnitSystem(projectId: string | null | undefined): {
  unitSystem: UnitSystem
  isLoading: boolean
} {
  const { preferences, isLoading: preferencesLoading } = usePreferences()
  const [projectUnit, setProjectUnit] = useState<UnitSystem | null>(null)
  const [isFetching, setIsFetching] = useState(false)

  useEffect(() => {
    if (!projectId) {
      setProjectUnit(null)
      return
    }

    let cancelled = false
    setIsFetching(true)

    api.get(`/api/projects/${projectId}`)
      .then((res) => {
        if (cancelled) return
        // The API already resolves: project.unitSystem || company.unitSystem || 'Imperial'
        // This value is the locked-in unit for this project — never use live preferences after this
        const unit = res.data?.data?.unitSystem
        if (unit === 'SI' || unit === 'Imperial') {
          setProjectUnit(unit as UnitSystem)
        } else {
          // API returned something unexpected — safe fallback
          setProjectUnit(UnitSystem.IMPERIAL)
        }
      })
      .catch(() => {
        // Network error — fall back to Imperial, not live preferences
        setProjectUnit(UnitSystem.IMPERIAL)
      })
      .finally(() => { if (!cancelled) setIsFetching(false) })

    return () => { cancelled = true }
  }, [projectId])

  const unitSystem: UnitSystem = projectId
    ? (projectUnit ?? UnitSystem.IMPERIAL)          // project context: use project's locked unit only
    : (preferences?.unitSystem ?? UnitSystem.IMPERIAL) // no project: use live settings (standalone pages)

  return {
    unitSystem,
    isLoading: isFetching || (projectId ? false : preferencesLoading),
  }
}
