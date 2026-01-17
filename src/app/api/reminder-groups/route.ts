import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createGroupSchema = z.object({
  name: z.string().min(1, "Name is required").max(50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format"),
  icon: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const groups = await prisma.reminderGroup.findMany({
      where: { userId: session.user.id },
      include: {
        reminders: {
          orderBy: { nextDue: "asc" },
        },
        _count: {
          select: { reminders: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(groups);
  } catch (error) {
    console.error("Error fetching reminder groups:", error);
    return NextResponse.json(
      { error: "Failed to fetch reminder groups" },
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
    const data = createGroupSchema.parse(body);

    const group = await prisma.reminderGroup.create({
      data: {
        userId: session.user.id,
        name: data.name,
        color: data.color,
        icon: data.icon,
      },
    });

    return NextResponse.json(group, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Error creating reminder group:", error);
    return NextResponse.json(
      { error: "Failed to create reminder group" },
      { status: 500 }
    );
  }
}
