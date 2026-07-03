import { NextRequest, NextResponse } from 'next/server';
import { HvacInputData, HvacApiResponse } from '../../../../types/hvac-calculator';
import { hvacInputSchema, defaultHvacValues } from '../../../../lib/validations/hvac-validation';
import { prisma } from '@/lib/db';
import { getAuthenticatedUser } from '@/lib/auth';

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' } as HvacApiResponse,
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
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

        // Prepare data for saving (without calculations)
        const hvacData: any = {
            spaceName: inputData.space_name || '',
            sizeSqrft: inputData.size_sqrft || 0,
            sizeCuft: inputData.size_cuft || Math.round((inputData.size_sqrft || 0) * (inputData.height || 0)),
            rev: inputData.rev || '',
            spaceInput: JSON.stringify(inputData), // Convert object to JSON string
            userId: user.id,
            companyId: user.companyId,
        };

        // Handle project relation properly
        if (body.projectId) {
            hvacData.project = {
                connect: { id: body.projectId }
            };
        }

        let savedCalc: any;
        try {
            if (calcId) {
                // Update existing calculation
                savedCalc = await prisma.hvacCalculation.update({
                    where: { id: calcId },
                    data: hvacData,
                    include: {
                        project: { select: { name: true } },
                        user: { select: { firstName: true, lastName: true } },
                    },
                });
            } else {
                // Create new calculation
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
                space_output: savedCalc.spaceOutput, // This is required by HvacSpaceOutput
            },
            message: calcId ? 'HVAC calculation updated successfully' : 'HVAC calculation saved successfully',
        } as HvacApiResponse);

    } catch (error) {
        console.error('HVAC save error:', error);

        const response: HvacApiResponse = {
            success: false,
            error: 'Internal server error',
            message: error instanceof Error ? error.message : 'An unexpected error occurred',
        };

        return NextResponse.json(response, { status: 500 });
    }
}
