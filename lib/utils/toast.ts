import { toast } from "sonner"

/**
 * Generate consistent toast ID from message to prevent duplicates
 * When the same message is shown multiple times, Sonner will replace the existing toast
 */
const generateToastId = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info'): string => {
  // Create a consistent ID from the message by normalizing it
  const normalized = message
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/[^a-z0-9-]/gi, '') // Remove special characters
    .toLowerCase()
    .substring(0, 50) // Limit length
  return `${type}-${normalized}`
}

/**
 * Show success toast with automatic deduplication
 * If the same message is shown multiple times, it will replace the existing toast
 */
export const showSuccessToast = (message: string, options?: Parameters<typeof toast.success>[1]) => {
  const toastId = generateToastId(message, 'success')
  return toast.success(message, {
    id: toastId,
    ...options,
  })
}

/**
 * Show error toast with automatic deduplication
 * If the same message is shown multiple times, it will replace the existing toast
 */
export const showErrorToast = (message: string, options?: Parameters<typeof toast.error>[1]) => {
  const toastId = generateToastId(message, 'error')
  return toast.error(message, {
    id: toastId,
    ...options,
  })
}

/**
 * Show info toast with automatic deduplication
 */
export const showInfoToast = (message: string, options?: Parameters<typeof toast.info>[1]) => {
  const toastId = generateToastId(message, 'info')
  return toast.info(message, {
    id: toastId,
    ...options,
  })
}

/**
 * Show warning toast with automatic deduplication
 */
export const showWarningToast = (message: string, options?: Parameters<typeof toast.warning>[1]) => {
  const toastId = generateToastId(message, 'warning')
  return toast.warning(message, {
    id: toastId,
    ...options,
  })
}

// Re-export the original toast for cases where custom IDs are needed
export { toast }

