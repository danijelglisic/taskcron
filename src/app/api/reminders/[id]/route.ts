import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { calculateInitialNextDue } from "@/lib/reminder-utils";

const updateReminderSchema = z.object({
  groupId: z.string().optional(),
  title: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  amount: z.number().optional().nullable(),
  currency: z.string().optional(),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly", "custom"]).optional(),
  dayOfMonth: z.number().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().min(0).max(6).optional().nullable(),
  monthOfYear: z.number().min(1).max(12).optional().nullable(),
  customCron: z.string().optional().nullable(),
  notifyDaysBefore: z.number().min(0).max(30).optional(),
  notifyEmail: z.boolean().optional(),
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

    const reminder = await prisma.reminder.findFirst({
      where: {
        id,
        group: { userId: session.user.id },
      },
      include: {
        group: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    if (!reminder) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    return NextResponse.json(reminder);
  } catch (error) {
    console.error("Error fetching reminder:", error);
    return NextResponse.json(
      { error: "Failed to fetch reminder" },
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
    const data = updateReminderSchema.parse(body);

    // Verify ownership
    const existing = await prisma.reminder.findFirst({
      where: {
        id,
        group: { userId: session.user.id },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    // If frequency changed, recalculate next due
    let nextDue = existing.nextDue;
    if (data.frequency && data.frequency !== existing.frequency) {
      nextDue = calculateInitialNextDue(
        data.frequency,
        data.dayOfMonth ?? existing.dayOfMonth,
        data.dayOfWeek ?? existing.dayOfWeek,
        data.monthOfYear ?? existing.monthOfYear
      );
    }

    // If group changed, verify ownership of new group
    if (data.groupId && data.groupId !== existing.groupId) {
      const newGroup = await prisma.reminderGroup.findFirst({
        where: { id: data.groupId, userId: session.user.id },
      });
      if (!newGroup) {
        return NextResponse.json({ error: "Group not found" }, { status: 404 });
      }
    }

    const reminder = await prisma.reminder.update({
      where: { id },
      data: {
        ...(data.groupId && { groupId: data.groupId }),
        ...(data.title && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.amount !== undefined && { amount: data.amount }),
        ...(data.currency && { currency: data.currency }),
        ...(data.frequency && { frequency: data.frequency, nextDue }),
        ...(data.dayOfMonth !== undefined && { dayOfMonth: data.dayOfMonth }),
        ...(data.dayOfWeek !== undefined && { dayOfWeek: data.dayOfWeek }),
        ...(data.monthOfYear !== undefined && { monthOfYear: data.monthOfYear }),
        ...(data.customCron !== undefined && { customCron: data.customCron }),
        ...(data.notifyDaysBefore !== undefined && { notifyDaysBefore: data.notifyDaysBefore }),
        ...(data.notifyEmail !== undefined && { notifyEmail: data.notifyEmail }),
      },
      include: {
        group: {
          select: { id: true, name: true, color: true },
        },
      },
    });

    return NextResponse.json(reminder);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Error updating reminder:", error);
    return NextResponse.json(
      { error: "Failed to update reminder" },
      { status: 500 }
    );
  }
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
    const existing = await prisma.reminder.findFirst({
      where: {
        id,
        group: { userId: session.user.id },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }

    await prisma.reminder.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting reminder:", error);
    return NextResponse.json(
      { error: "Failed to delete reminder" },
      { status: 500 }
    );
  }
}
