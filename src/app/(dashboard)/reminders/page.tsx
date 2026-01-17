import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ReminderGroupsClient } from "./reminder-groups-client";

async function getReminderGroups(userId: string) {
  return prisma.reminderGroup.findMany({
    where: { userId },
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
}

export default async function RemindersPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const groups = await getReminderGroups(session.user.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Reminders</h1>
          <p className="text-muted-foreground">
            Manage your reminder groups and reminders
          </p>
        </div>
      </div>

      <ReminderGroupsClient initialGroups={groups} />
    </div>
  );
}
