"use client";

import type * as React from "react";
// Sidebar nav icons — use only stable lucide icons to avoid HMR "module factory not available" errors
import {
  ShoppingCart,
  FileText,
  Users,
  Wrench,
  FolderKanban,
  CircleGauge,
  Clock,
  Smartphone,
  Download,
  Bot,
  Calendar,
  Wallet,
  Layers,
  BookOpen,
  Receipt,
  BarChart3,
  FileBarChart,
  CreditCard,
  CheckCircle2,
  RefreshCw,
  FileCheck,
  Building,
  Briefcase,
  UserCog,
  UserCheck,
  CalendarDays,
  DollarSign,
  ClipboardList,
  Tag,
  Bell,
  Cpu,
  MapPin,
} from "lucide-react";

import { NavMain } from "@/components/nav-main";
import { CompanyDisplay } from "@/components/company-display";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFeatureLimits } from "@/hooks/use-feature-limits";
import { FeatureModule } from "@/lib/enums/feature-module";
import { UpgradeModal } from "@/components/upgrade-modal";
import { useNavPreferences } from "@/contexts/NavPreferencesContext";
import { getDefaultPermissions } from "@/lib/constants/role-permissions";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  hasTrackingAccess?: boolean;
  subscription?: any;
  subscriptionLoading?: boolean;
  hasSubscriptionAccess?: boolean;
}

