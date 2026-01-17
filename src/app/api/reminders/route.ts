import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { calculateInitialNextDue } from "@/lib/reminder-utils";

const createReminderSchema = z.object({
  groupId: z.string().min(1, "Group is required"),
  title: z.string().min(1, "Title is required").max(100),
  description: z.string().optional(),
  amount: z.number().optional().nullable(),
  currency: z.string().default("EUR"),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly", "custom"]),
  dayOfMonth: z.number().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().min(0).max(6).optional().nullable(),
  monthOfYear: z.number().min(1).max(12).optional().nullable(),
  customCron: z.string().optional().nullable(),
  notifyDaysBefore: z.number().min(0).max(30).default(3),
  notifyEmail: z.boolean().default(true),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get("groupId");

    const reminders = await prisma.reminder.findMany({
      where: {
        group: {
          userId: session.user.id,
          ...(groupId && { id: groupId }),
        },
      },
      include: {
        group: {
          select: { id: true, name: true, color: true },
        },
      },
      orderBy: { nextDue: "asc" },
    });

    return NextResponse.json(reminders);
  } catch (error) {
    console.error("Error fetching reminders:", error);
    return NextResponse.json(
      { error: "Failed to fetch reminders" },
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
    const data = createReminderSchema.parse(body);

    // Verify group ownership
    const group = await prisma.reminderGroup.findFirst({
      where: {
        id: data.groupId,
        userId: session.user.id,
      },
    });

    if (!group) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    // Calculate next due date
    const nextDue = calculateInitialNextDue(
      data.frequency,
      data.dayOfMonth,
      data.dayOfWeek,
      data.monthOfYear
    );

    const reminder = await prisma.reminder.create({
      data: {
        groupId: data.groupId,
        title: data.title,
        description: data.description,
        amount: data.amount,
        currency: data.currency,
        frequency: data.frequency,
        dayOfMonth: data.dayOfMonth,
        dayOfWeek: data.dayOfWeek,
        monthOfYear: data.monthOfYear,
        customCron: data.customCron,
        nextDue,
        notifyDaysBefore: data.notifyDaysBefore,
        notifyEmail: data.notifyEmail,
      },
      include: {
        group: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    return NextResponse.json(reminder, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Error creating reminder:", error);
    return NextResponse.json(
      { error: "Failed to create reminder" },
      { status: 500 }
    );
  }
}
