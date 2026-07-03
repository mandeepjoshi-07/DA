"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { User, LogOut, Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/AuthContext"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

const TypedLink = Link as any

interface PublicHeaderProps {
  showFreeCalculatorLink?: boolean
  showSignInButton?: boolean
}

export function PublicHeader({ showFreeCalculatorLink = true, showSignInButton = true }: PublicHeaderProps) {
  const { user, isAuthenticated, logout } = useAuth()
  const pathname = usePathname()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const handleLogout = () => logout()

  const isActive = (path: string) => {
    if (path === "/" && pathname === "/") return true
    if (path !== "/" && pathname.startsWith(path)) return true
    return false
  }

  const getNavItemClasses = (path: string) => {
    const baseClasses = "px-3 py-2 text-sm transition-colors"
    const activeClasses = "text-blue-600 dark:text-blue-400 font-medium"
    const inactiveClasses = "text-gray-600 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
    return `${baseClasses} ${isActive(path) ? activeClasses : inactiveClasses}`
  }

  const getUserInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  return (
    <header className="sticky top-0 inset-x-0 bg-white dark:bg-background border-b border-gray-200 dark:border-border z-50">
      <div className="mx-auto container px-4 sm:px-4 lg:px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <TypedLink href="/" className="flex items-center">
            <img src="/logo.png" alt="Duct Architect Logo" className="main_Logo dark:brightness-0 dark:invert" />
          </TypedLink>

          {/* Desktop Navigation (visible from lg and up) */}
          {(showSignInButton) && (
            <div className="hidden lg:block">
              <div className="ml-10 flex items-baseline gap-2">
                <TypedLink href="/" className={getNavItemClasses("/")}>Home</TypedLink>
                <TypedLink href="/features" className={getNavItemClasses("/features")}>Features</TypedLink>
                <TypedLink href="/about" className={getNavItemClasses("/about")}>About</TypedLink>
                <TypedLink href="/plan" className={getNavItemClasses("/plan")}>Pricing</TypedLink>
                <TypedLink href="/blog" className={getNavItemClasses("/blog")}>Blog</TypedLink>
                <TypedLink href="/faq" className={getNavItemClasses("/faq")}>FAQ</TypedLink>
                <TypedLink href="/contact" className={getNavItemClasses("/contact")}>Contact</TypedLink>
                <TypedLink href="/hvac-tools" className={getNavItemClasses("/hvac-tools")}>HVAC Tools</TypedLink>
                <a
                  href="https://wa.me/919251643282"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 text-sm transition-colors text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 inline-flex items-center"
                  title="Chat with us on WhatsApp"
                >
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                  </svg>
                </a>
              </div>
            </div>
          )}

          {/* Mobile/Tablet Menu Button (visible below lg) */}
          <div className="lg:hidden">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
            >
              {isMenuOpen ? <X className="block h-6 w-6" /> : <Menu className="block h-6 w-6" />}
            </button>
          </div>

          {/* Right side actions (Desktop only) */}
          <div className="hidden lg:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <TypedLink href="/dashboard">
                  <Button variant="outline">Dashboard</Button>
                </TypedLink>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-blue-600 text-white">
                          {user ? getUserInitials(user.firstName, user.lastName) : ""}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">
                          {user?.firstName} {user?.lastName}
                        </p>
                        <p className="text-xs leading-none text-muted-foreground">
                          {user?.email}
                        </p>
                        {user?.company && (
                          <p className="text-xs leading-none text-muted-foreground">
                            {user.company.name}
                          </p>
                        )}
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <TypedLink href="/profile" className="flex items-center">
                        <User className="mr-2 h-4 w-4" />
                        <span>Profile</span>
                      </TypedLink>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Log out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                {showFreeCalculatorLink && (
                  <TypedLink href="/free-hvac-duct-size-calculator">
                    <Button variant="outline">Free Calculator</Button>
                  </TypedLink>
                )}
                {showSignInButton && (
                  <div className="flex justify-end items-center space-x-4">
                    {/* <Button
                      variant="outline"
                      onClick={handleDemoLogin}
                      disabled={isDemoLoggingIn}
                    >
                      {isDemoLoggingIn ? "Logging in..." : "Login as Demo User"}
                    </Button> */}

                    <TypedLink href="/auth/login">
                      <Button
                        variant="ghost"
                        className="px-6 py-2 rounded-lg text-white border border-blue-600 bg-blue-600 
                         hover:bg-blue-100 hover:text-blue-800 font-semibold transition duration-300"
                      >
                        Sign In
                      </Button>
                    </TypedLink>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile/Tablet Navigation Menu (below lg) */}
      {isMenuOpen && (
        <div className="lg:hidden">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 bg-white dark:bg-background border-t border-gray-200 dark:border-border">
            <TypedLink href="/" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Home
            </TypedLink>
            <TypedLink href="/features" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Features
            </TypedLink>
            <TypedLink href="/about" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              About
            </TypedLink>
            <TypedLink href="/blog" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Blog
            </TypedLink>
            <TypedLink href="/plan" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">Pricing</TypedLink>
            <TypedLink href="/faq" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              FAQ
            </TypedLink>
            <TypedLink href="/contact" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
              Contact
            </TypedLink>
            <TypedLink href="/hvac-tools" className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400" onClick={() => setIsMenuOpen(false)}>
              HVAC Tools
            </TypedLink>
            <a
              href="https://wa.me/919251643282"
              target="_blank"
              rel="noopener noreferrer"
              className="block px-3 py-2 text-base font-medium text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 flex items-center gap-2"
              onClick={() => setIsMenuOpen(false)}
            >
              <svg
                className="w-5 h-5"
                fill="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
              </svg>
            </a>

            <div className="pt-4 pb-2 border-t border-gray-200 dark:border-border mt-4">
              <div className="space-y-2">
                {isAuthenticated ? (
                  <>
                    <TypedLink href="/dashboard">
                      <Button variant="outline" className="w-full justify-start">
                        Dashboard
                      </Button>
                    </TypedLink>
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400"
                      onClick={() => {
                        handleLogout()
                        setIsMenuOpen(false)
                      }}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Log out
                    </Button>
                  </>
                ) : (
                  <>
                    {showFreeCalculatorLink && (
                      <TypedLink href="/free-hvac-duct-size-calculator">
                        <Button variant="outline" className="w-full justify-start">
                          Free Calculator
                        </Button>
                      </TypedLink>
                    )}
                    {showSignInButton && (
                      <>
                        <TypedLink href="/auth/login">
                          <Button variant="ghost" className="w-full justify-start text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400">
                            Sign In
                          </Button>
                        </TypedLink>
                        {/* <Button
                          variant="ghost"
                          className="w-full justify-start text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400"
                          onClick={handleDemoLogin}
                          disabled={isDemoLoggingIn}
                        >
                          {isDemoLoggingIn ? "Logging in..." : "Login as Demo User"}
                        </Button> */}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
