import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import jsPDF from "jspdf";
import { getCompanyDateFormat, formatDateServer } from "@/lib/utils/server-date-format";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id: projectId } = await params;
    const stageId = new URL(request.url).searchParams.get("stageId");
    if (!stageId) return NextResponse.json({ error: "Stage ID required" }, { status: 400 });

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { company: true }
    });

    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const stage = await prisma.workflowStage.findFirst({
      where: { id: stageId, projectId },
      include: { tasks: { orderBy: { order: "asc" } } }
    });

    if (!stage)
      return NextResponse.json({ error: "Stage not found for this project" }, { status: 404 });

    const companyDateFormat = await getCompanyDateFormat(user.companyId as string);

    // PDF INIT
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    pdf.setFont("helvetica");

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 36;
    let y = margin;

    function ensureSpace(h: number) {
      if (y + h > pageH - margin) {
        pdf.addPage();
        y = margin;
      }
    }

    // COLORS
    const palette = {
      headerBg: [15, 76, 129],
      headerText: [255, 255, 255],
      accent: [58, 123, 213],
      text: [34, 34, 34],
      muted: [120, 126, 137],
      cardBorder: [230, 232, 235]
    };

    // ====================== HEADER ============================
    const headerH = 68;
    pdf.setFillColor(...palette.headerBg);
    pdf.rect(0, 0, pageW, headerH, "F");

    pdf.setFontSize(20);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.headerText);
    pdf.text(project.name, margin, headerH / 2 + 6);

    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Stage: ${stage.name}`, pageW - margin - 200, headerH / 2 + 6);
    pdf.text(formatDateServer(new Date().toISOString(), companyDateFormat), pageW - margin - 200, headerH / 2 + 22);

    y = headerH + 20;

    // ===========================================================
    //  PROJECT INFORMATION CARD (CLEAN SPACING)
    // ===========================================================

    ensureSpace(170);
    const cardH = 150;

    pdf.setDrawColor(...palette.cardBorder);
    pdf.rect(margin, y, pageW - margin * 2, cardH, "S");

    pdf.setFillColor(...palette.accent);
    pdf.rect(margin, y, 8, cardH, "F");

    pdf.setFontSize(13);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.text);
    pdf.text("Project Information", margin + 18, y + 22);

    const leftX = margin + 26;
    const rightX = leftX + 250;

    let ly = y + 46;
    let ry = y + 46;

    const addRowLeft = (label, value) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...palette.muted);
      pdf.text(label, leftX, ly);

      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...palette.text);
      pdf.text(String(value || "-"), leftX + 100, ly);

      ly += 16;
    };

    const addRowRight = (label, value) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...palette.muted);
      pdf.text(label, rightX, ry);

      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...palette.text);
      pdf.text(String(value || "-"), rightX + 100, ry);

      ry += 16;
    };

    addRowLeft("Project Name:", project.name);
    addRowLeft("Client:", project.clientName);
    addRowLeft("Client Email:", project.clientEmail);
    addRowLeft("Client Phone:", project.clientPhone);
    addRowLeft("Priority:", project.priority);
    addRowLeft("Budget:", project.budget ? `$${project.budget}` : "-");

    addRowRight("Status:", project.status);
    addRowRight("Start Date:", project.startDate ? formatDateServer(project.startDate, companyDateFormat) : "-");
    addRowRight("End Date:", project.endDate ? formatDateServer(project.endDate, companyDateFormat) : "-");
    addRowRight("Location:", project.locationAddress);
    addRowRight("Created:", formatDateServer(project.createdAt, companyDateFormat));
    addRowRight("Description:", project.description || "Not specified");

    y += cardH + 24;

    // ===========================================================
    //  STAGE DETAILS (2-col layout spacing corrected)
    // ===========================================================

    ensureSpace(180);
    const stageCardH = 160;

    pdf.setDrawColor(...palette.cardBorder);
    pdf.rect(margin, y, pageW - margin * 2, stageCardH, "S");

    pdf.setFillColor(...palette.accent);
    pdf.rect(margin, y, 8, stageCardH, "F");

    pdf.setFontSize(13);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.text);
    pdf.text("Stage Details", margin + 18, y + 22);

    const slX = margin + 26;
    const srX = slX + 260;

    let sy1 = y + 50;
    let sy2 = sy1 + 18;

    // row 1
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.muted);
    pdf.text("Stage:", slX, sy1);

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...palette.text);
    pdf.text(stage.name, slX + 90, sy1);

    pdf.setFont("helvetica", "bold");
    pdf.text("Total Tasks:", srX, sy1);

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...palette.text);
    pdf.text(String(stage.tasks.length), srX + 100, sy1);

    // row 2
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.muted);
    pdf.text("Order:", slX, sy2);

    pdf.setFont("helvetica", "normal");
    pdf.text(String(stage.order), slX + 90, sy2);

    pdf.setFont("helvetica", "bold");
    pdf.text("Status:", srX, sy2);

    pdf.setFont("helvetica", "normal");
    pdf.text(stage.status, srX + 100, sy2);

    // Description
    let descY = sy2 + 28;

    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.muted);
    pdf.text("Description:", slX, descY);

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...palette.text);
    const sDesc = pdf.splitTextToSize(stage.description || "-", pageW - margin * 2 - 120);
    pdf.text(sDesc, slX + 90, descY);

    descY += sDesc.length * 12 + 10;

    // Total Tasks (full width bottom)
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.muted);
    pdf.text("Total Tasks:", slX, descY);

    pdf.setFont("helvetica", "normal");
    pdf.text(String(stage.tasks.length), slX + 90, descY);

    y += stageCardH + 24;

    // ===========================================================
    // TASKS — CARD STYLE WITH SPACING FIX
    // ===========================================================

    pdf.setFontSize(13);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...palette.text);
    pdf.text("Tasks", margin, y);

    y += 20;

    for (let i = 0; i < stage.tasks.length; i++) {
      const t = stage.tasks[i];

      ensureSpace(160);

      const tCardH = 140;

      pdf.setDrawColor(...palette.cardBorder);
      pdf.rect(margin, y, pageW - margin * 2, tCardH, "S");

      pdf.setFillColor(...palette.accent);
      pdf.rect(margin, y, 8, tCardH, "F");

      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...palette.text);
      pdf.text(`Task: ${t.title}`, margin + 18, y + 22);

      const tLeft = margin + 26;
      const tRight = tLeft + 220;
      let ty = y + 52;

      pdf.setFontSize(10);

      // description
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...palette.muted);
      pdf.text("Description:", tLeft, ty);

      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...palette.text);
      const td = pdf.splitTextToSize(t.description || "-", 180);
      pdf.text(td, tLeft + 90, ty);

      ty += td.length * 12 + 14;

      // Status
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(...palette.muted);
      pdf.text("Status:", tLeft, ty);

      pdf.setFont("helvetica", "normal");
      pdf.text(t.status, tLeft + 90, ty);

      // Priority
      pdf.setFont("helvetica", "bold");
      pdf.text("Priority:", tRight, ty);

      pdf.setFont("helvetica", "normal");
      pdf.text(t.priority, tRight + 90, ty);

      ty += 16;

      // Due Date
      pdf.setFont("helvetica", "bold");
      pdf.text("Due Date:", tLeft, ty);

      pdf.setFont("helvetica", "normal");
      pdf.text(
        t.dueDate ? formatDateServer(t.dueDate, companyDateFormat) : "Not set",
        tLeft + 90,
        ty
      );

      // Created
      pdf.setFont("helvetica", "bold");
      pdf.text("Created:", tRight, ty);

      pdf.setFont("helvetica", "normal");
      pdf.text(
        t.createdAt ? formatDateServer(t.createdAt, companyDateFormat) : "-",
        tRight + 90,
        ty
      );

      y += tCardH + 24;
    }

    // FOOTER PAGES
    const totalPages = pdf.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...palette.muted);
      pdf.text(`Page ${p} of ${totalPages}`, pageW / 2, pageH - 24, { align: "center" });
    }

    const buf = pdf.output("arraybuffer");
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: { "Content-Type": "application/pdf" }
    });

  } catch (err) {
    console.error("PDF ERROR:", err);
    return NextResponse.json({ error: "PDF error", details: String(err) }, { status: 500 });
  }
}
