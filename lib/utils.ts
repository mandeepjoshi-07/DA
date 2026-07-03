import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function isSuperAdmin(user: any): boolean {
  return user?.role === 'super-admin' || user?.role === 'super_admin'
}

export function hasRole(user: any, role: string): boolean {
  return user?.role === role
}

export function hasAnyRole(user: any, roles: string[]): boolean {
  return roles.includes(user?.role)
}

/**
 * Formats text by removing underscores and capitalizing the first letter of each word
 * @param text - The text to format (e.g., "Worker_check_out" or "worker_check_in")
 * @returns Formatted text (e.g., "Worker Check Out" or "Worker Check In")
 */
export function formatStatusText(text: string): string {
  if (!text) return text
  
  return text
    .replace(/_/g, ' ') // Replace underscores with spaces
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}