export function AppSidebar({
  hasTrackingAccess = false,
  subscription,
  subscriptionLoading = false,
  hasSubscriptionAccess = true,
  ...props
}: AppSidebarProps) {
  const router = useRouter() as any;
  const { user, loading } = useAuth();
  const { hiddenNavItems, loading: navLoading } = useNavPreferences();

  // Feature limits
  const {
    canCreate,
    getCurrentCount,
    getLimit,
    showUpgradeModal,
    loading: limitsLoading,
  } = useFeatureLimits();
  const [showUpgradeModalState, setShowUpgradeModalState] = useState(false);
  const [modalFeatureName, setModalFeatureName] = useState("Projects");

  // Handle navigation with limit checks and subscription validation
  const handleNavigation = async (url: string, module?: FeatureModule) => {
    // Check subscription access first
    if (!hasSubscriptionAccess && module) {
      // Show subscription warning instead of feature limit modal
      router.push("/billing");
      return;
    }

    // Special handling for AI Assistant
    if (module === FeatureModule.AI_ASSISTANT) {
      const aiLimit = await getLimit(FeatureModule.AI_ASSISTANT);
      // AI Assistant special logic: if limit > 0, restrict access
      // If limit is null or 0, allow access
      if (aiLimit !== null && aiLimit > 0) {
        setModalFeatureName("AI Assistant");
        setShowUpgradeModalState(true);
        return;
      }
      // If limit is null or 0, allow access
      router.push(url);
      return;
    }

    if (module && !(await canCreate(module))) {
      // Set appropriate feature name based on module
      if (module === FeatureModule.PROJECTS) {
        setModalFeatureName("Projects");
      } else if (module === FeatureModule.ENQUIRIES) {
        setModalFeatureName("Enquiries");
      } else if (module === FeatureModule.INVENTORY) {
        setModalFeatureName("Items");
      } else if (module === FeatureModule.SUPPLIERS) {
        setModalFeatureName("Suppliers");
      } else if (module === FeatureModule.PURCHASE_ORDERS) {
        setModalFeatureName("Purchase Orders");
      } else if (module === FeatureModule.RECEIVING) {
        setModalFeatureName("Receiving");
      } else if (module === FeatureModule.FINANCIAL) {
        setModalFeatureName("Financial");
      } else if (module === FeatureModule.ACCOUNTS) {
        setModalFeatureName("Accounts");
      } else {
        // Fallback for any other modules
        setModalFeatureName(module.toString());
      }
      setShowUpgradeModalState(true);
      return;
    }
    router.push(url);
  };

  // Handle APK download for workers app
  const handleWorkersAppDownload = () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";

    let apkFileName: string;
    if (appUrl.includes("ductarchitect.com")) {
      apkFileName = "Duct_prod.apk";
    } else if (appUrl.includes("ductmaster.microlent.com")) {
      apkFileName = "Duct_stage.apk";
    } else {
      apkFileName = "Duct_prod.apk";
    }

    // Use API route so mobile browsers receive correct Content-Type header
    // (APK is internally a ZIP — without the header mobile browsers save it as .zip)
    window.location.href = `/api/download-apk?file=${apkFileName}`;
  };

  // Backward-compat map: old English strings (stored by super-admin panel before fix)
  // → FeatureModule keys. DB records are NOT changed — only comparison is smart.
  const LEGACY_PERMISSION_MAP: Record<string, string> = {
    "all access": "ALL",
    "project management": "PROJECTS",
    "project view": "PROJECTS",
    "inventory management": "INVENTORY",
    "inventory view": "INVENTORY",
    "user management": "MANAGEMENT",
    reports: "FINANCIAL",
    settings: "MANAGEMENT",
    "location tracking": "WORKER_TRACKING",
    "task management": "PROJECTS",
    "system management": "MANAGEMENT",
  };

  // Normalise a stored permission string to a FeatureModule key
  const normalizePermission = (p: string): string => {
    const lower = String(p).toLowerCase().trim();
    return LEGACY_PERMISSION_MAP[lower] ?? String(p).toUpperCase();
  };

  // Helper function to check if user has permission for a feature module
  const hasPermission = (module: FeatureModule): boolean => {
    // Super admin, owner and admin roles have all access
    if (
      ["super_admin", "superAdmin", "admin", "owner"].includes(user?.role || "")
    ) {
      return true;
    }
    let permissions = user?.permissions;

    // Fallback to role defaults if permissions is null/not-an-array
    if (
      !permissions ||
      !Array.isArray(permissions) ||
      permissions.length === 0
    ) {
      permissions = getDefaultPermissions(user?.role || "");
    }

    if (!permissions || !Array.isArray(permissions)) {
      return false;
    }
    const moduleStr = String(module).toUpperCase();
    // Support both legacy English strings and new FeatureModule keys
    return permissions.some((p) => {
      const normalized = normalizePermission(p);
      return normalized === moduleStr || normalized === "ALL";
    });
  };

  // Helper function to check if user has ANY of the provided permissions
  const hasAnyPermission = (modules: FeatureModule[]): boolean => {
    // Super admin, owner and admin roles have all access
    if (
      ["super_admin", "superAdmin", "admin", "owner"].includes(user?.role || "")
    ) {
      return true;
    }
    let permissions = user?.permissions;

    // Fallback to role defaults if permissions is null/not-an-array
    if (
      !permissions ||
      !Array.isArray(permissions) ||
      permissions.length === 0
    ) {
      permissions = getDefaultPermissions(user?.role || "");
    }

    if (!permissions || !Array.isArray(permissions)) {
      return false;
    }
    const normalizedUserPerms = permissions.map((p) => normalizePermission(p));
    return modules.some((module) => {
      const moduleStr = String(module).toUpperCase();
      return (
        normalizedUserPerms.includes(moduleStr) ||
        normalizedUserPerms.includes("ALL")
      );
    });
  };

  // Navigation data with custom handlers - filtered by permissions
  const allNavItems = [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: CircleGauge,
      module: FeatureModule.DASHBOARD,
    },
    {
      title: "CRM",
      url: "#",
      icon: FileText,
      module: FeatureModule.ENQUIRIES,
      items: [
        {
          title: "All Enquiries",
          url: "/enquiries",
        },
        {
          title: "New Enquiry",
          url: "/enquiries/new",
          onClick: () =>
            handleNavigation("/enquiries/new", FeatureModule.ENQUIRIES),
        },
        {
          title: "Reports & Analytics",
          url: "/enquiries/reports",
        },
        {
          title: "Quotations",
          url: "/quotations",
        },
      ],
    },
    {
      title: "Projects",
      url: "#",
      icon: FolderKanban,
      modules: [FeatureModule.PROJECTS, FeatureModule.WORKER_TRACKING], // Array of modules - show if user has ANY
      items: [
        {
          title: "All Projects",
          url: "/projects",
        },
        {
          title: "New Project",
          url: "/projects/new",
          onClick: () =>
            handleNavigation("/projects/new", FeatureModule.PROJECTS),
        },
        // {
        //   title: "Worker Tracking",
        //   url: "/dashboard/tracking",
        //   module: FeatureModule.WORKER_TRACKING,
        // },
        {
          title: "Reports & Analytics",
          url: "/projects/reports",
        },
      ],
    },
    {
      title: "Catalog & Procurement",
      url: "#",
      icon: ShoppingCart,
      modules: [
        FeatureModule.INVENTORY,
        FeatureModule.SUPPLIERS,
        FeatureModule.PURCHASE_ORDERS,
        FeatureModule.RECEIVING,
      ], // Array of modules - show if user has ANY
      items: [
        {
          title: "Items",
          url: "/items",
          module: FeatureModule.INVENTORY,
        },
        {
          title: "Suppliers",
          url: "/suppliers",
          module: FeatureModule.SUPPLIERS,
        },
        {
          title: "Purchase Orders",
          url: "/purchase-orders",
          module: FeatureModule.PURCHASE_ORDERS,
        },
        {
          title: "Delivery",
          url: "/receiving",
          module: FeatureModule.RECEIVING,
        },
        {
          title: "Inventory",
          url: "/inventory",
          module: FeatureModule.INVENTORY,
        },
        {
          title: "ABC Analysis Inventory",
          url: "/inventory/abc-analysis",
          module: FeatureModule.INVENTORY,
        },
        {
          title: "Procurement Projects",
          url: "/procurement-projects",
          module: FeatureModule.INVENTORY,
        },
        {
          title: "Stock Out",
          url: "/stock-out",
          module: FeatureModule.INVENTORY,
          onClick: () =>
            handleNavigation("/stock-out", FeatureModule.INVENTORY),
        },
        {
          title: "Returnable Items",
          url: "/stock-out/non-returnable-items",
          module: FeatureModule.INVENTORY,
        },
        {
          title: "PO Payments",
          url: "/po-payments",
          module: FeatureModule.PURCHASE_ORDERS,
        },
      ],
    },
    {
      title: "Financial",
      url: "#",
      icon: FileText,
      module: FeatureModule.FINANCIAL,
      items: [
        {
          title: "All Invoices",
          url: "/invoices",
        },
        {
          title: "New Invoice",
          url: "/invoices/new",
          onClick: () =>
            handleNavigation("/invoices/new", FeatureModule.FINANCIAL),
        },
        {
          title: "Reports",
          url: "/reports",
        },
      ],
    },
    {
      title: "Operations",
      url: "#",
      icon: Wrench,
      module: FeatureModule.OPERATIONS,
      items: [
        {
          title: "Premium Calculator",
          url: "/premium-calculator",
          onClick: () =>
            handleNavigation("/premium-calculator", FeatureModule.OPERATIONS),
        },
        // {
        //   title: "Maintenance",
        //   url: "/maintenance",
        //   onClick: () =>
        //     handleNavigation("/maintenance", FeatureModule.OPERATIONS),
        // },
      ],
    },
    {
      title: "AMC",
      url: "#",
      icon: ClipboardList,
      module: FeatureModule.AMC_SERVICE,
      items: [
        { title: "Dashboard", url: "/amc" },
        { title: "Upcoming Service", url: "/amc/upcoming" },
        { title: "Alerts", url: "/amc/alerts" },
        ...(user?.role &&
        ["super_admin", "superAdmin", "admin", "owner"].includes(user.role)
          ? [
              { title: "AMC Register", url: "/amc/register" },
              { title: "Assignments", url: "/amc/assignments" },
              { title: "Billing", url: "/amc/billing" },
              { title: "Contacts", url: "/amc/contacts" },
              { title: "History", url: "/amc/history" },
            ]
          : []),
      ],
    },
    {
      title: "Maintenance",
      url: "#",
      icon: Cpu,
      module: FeatureModule.OPERATIONS,
      items: [
        { title: "Dashboard", url: "/maintenance-flow" },
        { title: "Maintenance", url: "/maintenance-flow/register" },
        { title: "Assignments", url: "/maintenance-flow/assign" },
        { title: "Billing", url: "/maintenance-flow/billing" },
        { title: "Templates", url: "/maintenance/templates" },
        { title: "Alerts", url: "/maintenance-flow/alerts" },
        { title: "History", url: "/maintenance/history" },
      ],
    },
    {
      title: "Management",
      url: "#",
      icon: Users,
      module: FeatureModule.MANAGEMENT,
      items: [
        {
          title: "Users",
          url: "/users",
        },
        ...(user?.role &&
        ["admin", "super_admin", "hr_admin"].includes(user.role)
          ? [
              {
                title: "Roles",
                url: "/hrms/roles",
              },
            ]
          : []),
        {
          title: "Clients",
          url: "/clients",
        },
      ],
    },
    {
      title: "HRMS",
      url: "#",
      icon: UserCog,
      module: FeatureModule.HRMS,
      items: [
        {
          title: "Employees",
          url: "/hrms/employees",
          icon: UserCheck,
        },
        {
          title: "Salary Structures",
          url: "/hrms/salary",
          icon: DollarSign,
        },
        ...(user?.role &&
        ["admin", "super_admin", "hr_admin", "manager"].includes(user.role)
          ? [
              {
                title: "Manager Dashboard",
                url: "/hrms/manager-dashboard",
                icon: ClipboardList,
              },
            ]
          : []),
        {
          title: "Leave Management",
          url: "/hrms/leaves",
          icon: CalendarDays,
        },
        {
          title: "Attendance",
          url: "/hrms/attendance",
          icon: Clock,
        },
        {
          title: "Payroll",
          url: "/hrms/payroll",
          icon: DollarSign,
        },
        {
          title: "Reports",
          url: "/hrms/reports",
          icon: ClipboardList,
        },
        ...(user?.role &&
        ["admin", "super_admin", "hr_admin"].includes(user.role)
          ? [
              {
                title: "Offices",
                url: "/hrms/offices",
                icon: Building,
              },
              {
                title: "Roles",
                url: "/hrms/roles",
                icon: Tag,
              },
            ]
          : []),
      ],
    },
    {
      title: "Associates",
      url: "#",
      icon: Smartphone,
      module: FeatureModule.MOBILE_APP,
      items: [
        {
          title: "Associate Attendance",
          url: "/attendance",
          module: FeatureModule.WORKER_TRACKING,
          icon: Calendar,
        },
        {
          title: "Sites Location",
          url: "/worker-sites",
          module: FeatureModule.WORKER_TRACKING,
          icon: MapPin,
        },
        {
          title: "Associate Tracking",
          url: "/tracking",
          module: FeatureModule.WORKER_TRACKING,
          icon: MapPin,
        },
        {
          title: "Download APK",
          url: "#",
          icon: Download,
          onClick: handleWorkersAppDownload,
        },
      ],
    },
    {
      title: "AI Assistant",
      url: "/ai-sql",
      icon: Bot,
      module: FeatureModule.AI_ASSISTANT,
    },
    {
      title: "Accounts",
      url: "#",
      icon: Wallet,
      module: FeatureModule.ACCOUNTS,
      items: [
        {
          title: "Chart of Accounts",
          url: "/accounts/chart-of-accounts",
          icon: Layers,
        },
        {
          title: "Ledgers",
          url: "/accounts/ledgers",
          icon: BookOpen,
        },
        {
          title: "Vouchers",
          url: "/accounts/vouchers",
          icon: Receipt,
        },
        {
          title: "Financial Statements",
          url: "/accounts/financial-statements",
          icon: BarChart3,
        },
        {
          title: "Reports",
          url: "/accounts/reports",
          icon: FileBarChart,
        },
        {
          title: "Banking",
          url: "/accounts/banking",
          icon: CreditCard,
        },
        {
          title: "Reconciliation",
          url: "/accounts/reconciliation",
          icon: CheckCircle2,
        },
        {
          title: "Tally Integration",
          url: "/accounts/tally",
          icon: RefreshCw,
        },
        {
          title: "Statutory Masters",
          url: "/accounts/statutory/masters",
          icon: FileCheck,
        },
        {
          title: "Statutory Details",
          url: "/accounts/statutory/details",
          icon: Building,
        },
        {
          title: "Payroll Voucher Types",
          url: "/accounts/payroll/voucher-types",
          icon: Briefcase,
        },
      ],
    },
    // {
    //   title: "Notifications",
    //   url: "/notifications",
    //   icon: Bell,
    //   module: FeatureModule.MANAGEMENT,
    // },
  ];

  // Filter navigation items based on permissions
  const navData = {
    navMain: allNavItems
      .map((item) => {
        // Filter sub-items if they exist
        if (item.items) {
          const filteredItems = item.items.filter((subItem: any) => {
            // If sub-item has a module, check permission
            if (subItem.module) {
              return hasPermission(subItem.module);
            }
            // If no module specified, check parent permission
            // For parent with multiple modules, check if user has ANY
            if ((item as any).modules && Array.isArray((item as any).modules)) {
              return hasAnyPermission((item as any).modules as FeatureModule[]);
            }
            // For parent with single module, check that permission
            if (item.module) {
              return hasPermission(item.module);
            }
            // If no parent module, don't show
            return false;
          });
          return { ...item, items: filteredItems };
        }
        return item;
      })
      .filter((item) => {
        // Always show Dashboard
        if (item.module === FeatureModule.DASHBOARD) {
          return true;
        }

        // For items with sub-items, check if parent or any child has permission
        if (item.items && Array.isArray(item.items)) {
          // If parent has multiple modules (modules array), check if user has ANY of them
          if ((item as any).modules && Array.isArray((item as any).modules)) {
            const modules = (item as any).modules as FeatureModule[];
            const hasParentPermission = hasAnyPermission(modules);
            const hasChildPermission = item.items.length > 0;
            const shouldShow = hasParentPermission || hasChildPermission;

            // Show if user has any parent permission OR if any child item passed the filter
            return shouldShow;
          }

          // If parent has a single module, check permission
          if (item.module) {
            const hasParentPermission = hasPermission(item.module);
            const hasChildPermission = item.items.length > 0;
            const shouldShow = hasParentPermission || hasChildPermission;

            // Show if user has parent permission OR if any child item passed the filter
            return shouldShow;
          }

          // If no module specified for parent, show if it has child items with permissions
          return item.items.length > 0;
        }

        // For items without sub-items, check parent permission directly
        if ((item as any).modules && Array.isArray((item as any).modules)) {
          const modules = (item as any).modules as FeatureModule[];
          const shouldShow = hasAnyPermission(modules);

          return shouldShow;
        }

        if (item.module) {
          const shouldShow = hasPermission(item.module);

          return shouldShow;
        }

        // Default: don't show if no module and no items
        return false;
      })
      .filter((item) => {
        // Remove parent items that have no sub-items (if they had sub-items originally)
        if (item.items && item.items.length === 0 && item.url === "#") {
          return false;
        }
        return true;
      })
      .filter((item) => {
        // Filter by user's hidden nav preferences
        const keyMap: Record<string, string> = {
          Dashboard: "dashboard",
          Projects: "projects",
          CRM: "crm",
          "Catalog & Procurement": "catalog",
          Financial: "financial",
          Operations: "operations",
          Management: "management",
          HRMS: "hrms",
          Workers: "workers",
          "AI Assistant": "ai-assistant",
          Accounts: "accounts",
        };
        const key = keyMap[item.title];
        if (key && hiddenNavItems.includes(key)) return false;
        return true;
      }),
  };

  // Helper function to get project icon based on type/status

  useEffect(() => {
    if (!loading && !user) {
      const timer = setTimeout(() => {
        router.push("/auth/login");
      }, 2000); // 2000ms = 2 seconds

      return () => clearTimeout(timer); // cleanup on unmount
    }
  }, [user, loading, router]);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <CompanyDisplay company={user?.company || null} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navData.navMain} />
      </SidebarContent>
      <SidebarRail />

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModalState}
        onClose={() => setShowUpgradeModalState(false)}
        featureName={modalFeatureName}
        currentCount={getCurrentCount(
          modalFeatureName === FeatureModule.INVENTORY ||
            modalFeatureName === FeatureModule.SUPPLIERS
            ? FeatureModule.INVENTORY
            : modalFeatureName === FeatureModule.ENQUIRIES
              ? FeatureModule.ENQUIRIES
              : modalFeatureName === FeatureModule.FINANCIAL
                ? FeatureModule.FINANCIAL
                : FeatureModule.PROJECTS,
        )}
        limit={getLimit(
          modalFeatureName === FeatureModule.INVENTORY ||
            modalFeatureName === FeatureModule.SUPPLIERS
            ? FeatureModule.INVENTORY
            : modalFeatureName === FeatureModule.ENQUIRIES
              ? FeatureModule.ENQUIRIES
              : modalFeatureName === FeatureModule.FINANCIAL
                ? FeatureModule.FINANCIAL
                : FeatureModule.PROJECTS,
        )}
        onUpgrade={() => {
          setShowUpgradeModalState(false);
          showUpgradeModal(modalFeatureName);
        }}
      />
    </Sidebar>
  );
}
