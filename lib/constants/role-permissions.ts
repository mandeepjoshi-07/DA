const ALL_PERMISSIONS = [
  "DASHBOARD", "PROJECTS", "ENQUIRIES", "FINANCIAL", "OPERATIONS",
  "MANAGEMENT", "MOBILE_APP", "WORKER_TRACKING", "SUPPLIERS",
  "PURCHASE_ORDERS", "RECEIVING", "INVENTORY", "MAINTENANCE",
  "ACCOUNTS", "AI_ASSISTANT", "HRMS",
]

/**
 * Default permissions for each system role.
 * Used as fallback when no HrmsRole.defaultPermissions override exists.
 * Keys match FeatureModule enum values exactly.
 */
export const SYSTEM_ROLE_DEFAULTS: Record<string, string[]> = {
  owner:       ALL_PERMISSIONS,
  admin:       ALL_PERMISSIONS,
  super_admin: ALL_PERMISSIONS,
  manager:     ["DASHBOARD", "PROJECTS", "ENQUIRIES", "OPERATIONS", "WORKER_TRACKING", "INVENTORY"],
  hr_admin:    ["DASHBOARD", "HRMS", "MANAGEMENT"],
  technician:  ["DASHBOARD", "PROJECTS", "MOBILE_APP"],
  user:        ["DASHBOARD", "PROJECTS"],
  worker:      [],
}

/**
 * Get default permissions for a role name.
 */
export function getDefaultPermissions(role: string): string[] {
  const normalizedRole = role?.toLowerCase() || "";
  return SYSTEM_ROLE_DEFAULTS[normalizedRole] || [];
}
