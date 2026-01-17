import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    // Verify ownership
    const job = await prisma.scheduledJob.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const updatedJob = await prisma.scheduledJob.update({
      where: { id },
      data: { enabled: !job.enabled },
    });

    return NextResponse.json({
      success: true,
      enabled: updatedJob.enabled,
    });
  } catch (error) {
    console.error("Error toggling job:", error);
    return NextResponse.json(
      { error: "Failed to toggle job" },
      { status: 500 }
    );
  }
}
