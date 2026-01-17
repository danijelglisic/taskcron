import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { generateCronExpression, calculateNextRun } from "@/lib/cron-utils";

const createJobSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  jobType: z.enum(["forward_email", "send_reminder"]),
  sourceAccountId: z.string().optional(),
  sourceFilter: z
    .object({
      from: z.string().optional(),
      subject: z.string().optional(),
    })
    .optional(),
  destinationEmail: z.string().email().optional(),
  frequency: z.enum(["daily", "weekly", "monthly"]),
  dayOfMonth: z.number().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().min(0).max(6).optional().nullable(),
  timeOfDay: z.string().regex(/^\d{2}:\d{2}$/).default("09:00"),
  enabled: z.boolean().default(true),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const jobs = await prisma.scheduledJob.findMany({
      where: { userId: session.user.id },
      include: {
        sourceAccount: {
          select: { id: true, email: true, provider: true },
        },
        jobLogs: {
          orderBy: { executedAt: "desc" },
          take: 5,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(jobs);
  } catch (error) {
    console.error("Error fetching scheduled jobs:", error);
    return NextResponse.json(
      { error: "Failed to fetch scheduled jobs" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const data = createJobSchema.parse(body);

    // Validate source account ownership if provided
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

    // Generate cron expression
    const cronExpression = generateCronExpression(
      data.frequency,
      data.timeOfDay,
      data.dayOfMonth,
      data.dayOfWeek
    );

    // Calculate next run
    const nextRun = calculateNextRun(
      data.frequency,
      data.timeOfDay,
      data.dayOfMonth,
      data.dayOfWeek
    );

    const job = await prisma.scheduledJob.create({
      data: {
        userId: session.user.id,
        name: data.name,
        jobType: data.jobType,
        sourceAccountId: data.sourceAccountId,
        sourceFilter: data.sourceFilter
          ? JSON.stringify(data.sourceFilter)
          : null,
        destinationEmail: data.destinationEmail,
        frequency: data.frequency,
        dayOfMonth: data.dayOfMonth,
        dayOfWeek: data.dayOfWeek,
        timeOfDay: data.timeOfDay,
        cronExpression,
        nextRun,
        enabled: data.enabled,
      },
      include: {
        sourceAccount: {
          select: { id: true, email: true, provider: true },
        },
      },
    });

    return NextResponse.json(job, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Error creating scheduled job:", error);
    return NextResponse.json(
      { error: "Failed to create scheduled job" },
      { status: 500 }
    );
  }
}
