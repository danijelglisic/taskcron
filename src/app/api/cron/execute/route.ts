import { NextResponse } from "next/server";
import { executePendingJobs } from "@/services/scheduler/engine";

export async function POST(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  const expectedSecret = process.env.CRON_SECRET;

  if (!expectedSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET not configured" },
      { status: 500 }
    );
  }

  const providedSecret = authHeader?.replace("Bearer ", "");

  if (providedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await executePendingJobs();

    return NextResponse.json({
      success: true,
      executed: result.executed,
      failed: result.failed,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cron execution error:", error);
    return NextResponse.json(
      { error: "Failed to execute pending jobs" },
      { status: 500 }
    );
  }
}

// Also support GET for easier testing/monitoring
export async function GET(request: Request) {
  return POST(request);
}
