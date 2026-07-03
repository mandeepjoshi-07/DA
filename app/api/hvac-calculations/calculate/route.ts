import { NextRequest, NextResponse } from 'next/server';
import { HvacCalculationService } from '../../../../lib/services/hvac-calculation-service';
import { HvacInputData, HvacApiResponse } from '../../../../types/hvac-calculator';
import { hvacInputSchema, defaultHvacValues } from '../../../../lib/validations/hvac-validation';
import { prisma } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth';
import { formatCalculationResults } from '../../../../lib/utils/number-formatting';

// Use shared schema from lib/validations to keep client/server in sync

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const shouldSave = searchParams.get('save') === 'true';
    const projectIdFromQuery = searchParams.get('projectId') || undefined;
    const calcId = searchParams.get('id') || undefined;
    const body = await request.json();

    // Support minimal payloads by merging with defaults
    const normalizedSpaceName = body.space_name || body.spaceName || '';
    const normalizedSize = typeof body.size_sqrft === 'number' ? body.size_sqrft : 0;
    const normalizedHeight = typeof body.height === 'number' ? body.height : 0;
    
    // Define optional fields that should default to 0
    const optionalFields = [
      'nGlass', 'neGlass', 'eGlass', 'seGlass', 'sGlass', 'swGlass', 'wGlass', 'nwGlass', 'skyLight',
      'nTransGainWallGlass', 'neTransGainWallGlass', 'eTransGainWallGlass', 'seTransGainWallGlass',
      'sTransGainWallGlass', 'swTransGainWallGlass', 'wTransGainWallGlass', 'nwTransGainWallGlass',
      'roofSun', 'roofShaded',
      'nTransGainWallGlassLength', 'nTransGainWallGlassWidth', 'neTransGainWallGlassLength', 'neTransGainWallGlassWidth',
      'eTransGainWallGlassLength', 'eTransGainWallGlassWidth', 'seTransGainWallGlassLength', 'seTransGainWallGlassWidth',
      'sTransGainWallGlassLength', 'sTransGainWallGlassWidth', 'swTransGainWallGlassLength', 'swTransGainWallGlassWidth',
      'wTransGainWallGlassLength', 'wTransGainWallGlassWidth', 'nwTransGainWallGlassLength', 'nwTransGainWallGlassWidth',
      'roofSunLength', 'roofSunWidth', 'roofShadedLength', 'roofShadedWidth',
      'partition', 'partitionNorthLength', 'partitionNorthWidth', 'partitionSouthLength', 'partitionSouthWidth',
      'partitionEastLength', 'partitionEastWidth', 'partitionWestLength', 'partitionWestWidth',
      'eqLoad' // Equipment Load is optional
    ];
    
    // Process optional fields - set to 0 if not provided or empty
    const processedBody = { ...body };
    optionalFields.forEach(field => {
      if (processedBody[field] === undefined || processedBody[field] === null || processedBody[field] === '') {
        processedBody[field] = 0;
      }
    });
    
    const filledBody = {
      ...defaultHvacValues,
      ...processedBody,
      projectName: body.projectName ?? defaultHvacValues.projectName,
      space_name: normalizedSpaceName || defaultHvacValues.space_name,
      size_sqrft: normalizedSize ?? defaultHvacValues.size_sqrft,
      height: normalizedHeight ?? defaultHvacValues.height,
    };

    // Validate input data (after filling defaults)
    const validationResult = hvacInputSchema.safeParse(filledBody);
    
    if (!validationResult.success) {
      const errorDetails = (validationResult.error?.issues ?? []).map((err) => ({
        field: err.path.map(String).join('.'),
        message: err.message,
        code: err.code || 'validation_error'
      }))

      const response: HvacApiResponse = {
        success: false,
        error: 'Validation failed',
        message: errorDetails.length
          ? `Please fix the following errors: ${errorDetails.map(e => `${e.field}: ${e.message}`).join(', ')}`
          : 'Validation failed. Please check your inputs.',
        details: errorDetails
      };
      return NextResponse.json(response, { status: 400 });
    }

    const inputData: HvacInputData = validationResult.data as any;
    
    // Calculate size_cuft if not provided
    if (!inputData.size_cuft) {
      inputData.size_cuft = Math.ceil((inputData.size_sqrft || 0) * (inputData.height || 0));
    }

    // Initialize calculation service
    const calculationService = new HvacCalculationService();
    
    // Perform calculations for all conditions
    const results = calculationService.calculateAll(inputData);

    // Apply additional formatting to ensure HVAC decimal precision (4 decimal places)
    const formattedResults = formatCalculationResults(results);

    const responseData = {
      space_output: {
        solarGainResult: formattedResults.summer.solarGainResult,
        solarTransGainWallresult: formattedResults.summer.solarTransGainWallresult,
        internalHeatGainResult: formattedResults.summer.internalHeatGainResult,
        transGainExceptWallResult: formattedResults.summer.transGainExceptWallResult,
        outsideAirResult: formattedResults.summer.outsideAirResult,
        mainCalculationResult: formattedResults.summer,
        winterCal: formattedResults.winter,
        monsoonCal: formattedResults.monsoon,
      },
    };

    if (shouldSave) {
      const user = await getAuthenticatedUser(request);
      if (!user) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized' } as HvacApiResponse,
          { status: 401 }
        );
      }

      const resolvedProjectId = projectIdFromQuery || (inputData as any).project_id || (body.projectId as string | undefined) || undefined;
      const hvacData: any = {
        spaceName: inputData.space_name,
        companyId: user.companyId!,
        userId: user.id,
        sizeSqrft: inputData.size_sqrft,
        sizeCuft: inputData.size_cuft,
        rev: inputData.rev || null,
        spaceInput: JSON.stringify(inputData), // Convert object to JSON string
        spaceOutput: JSON.stringify(responseData.space_output), // Convert object to JSON string
      };

      // Handle project relation properly
      if (resolvedProjectId) {
        hvacData.project = {
          connect: { id: resolvedProjectId }
        };
      }

      let savedCalc: any;
      try {
        if (calcId) {
          savedCalc = await prisma.hvacCalculation.update({
            where: { id: calcId },
            data: hvacData,
            include: {
              project: { select: { name: true } },
              user: { select: { firstName: true, lastName: true } },
            },
          });
        } else if (resolvedProjectId) {
          const existing = await prisma.hvacCalculation.findFirst({
            where: { projectId: resolvedProjectId, spaceName: inputData.space_name, companyId: user.companyId as any },
          });
          if (existing) {
            savedCalc = await prisma.hvacCalculation.update({
              where: { id: existing.id },
              data: hvacData,
              include: {
                project: { select: { name: true } },
                user: { select: { firstName: true, lastName: true } },
              },
            });
          } else {
            savedCalc = await prisma.hvacCalculation.create({
              data: hvacData,
              include: {
                project: { select: { name: true } },
                user: { select: { firstName: true, lastName: true } },
              },
            });
          }
        } else {
          savedCalc = await prisma.hvacCalculation.create({
            data: hvacData,
            include: {
              project: { select: { name: true } },
              user: { select: { firstName: true, lastName: true } },
            },
          });
        }
      } catch (prismaError: any) {
        console.error('Prisma operation failed:', prismaError);
        const response: HvacApiResponse = {
          success: false,
          error: 'Database operation failed',
          message: prismaError.message || 'Failed to save HVAC calculation',
        };
        return NextResponse.json(response, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        data: {
          id: savedCalc.id,
          spaceName: savedCalc.spaceName,
          projectId: savedCalc.projectId,
          projectName: savedCalc.project?.name || null,
          userId: savedCalc.userId,
          sizeSqrft: savedCalc.sizeSqrft,
          sizeCuft: savedCalc.sizeCuft,
          rev: savedCalc.rev,
          spaceInput: savedCalc.spaceInput ? JSON.parse(savedCalc.spaceInput) : {},
          spaceOutput: savedCalc.spaceOutput ? JSON.parse(savedCalc.spaceOutput) : {},
          space_output: savedCalc.spaceOutput ? JSON.parse(savedCalc.spaceOutput) : {},
          createdAt: savedCalc.createdAt,
          updatedAt: savedCalc.updatedAt,
        },
        message: calcId ? 'HVAC calculation updated successfully' : 'HVAC calculation saved successfully',
      } as HvacApiResponse);
    }

    const response: HvacApiResponse = {
      success: true,
      data: responseData,
      message: 'HVAC calculations completed successfully',
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('HVAC calculation error:', error);
    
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
    message: 'HVAC calculation API endpoint is available',
    endpoints: {
      POST: '/api/hvac-calculations/calculate - Calculate HVAC for all conditions',
    },
  });
}