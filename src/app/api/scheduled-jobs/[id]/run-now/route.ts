import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { executeJobById } from "@/services/scheduler/engine";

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
    const result = await executeJobById(id, session.user.id);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error running job:", error);
    return NextResponse.json(
      { error: "Failed to run job" },
      { status: 500 }
    );
  }
}
