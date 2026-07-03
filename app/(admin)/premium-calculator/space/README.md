# HVAC Space Management - Reusable Components

This directory contains reusable components for the HVAC Space management system.

## Components

### OverallResultsWidget

A reusable widget that displays overall project results including summary statistics and seasonal breakdowns for HVAC calculations.

**Location:** `./components/OverallResultsWidget.tsx`

**Props:**
- `data: OverallResultsData | null` - The calculated overall results data
- `projectId: string | null` - The current project ID
- `className?: string` - Optional CSS classes for styling

**Features:**
- Summary cards showing total spaces, area, cooling load, and averages
- Seasonal breakdown (Summer, Monsoon, Winter) with detailed statistics
- Responsive design with color-coded themes
- Handles missing data gracefully

**Usage:**
```tsx
import { OverallResultsWidget } from "./components"

<OverallResultsWidget 
  data={overallResults} 
  projectId={projectId} 
/>
```

## Utilities

### calculateOverallResults

A utility function that calculates overall results from space data.

**Location:** `./utils/overallResultsCalculator.ts`

**Parameters:**
- `spaces: HvacCalculationResponse[]` - Array of HVAC calculation responses
- `projectId: string | null` - The project ID to filter by

**Returns:**
- `OverallResultsData | null` - Calculated overall results or null if no data

**Usage:**
```tsx
import { calculateOverallResults } from "./utils"

const overallResults = calculateOverallResults(spaces, projectId)
```

## Types

### OverallResultsData

```tsx
interface OverallResultsData {
  totalSpaces: number
  calculatedSpaces: number
  totalArea: number
  summer: SeasonalData
  monsoon: SeasonalData
  winter: SeasonalData
}
```

### SeasonalData

```tsx
interface SeasonalData {
  totalCoolingLoad: number
  avgCoolingLoad: number
  maxCoolingLoad: number
  minCoolingLoad: number
}
```

## File Structure

```
space/
├── components/
│   ├── OverallResultsWidget.tsx
│   └── index.ts
├── utils/
│   ├── overallResultsCalculator.ts
│   └── index.ts
├── page.tsx
└── README.md
```

## Benefits of This Architecture

1. **Reusability**: Components can be used across different parts of the application
2. **Maintainability**: Logic is separated into focused, single-responsibility files
3. **Testability**: Individual components and utilities can be tested in isolation
4. **Type Safety**: Full TypeScript support with exported types
5. **Clean Imports**: Index files provide clean import paths
6. **Separation of Concerns**: UI components are separate from business logic

## Adding New Components

To add a new reusable component:

1. Create the component file in `./components/`
2. Export it from `./components/index.ts`
3. Export any types from the component file
4. Update this README with documentation

## Adding New Utilities

To add a new utility function:

1. Create the utility file in `./utils/`
2. Export it from `./utils/index.ts`
3. Update this README with documentation
