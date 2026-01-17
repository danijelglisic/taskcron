import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ScheduledJobsClient } from "./scheduled-jobs-client";

async function getJobsData(userId: string) {
  const [jobs, emailAccounts] = await Promise.all([
    prisma.scheduledJob.findMany({
      where: { userId },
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
    }),
    prisma.emailAccount.findMany({
      where: { userId },
      select: { id: true, email: true, provider: true },
    }),
  ]);

  return { jobs, emailAccounts };
}

export default async function JobsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const { jobs, emailAccounts } = await getJobsData(session.user.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Scheduled Jobs</h1>
          <p className="text-muted-foreground">
            Manage your automated email tasks
          </p>
        </div>
      </div>

      <ScheduledJobsClient initialJobs={jobs} emailAccounts={emailAccounts} />
    </div>
  );
}
