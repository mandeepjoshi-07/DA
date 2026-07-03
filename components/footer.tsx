'use client'

import Link from 'next/link'
import { Award, Building2, Mail, Phone, Shield, Star } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Separator } from '@radix-ui/react-select'

export function Footer() {
  const { isAuthenticated } = useAuth()

  return (
    // <footer className="bg-gray-900 text-white py-12">
    //   <div className="container mx-auto px-4">
    //     <div className="grid md:grid-cols-4 gap-8">
    //       <div>
    //         <div className="flex items-center gap-2 mb-4">
    //           {/* <Building2 className="h-6 w-6" />
    //           <span className="text-lg font-bold">Duct Architect</span> */}
    //            <img src="/logo.png" alt="Duct Architect Logo" className="main_Logo_footer" />
    //         </div>
    //         <p className="text-gray-400 mb-4">The complete HVAC management platform for modern contractors.</p>
    //         <div className="flex space-x-4">
    //           <a href="mailto:contact@ductarchitect.com" className="text-gray-400 hover:text-white transition-colors">
    //             <Mail className="h-5 w-5" />
    //           </a>
    //           <a href="tel:+15551234567" className="text-gray-400 hover:text-white transition-colors">
    //             <Phone className="h-5 w-5" />
    //           </a>
    //         </div>
    //       </div>
    //       <div>
    //         <h4 className="font-semibold mb-4">Product</h4>
    //         <ul className="space-y-2 text-gray-400">
    //           <li><Link href="/#features" className="hover:text-white transition-colors">Features</Link></li>
    //           {/* <li><Link href="/#pricing" className="hover:text-white transition-colors">Pricing</Link></li> */}
    //           {!isAuthenticated && (
    //             <li><Link href="/free-hvac-duct-size-calculator" className="hover:text-white transition-colors">Free Calculator</Link></li>
    //           )}
    //           <li><Link href="/docs" className="hover:text-white transition-colors">Documentation</Link></li>
    //         </ul>
    //       </div>
    //       <div>
    //         <h4 className="font-semibold mb-4">Company</h4>
    //         <ul className="space-y-2 text-gray-400">
    //           <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
    //           <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
    //         </ul>
    //       </div>
    //       <div>
    //         <h4 className="font-semibold mb-4">Support</h4>
    //         <ul className="space-y-2 text-gray-400">
    //           <li><Link href="/help" className="hover:text-white transition-colors">Help Center</Link></li>
    //           <li><Link href="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
    //           <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link></li>
    //           <li><Link href="/terms" className="hover:text-white transition-colors">Terms</Link></li>
    //         </ul>
    //       </div>
    //     </div>
    //     <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
    //       <p>&copy; {new Date().getFullYear()} Duct Architect. All rights reserved.</p>
    //     </div>
    //   </div>
    // </footer>

    <footer className='bg-gradient-to-br from-gray-900 via-gray-800 to-blue-900 text-white relative overflow-hidden'>
      {/* Background Pattern */}
      <div className='absolute inset-0 opacity-5'>
        <div
          className='absolute inset-0'
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
          }}
        ></div>
      </div>

      <div className='relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16'>
        <div className='grid lg:grid-cols-3 gap-12'>
          {/* Company Info - Enhanced */}
          <div className='lg:col-span-1 space-y-6'>
            <div className='flex items-center space-x-3'>
              <img
                src='/logo.png'
                alt='Duct Architect Logo'
                className='main_Logo_footer'
              />
            </div>

            <p className='text-gray-300 leading-relaxed'>
              Trusted by over 5,000+ HVAC contractors worldwide. We're
              revolutionizing how professionals design, calculate, and manage
              HVAC projects.
            </p>

            {/* Trust Indicators */}
            <div className='flex items-center space-x-6 pt-4'>
              <div className='flex items-center space-x-2'>
                <div className='flex text-yellow-400'>
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className='w-4 h-4 fill-current' />
                  ))}
                </div>
                <span className='text-sm text-gray-300'>4.9/5 rating</span>
              </div>
              {/* <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-green-400" />
                <span className="text-sm text-gray-300">SOC 2 Certified</span>
              </div> */}
            </div>
          </div>

          {/* Quick Links & Contact */}
          <div className='lg:col-span-2 grid md:grid-cols-2 gap-8'>
            {/* Essential Links */}
            <div className='space-y-6'>
              <h4 className='text-lg text-blue-300 flex items-center gap-2'>
                <Award className='w-5 h-5' />
                Quick Access
              </h4>
              <div className='space-y-3'>
                <a
                  href='/auth/login'
                  className='block text-gray-300 hover:text-white hover:translate-x-1 transition-all duration-200'
                >
                  Let’s Get You In
                </a>
                <a
                  href='/free-hvac-duct-size-calculator'
                  className='block text-gray-300 hover:text-white hover:translate-x-1 transition-all duration-200'
                >
                  Free Calculator
                </a>
                {/* <a href="#" className="block text-gray-300 hover:text-white hover:translate-x-1 transition-all duration-200">
                  Help Center
                </a>
                <a href="#" className="block text-gray-300 hover:text-white hover:translate-x-1 transition-all duration-200">
                  Training Videos
                </a> */}
              </div>
            </div>

            {/* Contact & Support */}
            <div className='space-y-6'>
              <h4 className='text-lg text-blue-300'>Get in Touch</h4>
              <div className='space-y-4'>
                <div className='flex items-center space-x-3 group'>
                  <div className='w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center group-hover:bg-blue-600/30 transition-colors'>
                    <Mail className='w-5 h-5 text-blue-400' />
                  </div>
                  <div>
                    <p className='text-white'>support@ductarchitect.com</p>
                    <p className='text-sm text-gray-400'>
                      We respond within 2 hours
                    </p>
                  </div>
                </div>

                <div className='flex items-center space-x-3 group'>
                  <div className='w-10 h-10 bg-green-600/20 rounded-lg flex items-center justify-center group-hover:bg-green-600/30 transition-colors'>
                    <Phone className='w-5 h-5 text-green-400' />
                  </div>
                  <div>
                    <p className='text-white'>+91 9251643282</p>
                    <p className='text-sm text-gray-400'>Mon-Fri 8AM-6PM EST</p>
                  </div>
                </div>
              </div>

              {/* Testimonial Quote */}
              <div className='bg-white/5 rounded-lg p-4 border border-white/10'>
                <p className='text-sm text-gray-300 italic'>
                  "Duct Architect saved me 15+ hours per project. Game changer
                  for my business!"
                </p>
                <p className='text-xs text-blue-300 mt-2'>
                  - Mike Johnson, HVAC Pro
                </p>
              </div>
            </div>
          </div>
        </div>

        <Separator className='my-8 bg-white/10' />

        {/* Bottom Section - Simplified */}
        <div className='flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0'>
          {/* <div className="flex items-center space-x-6 text-sm text-gray-400">
            <Link href="#" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="#" className="hover:text-white transition-colors">Terms</Link>
            <Link href="#" className="hover:text-white transition-colors">Security</Link>
          </div> */}
          <div className='flex items-center space-x-6 text-sm text-gray-400'>
            <div className='transition-colors'>
              <a href='/privacy'>Privacy</a>
            </div>
            <div className='transition-colors'>
              <a href='/terms'>Terms</a>
            </div>
            <div className='transition-colors'>
              <a href='/cancellation-policy'>Cancellation Policy</a>
            </div>
            <div className='transition-colors'>
              <a href='/refund-policy'>Refund Policy</a>
            </div>
            {/* <div className="transition-colors">Security</div> */}
          </div>
          <div className='text-sm text-gray-400'>
            © {new Date().getFullYear()} Duct Architect • Empowering HVAC Excellence
          </div>
        </div>
      </div>
    </footer>
  )
}
