"use client"

import { useState, useCallback } from "react"

interface UsePaginationProps {
  initialPage?: number
  initialLimit?: number
  initialSearch?: string
  initialSortBy?: string
  initialSortOrder?: "asc" | "desc"
}

export function usePagination({
  initialPage = 1,
  initialLimit = 10,
  initialSearch = "",
  initialSortBy = "createdAt",
  initialSortOrder = "desc",
}: UsePaginationProps = {}) {
  const [page, setPage] = useState(initialPage)
  const [limit, setLimit] = useState(initialLimit)
  const [search, setSearch] = useState(initialSearch)
  const [sortBy, setSortBy] = useState(initialSortBy)
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(initialSortOrder)

  const reset = useCallback(() => {
    setPage(1)
    setLimit(10)
    setSearch("")
    setSortBy("createdAt")
    setSortOrder("desc")
  }, [])

  const goToPage = useCallback((newPage: number) => {
    setPage(newPage)
  }, [])

  const changeLimit = useCallback((newLimit: number) => {
    setLimit(newLimit)
    setPage(1) // Reset to first page when changing limit
  }, [])

  const updateSearch = useCallback((newSearch: string) => {
    setSearch(newSearch)
    setPage(1) // Reset to first page when searching
  }, [])

  const updateSort = useCallback(
    (newSortBy: string, newSortOrder?: "asc" | "desc") => {
      setSortBy(newSortBy)
      if (newSortOrder) {
        setSortOrder(newSortOrder)
      } else {
        // Toggle sort order if same field
        setSortOrder(sortBy === newSortBy && sortOrder === "asc" ? "desc" : "asc")
      }
      setPage(1) // Reset to first page when sorting
    },
    [sortBy, sortOrder],
  )

  return {
    page,
    limit,
    search,
    sortBy,
    sortOrder,
    setPage: goToPage,
    setLimit: changeLimit,
    setSearch: updateSearch,
    setSortBy: updateSort,
    reset,
  }
}
