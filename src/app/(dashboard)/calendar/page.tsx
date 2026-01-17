import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CalendarClient } from "./calendar-client";

async function getCalendarData(userId: string) {
  const [reminders, jobs] = await Promise.all([
    prisma.reminder.findMany({
      where: {
        group: { userId },
      },
      include: {
        group: { select: { name: true, color: true } },
      },
      orderBy: { nextDue: "asc" },
    }),
    prisma.scheduledJob.findMany({
      where: { userId, enabled: true },
      select: {
        id: true,
        name: true,
        nextRun: true,
        frequency: true,
      },
    }),
  ]);

  return { reminders, jobs };
}

export default async function CalendarPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const { reminders, jobs } = await getCalendarData(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Calendar</h1>
        <p className="text-muted-foreground">
          View your reminders and scheduled jobs
        </p>
      </div>

      <CalendarClient reminders={reminders} jobs={jobs} />
    </div>
  );
}
