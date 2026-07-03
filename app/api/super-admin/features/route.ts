import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") || "1");
    const limit = Number.parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";
    const enabled = searchParams.get("enabled") || "";

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (enabled !== "") {
      where.enabled = enabled === "true";
    }

    // Get total count
    const total = await prisma.feature.count({ where });

    // Get features with pagination and plan relationships
    const features = await prisma.feature.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        [sortBy]: sortOrder,
      },
      include: {
        featurePlans: {
          include: {
            plan: true,
          },
        },
      },
    });

    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    return NextResponse.json({
      data: features,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext,
        hasPrev,
      },
    });
  } catch (error) {
    console.error("Error fetching features:", error);
    return NextResponse.json(
      { message: "Failed to fetch features" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, module, plans, limits } = body;

    // Validation
    if (!name || !description) {
      return NextResponse.json(
        {
          message: "Missing required fields",
          errors: {
            name: !name ? ["Name is required"] : [],
            description: !description ? ["Description is required"] : [],
          },
        },
        { status: 400 },
      );
    }

    // Check if at least one plan is selected (handle dynamic plans)
    const selectedPlans = Object.entries(plans || {}).filter(
      ([_, enabled]) => enabled,
    );
    if (selectedPlans.length === 0) {
      return NextResponse.json(
        {
          message: "At least one plan must be selected",
          errors: {
            plans: ["At least one plan must be selected"],
          },
        },
        { status: 400 },
      );
    }

    // Get all plans to match by name and billing cycle
    const allPlans = await prisma.plan.findMany({
      select: { id: true, name: true, billingCycle: true },
    });

    // Create a mapping of plan name + billing cycle to ID
    const planKeyToId = allPlans.reduce(
      (acc, plan) => {
        const key = `${plan.name}-${plan.billingCycle}`;
        acc[key] = plan.id;
        // Also add mapping for just plan name (fallback for old format)
        acc[plan.name] = plan.id;
        return acc;
      },
      {} as Record<string, string>,
    );

    // Debug logging
    console.log("API - Received selectedPlans:", selectedPlans);
    console.log("API - Available plan keys:", Object.keys(planKeyToId));

    // Create the feature
    const feature = await prisma.feature.create({
      data: {
        name,
        description,
        module: module || "", // Default to empty string if not provided
        category: "General", // Default category since we removed it from the UI
        enabled: true,
      },
    });

    // Create feature-plan relationships
    const featurePlanData = selectedPlans
      .map(([planKey]) => {
        let planId = planKeyToId[planKey];

        // If not found with full key, try to find by plan name only
        if (!planId) {
          const planName = planKey.replace(/-(monthly|yearly)$/, "");
          planId = planKeyToId[planName];
        }

        if (!planId) {
          console.error(`Plan not found for key: ${planKey}`);
          console.error("Available keys:", Object.keys(planKeyToId));
          throw new Error(`Plan not found: ${planKey}`);
        }

        return {
          featureId: feature.id,
          planId,
          limit: limits?.[planKey] || null,
        };
      })
      .filter(
        (
          item,
        ): item is {
          featureId: string;
          planId: string;
          limit: string | null;
        } => item !== null,
      );

    // Remove duplicates from featurePlanData - keep the one with a limit if both exist
    const uniqueFeaturePlanData = featurePlanData.reduce((acc, current) => {
      const key = `${current.featureId}-${current.planId}`;
      const existing = acc.get(key);

      if (!existing) {
        acc.set(key, current);
      } else if (current.limit !== null && existing.limit === null) {
        // If current has a limit and existing doesn't, replace it
        acc.set(key, current);
      }
      // Otherwise keep the existing one

      return acc;
    }, new Map<string, any>());

    const finalFeaturePlanData = Array.from(uniqueFeaturePlanData.values());

    // Create feature-plan relationships
    if (finalFeaturePlanData.length > 0) {
      await prisma.featurePlan.createMany({
        data: finalFeaturePlanData,
      });
    }

    return NextResponse.json(feature, { status: 201 });
  } catch (error) {
    console.error("Error creating feature:", error);
    return NextResponse.json(
      { message: "Failed to create feature" },
      { status: 500 },
    );
  }
}
