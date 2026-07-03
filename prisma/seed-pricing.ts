import { prisma } from '../lib/db'

async function main() {
  console.log('Start seeding pricing data...')

  // First, create/update features
  console.log('Setting up features...')
  const featuresData = [
    { name: 'Projects', description: 'Number of projects allowed', category: 'Core' },
    { name: 'Heat Load Calculator', description: 'Access to heat load calculation tools', category: 'Tools' },
    { name: 'Basic Project Management', description: 'Basic tools for project organization', category: 'Management' },
    { name: 'Basic Inventory', description: 'Basic inventory management', category: 'Inventory' },
    { name: 'Email Support', description: 'Support via email', category: 'Support' },
    { name: 'Users', description: 'Number of users allowed', category: 'Core' },
    { name: 'Storage', description: 'Storage capacity in GB', category: 'Core' },
    { name: 'Worker Tracking', description: 'Track worker activities', category: 'Tracking' },
    { name: 'Duct Layout Planning', description: 'Tools for duct layout design', category: 'Tools' },
    { name: 'AC Recommendations', description: 'Recommendations for AC units', category: 'Tools' },
    { name: 'Full Inventory Management', description: 'Comprehensive inventory management', category: 'Inventory' },
    { name: 'Invoice & Payment Tracking', description: 'Track invoices and payments', category: 'Finance' },
    { name: 'Priority Support', description: 'Prioritized customer support', category: 'Support' },
    { name: 'Real-time Worker Tracking', description: 'Real-time tracking of worker activities', category: 'Tracking' },
    { name: 'GPS Geofencing', description: 'Geofencing capabilities for worker tracking', category: 'Tracking' },
  ]

  // Create features
  const createdFeatures: any = {}
  for (const feature of featuresData) {
    // Check if feature already exists
    let existingFeature = await prisma.feature.findFirst({
      where: { name: feature.name }
    })
    
    if (!existingFeature) {
      existingFeature = await prisma.feature.create({
        data: feature
      })
    }
    
    createdFeatures[feature.name] = existingFeature
  }
  console.log('Features setup completed.')

  // Check if we have existing plans
  const existingPlans = await prisma.plan.findMany()
  console.log(`Found ${existingPlans.length} existing plans`)

  if (existingPlans.length === 0) {
    console.log('No existing plans found. Creating sample plans...')
    
    // Create sample plans with multi-currency pricing and features
    const samplePlans = [
      {
        name: 'Starter',
        displayName: 'Starter',
        description: 'Perfect for small HVAC contractors getting started',
        billingCycle: 'monthly',
        isActive: true,
        sortOrder: 0,
        pricing: [
          { currency: 'USD', price: 0 },
          { currency: 'INR', price: 0 },
          { currency: 'AED', price: 0 },
        ],
        features: [
          { feature: createdFeatures['Projects'], limit: 3 },
          { feature: createdFeatures['Heat Load Calculator'], limit: null },
          { feature: createdFeatures['Basic Project Management'], limit: null },
          { feature: createdFeatures['Basic Inventory'], limit: null },
          { feature: createdFeatures['Email Support'], limit: null },
          { feature: createdFeatures['Users'], limit: 1 },
          { feature: createdFeatures['Storage'], limit: 1 }, // 1GB
          { feature: createdFeatures['Worker Tracking'], limit: null },
          { feature: createdFeatures['Duct Layout Planning'], limit: null },
          { feature: createdFeatures['AC Recommendations'], limit: null },
          { feature: createdFeatures['Full Inventory Management'], limit: null },
          { feature: createdFeatures['Invoice & Payment Tracking'], limit: null },
          { feature: createdFeatures['Priority Support'], limit: null },
          { feature: createdFeatures['Real-time Worker Tracking'], limit: null },
          { feature: createdFeatures['GPS Geofencing'], limit: null },
        ],
      },
      {
        name: 'Professional',
        displayName: 'Professional',
        description: 'Ideal for growing HVAC businesses',
        billingCycle: 'monthly',
        isActive: true,
        sortOrder: 1,
        pricing: [
          { currency: 'USD', price: 1.20 }, // ~$1.20 USD (₹100 at 83 INR/USD)
          { currency: 'INR', price: 100 },
          { currency: 'AED', price: 4.40 }, // ~4.40 AED (₹100 at 22.7 INR/AED)
        ],
        features: [
          { feature: createdFeatures['Projects'], limit: 10 },
          { feature: createdFeatures['Heat Load Calculator'], limit: null },
          { feature: createdFeatures['Basic Project Management'], limit: null },
          { feature: createdFeatures['Basic Inventory'], limit: null },
          { feature: createdFeatures['Email Support'], limit: null },
          { feature: createdFeatures['Users'], limit: 10 },
          { feature: createdFeatures['Storage'], limit: 10 }, // 10GB
          { feature: createdFeatures['Worker Tracking'], limit: null },
          { feature: createdFeatures['Duct Layout Planning'], limit: null },
          { feature: createdFeatures['AC Recommendations'], limit: null },
          { feature: createdFeatures['Full Inventory Management'], limit: null },
          { feature: createdFeatures['Invoice & Payment Tracking'], limit: null },
          { feature: createdFeatures['Priority Support'], limit: null },
          { feature: createdFeatures['Real-time Worker Tracking'], limit: null },
          { feature: createdFeatures['GPS Geofencing'], limit: null },
        ],
      },
      {
        name: 'Enterprise',
        displayName: 'Enterprise',
        description: 'Complete solution for large HVAC operations',
        billingCycle: 'monthly',
        isActive: true,
        sortOrder: 2,
        pricing: [
          { currency: 'USD', price: 2.40 }, // ~$2.40 USD (₹200 at 83 INR/USD)
          { currency: 'INR', price: 200 },
          { currency: 'AED', price: 8.80 }, // ~8.80 AED (₹200 at 22.7 INR/AED)
        ],
        features: [
          { feature: createdFeatures['Projects'], limit: null }, // Unlimited
          { feature: createdFeatures['Heat Load Calculator'], limit: null },
          { feature: createdFeatures['Basic Project Management'], limit: null },
          { feature: createdFeatures['Basic Inventory'], limit: null },
          { feature: createdFeatures['Email Support'], limit: null },
          { feature: createdFeatures['Users'], limit: null }, // Unlimited
          { feature: createdFeatures['Storage'], limit: null }, // Unlimited
          { feature: createdFeatures['Worker Tracking'], limit: null },
          { feature: createdFeatures['Duct Layout Planning'], limit: null },
          { feature: createdFeatures['AC Recommendations'], limit: null },
          { feature: createdFeatures['Full Inventory Management'], limit: null },
          { feature: createdFeatures['Invoice & Payment Tracking'], limit: null },
          { feature: createdFeatures['Priority Support'], limit: null },
          { feature: createdFeatures['Real-time Worker Tracking'], limit: null },
          { feature: createdFeatures['GPS Geofencing'], limit: null },
        ],
      },
    ]

    for (const planData of samplePlans) {
      const { pricing, features, ...rest } = planData
      
      // Use the first pricing as the main price (USD)
      const mainPricing = pricing.find(p => p.currency === 'USD') || pricing[0]
      
      const plan = await prisma.plan.create({
        data: {
          ...rest,
          pricing: {
            create: pricing.map(p => ({
              currency: p.currency,
              price: p.price,
            })),
          },
        },
      })
      
      // Create feature plan associations
      for (const featureItem of features) {
        await prisma.featurePlan.create({
          data: {
            planId: plan.id,
            featureId: featureItem.feature.id,
            limit: featureItem.limit?.toString() || null,
          },
        })
      }
      
      console.log(`Created plan: ${plan.name} with ${features.length} features`)
    }
  } else {
    console.log('Existing plans found. No migration needed for current database structure.')
    console.log('To enable multi-currency pricing, run the database migration first.')
  }

  // Verify the results
  const plansWithFeatures = await prisma.plan.findMany({
    include: {
      featurePlans: {
        include: {
          feature: true,
        },
      },
    },
    orderBy: { sortOrder: 'asc' }
  })

  console.log('\n=== Plans with Features ===')
  for (const plan of plansWithFeatures) {
    console.log(`\n${plan.name}:`)
    console.log(`  Features:`)
    for (const featurePlan of plan.featurePlans) {
      const limitText = featurePlan.limit ? ` (${featurePlan.limit})` : ''
      console.log(`    ${featurePlan.feature.name}${limitText}`)
    }
  }

  console.log('\nPricing seeding completed!')
  console.log('\nNext steps:')
  console.log('1. Run the database migration: migrate-to-multi-currency-pricing.sql')
  console.log('2. Run: npm run db:seed:pricing (for multi-currency support)')
}

main()
  .catch((e) => {
    console.error('Error seeding pricing data:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
