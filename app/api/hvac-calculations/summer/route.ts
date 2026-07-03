import { NextRequest, NextResponse } from 'next/server';
import { HvacCalculationService } from '../../../../lib/services/hvac-calculation-service';
import { HvacInputData, HvacApiResponse } from '../../../../types/hvac-calculator';
import { hvacInputSchema } from '../../../../lib/validations/hvac-validation';
import { formatCalculationResults } from '../../../../lib/utils/number-formatting';

// Use shared schema

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate input data
    const validationResult = hvacInputSchema.safeParse(body);
    
    if (!validationResult.success) {
      const response: HvacApiResponse = {
        success: false,
        error: 'Validation failed',
        message: validationResult.error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join(', '),
      };
      return NextResponse.json(response, { status: 400 });
    }

    const inputData: HvacInputData = validationResult.data as any;
    
    // Calculate size_cuft if not provided
    if (!inputData.size_cuft) {
      inputData.size_cuft = Math.ceil(inputData.size_sqrft * inputData.height);
    }

    // Initialize calculation service
    const calculationService = new HvacCalculationService();
    
    // Perform summer calculations only
    const result = calculationService.calculateSummer(inputData);

    // Apply 4-decimal precision formatting
    const formattedResult = formatCalculationResults(result);

    const response: HvacApiResponse = {
      success: true,
      data: {
        space_output: {
          solarGainResult: formattedResult.solarGainResult,
          solarTransGainWallresult: formattedResult.solarTransGainWallresult,
          internalHeatGainResult: formattedResult.internalHeatGainResult,
          transGainExceptWallResult: formattedResult.transGainExceptWallResult,
          outsideAirResult: formattedResult.outsideAirResult,
          mainCalculationResult: formattedResult,
          winterCal: formattedResult, // Placeholder
          monsoonCal: formattedResult, // Placeholder
        },
      },
      message: 'Summer HVAC calculations completed successfully',
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Summer HVAC calculation error:', error);
    
    const response: HvacApiResponse = {
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'An unexpected error occurred',
    };
    
    return NextResponse.json(response, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    success: true,
    message: 'Summer HVAC calculation API endpoint is available',
    endpoints: {
      POST: '/api/hvac-calculations/summer - Calculate HVAC for summer conditions',
    },
  });
}
