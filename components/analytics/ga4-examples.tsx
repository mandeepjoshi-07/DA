'use client'

import { useGA4, useBusinessTracking, useEngagementTracking } from '@/hooks/use-ga4'
import { TrackedButton } from './tracked-button'
import { TrackedForm } from './tracked-form'
import { TrackedLink } from './tracked-link'

// Example component showing how to use GA4 tracking
export function GA4Examples() {
  const ga4 = useGA4()
  const business = useBusinessTracking()
  const engagement = useEngagementTracking()

  // Example: Track project creation
  const handleProjectCreate = () => {
    business.trackProjectCreated('HVAC Installation - Office Building', 'commercial')
  }

  // Example: Track worker assignment
  const handleWorkerAssign = () => {
    business.trackWorkerAssigned('John Doe', 'HVAC Installation - Office Building')
  }

  // Example: Track calculator usage
  const handleCalculatorUse = () => {
    business.trackCalculatorUsed('HVAC Load Calculator', {
      building_type: 'office',
      square_footage: 5000,
      climate_zone: '3A'
    })
  }

  // Example: Track feature usage
  const handleFeatureUse = () => {
    engagement.trackFeatureUsed('Project Dashboard', 'main_navigation')
  }

  // Example: Track user properties
  const handleSetUserProperties = () => {
    ga4.setUser({
      user_type: 'admin',
      subscription_plan: 'professional',
      company_size: '10-50',
      industry: 'hvac'
    })
  }

  // Example: Track e-commerce events
  const handlePurchase = () => {
    ga4.trackPurchase({
      transaction_id: 'TXN-12345',
      value: 299.99,
      currency: 'USD',
      items: [{
        item_id: 'PROFESSIONAL_PLAN',
        item_name: 'Professional Plan',
        category: 'subscription',
        quantity: 1,
        price: 299.99
      }]
    })
  }

  return (
    <div className="space-y-4 p-4">
      <h2 className="text-2xl font-bold">GA4 Tracking Examples</h2>
      
      {/* Tracked Button Examples */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Tracked Buttons</h3>
        <div className="flex gap-2">
          <TrackedButton
            trackingName="Create Project"
            trackingLocation="dashboard"
            trackingCategory="business"
            trackingLabel="Project Creation"
            onClick={handleProjectCreate}
          >
            Create Project
          </TrackedButton>
          
          <TrackedButton
            trackingName="Assign Worker"
            trackingLocation="project-details"
            trackingCategory="business"
            trackingLabel="Worker Assignment"
            onClick={handleWorkerAssign}
          >
            Assign Worker
          </TrackedButton>
        </div>
      </div>

      {/* Tracked Form Example */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Tracked Form</h3>
        <TrackedForm
          formName="Contact Form"
          trackingLocation="contact-page"
          onSuccess={() => console.log('Form submitted successfully')}
          onError={(error) => console.error('Form error:', error)}
          className="space-y-2"
        >
          <input 
            type="text" 
            placeholder="Name" 
            className="w-full p-2 border rounded"
            required 
          />
          <input 
            type="email" 
            placeholder="Email" 
            className="w-full p-2 border rounded"
            required 
          />
          <TrackedButton
            type="submit"
            trackingName="Submit Contact Form"
            trackingLocation="contact-form"
          >
            Submit
          </TrackedButton>
        </TrackedForm>
      </div>

      {/* Tracked Link Example */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Tracked Links</h3>
        <div className="flex gap-2">
          <TrackedLink
            href="/dashboard"
            trackingName="Dashboard Link"
            trackingLocation="navigation"
            trackingCategory="navigation"
            trackingLabel="Dashboard Navigation"
          >
            Go to Dashboard
          </TrackedLink>
          
          <TrackedLink
            href="/projects"
            trackingName="Projects Link"
            trackingLocation="navigation"
            trackingCategory="navigation"
            trackingLabel="Projects Navigation"
          >
            View Projects
          </TrackedLink>
        </div>
      </div>

      {/* Direct GA4 Usage Examples */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Direct GA4 Usage</h3>
        <div className="flex gap-2 flex-wrap">
          <TrackedButton
            onClick={handleCalculatorUse}
            trackingName="Use Calculator"
            trackingLocation="tools-section"
          >
            Use Calculator
          </TrackedButton>
          
          <TrackedButton
            onClick={handleFeatureUse}
            trackingName="Use Feature"
            trackingLocation="dashboard"
          >
            Use Feature
          </TrackedButton>
          
          <TrackedButton
            onClick={handleSetUserProperties}
            trackingName="Set User Properties"
            trackingLocation="settings"
          >
            Set User Properties
          </TrackedButton>
          
          <TrackedButton
            onClick={handlePurchase}
            trackingName="Track Purchase"
            trackingLocation="checkout"
          >
            Track Purchase
          </TrackedButton>
        </div>
      </div>

      {/* Search Tracking Example */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Search Tracking</h3>
        <input
          type="text"
          placeholder="Search projects..."
          className="w-full p-2 border rounded"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const searchTerm = (e.target as HTMLInputElement).value
              ga4.trackSearch(searchTerm, 15) // Assuming 15 results
            }
          }}
        />
      </div>
    </div>
  )
}
