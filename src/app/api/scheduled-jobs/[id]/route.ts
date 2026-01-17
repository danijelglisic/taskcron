import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { generateCronExpression, calculateNextRun } from "@/lib/cron-utils";

const updateJobSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  jobType: z.enum(["forward_email", "send_reminder"]).optional(),
  sourceAccountId: z.string().optional().nullable(),
  sourceFilter: z
    .object({
      from: z.string().optional(),
      subject: z.string().optional(),
    })
    .optional()
    .nullable(),
  destinationEmail: z.string().email().optional().nullable(),
  frequency: z.enum(["daily", "weekly", "monthly"]).optional(),
  dayOfMonth: z.number().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().min(0).max(6).optional().nullable(),
  timeOfDay: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  enabled: z.boolean().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const job = await prisma.scheduledJob.findFirst({
      where: { id, userId: session.user.id },
      include: {
        sourceAccount: {
          select: { id: true, email: true, provider: true },
        },
        jobLogs: {
          orderBy: { executedAt: "desc" },
          take: 20,
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    return NextResponse.json(job);
  } catch (error) {
    console.error("Error fetching scheduled job:", error);
    return NextResponse.json(
      { error: "Failed to fetch scheduled job" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const data = updateJobSchema.parse(body);

    // Verify ownership
    const existing = await prisma.scheduledJob.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Validate source account if provided
    if (data.sourceAccountId) {
      const account = await prisma.emailAccount.findFirst({
        where: { id: data.sourceAccountId, userId: session.user.id },
      });
      if (!account) {
        return NextResponse.json(
          { error: "Email account not found" },
          { status: 404 }
        );
      }
    }

    // Recalculate cron and next run if schedule changed
    const frequency = data.frequency || existing.frequency;
    const timeOfDay = data.timeOfDay || existing.timeOfDay;
    const dayOfMonth =
      data.dayOfMonth !== undefined ? data.dayOfMonth : existing.dayOfMonth;
    const dayOfWeek =
      data.dayOfWeek !== undefined ? data.dayOfWeek : existing.dayOfWeek;

    const cronExpression = generateCronExpression(
      frequency,
      timeOfDay,
      dayOfMonth,
      dayOfWeek
    );

    const nextRun = calculateNextRun(frequency, timeOfDay, dayOfMonth, dayOfWeek);

    const job = await prisma.scheduledJob.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.jobType && { jobType: data.jobType }),
        ...(data.sourceAccountId !== undefined && {
          sourceAccountId: data.sourceAccountId,
        }),
        ...(data.sourceFilter !== undefined && {
          sourceFilter: data.sourceFilter
            ? JSON.stringify(data.sourceFilter)
            : null,
        }),
        ...(data.destinationEmail !== undefined && {
          destinationEmail: data.destinationEmail,
        }),
        ...(data.frequency && { frequency: data.frequency }),
        ...(data.dayOfMonth !== undefined && { dayOfMonth: data.dayOfMonth }),
        ...(data.dayOfWeek !== undefined && { dayOfWeek: data.dayOfWeek }),
        ...(data.timeOfDay && { timeOfDay: data.timeOfDay }),
        ...(data.enabled !== undefined && { enabled: data.enabled }),
        cronExpression,
        nextRun,
      },
      include: {
        sourceAccount: {
          select: { id: true, email: true, provider: true },
        },
      },
    });

    return NextResponse.json(job);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Error updating scheduled job:", error);
    return NextResponse.json(
      { error: "Failed to update scheduled job" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // PATCH is an alias for PUT for partial updates
  return PUT(request, { params });
}

export async function DELETE(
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
    const existing = await prisma.scheduledJob.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    await prisma.scheduledJob.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting scheduled job:", error);
    return NextResponse.json(
      { error: "Failed to delete scheduled job" },
      { status: 500 }
    );
  }
}
