import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

async function getDashboardData(userId: string) {
  const [upcomingReminders, recentJobs, emailAccounts] = await Promise.all([
    // Upcoming reminders (next 7 days)
    prisma.reminder.findMany({
      where: {
        group: { userId },
        nextDue: {
          lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      },
      include: {
        group: { select: { name: true, color: true } },
      },
      orderBy: { nextDue: "asc" },
      take: 5,
    }),
    // Recent job executions
    prisma.jobLog.findMany({
      where: {
        job: { userId },
      },
      include: {
        job: { select: { name: true } },
      },
      orderBy: { executedAt: "desc" },
      take: 5,
    }),
    // Email accounts status
    prisma.emailAccount.findMany({
      where: { userId },
      select: {
        id: true,
        email: true,
        provider: true,
        tokenExpiry: true,
      },
    }),
  ]);

  return { upcomingReminders, recentJobs, emailAccounts };
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const { upcomingReminders, recentJobs, emailAccounts } = await getDashboardData(
    session.user.id
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back{session.user.name ? `, ${session.user.name}` : ""}!
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Stats Cards */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Upcoming Reminders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{upcomingReminders.length}</div>
            <p className="text-xs text-muted-foreground">In the next 7 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Connected Accounts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{emailAccounts.length}</div>
            <p className="text-xs text-muted-foreground">Email accounts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Recent Executions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{recentJobs.length}</div>
            <p className="text-xs text-muted-foreground">Job runs logged</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Upcoming Reminders */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Reminders</CardTitle>
            <CardDescription>Next 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingReminders.length === 0 ? (
              <p className="text-muted-foreground text-sm">No upcoming reminders</p>
            ) : (
              <div className="space-y-3">
                {upcomingReminders.map((reminder) => {
                  const daysUntil = Math.ceil(
                    (reminder.nextDue.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
                  );
                  return (
                    <div
                      key={reminder.id}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: reminder.group.color }}
                        />
                        <div>
                          <p className="font-medium">{reminder.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {reminder.group.name}
                          </p>
                        </div>
                      </div>
                      <Badge variant={daysUntil <= 1 ? "destructive" : "secondary"}>
                        {daysUntil === 0
                          ? "Today"
                          : daysUntil === 1
                          ? "Tomorrow"
                          : `${daysUntil} days`}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
            <Link
              href="/reminders"
              className="block mt-4 text-sm text-primary hover:underline"
            >
              View all reminders →
            </Link>
          </CardContent>
        </Card>

        {/* Recent Job Executions */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Job Executions</CardTitle>
            <CardDescription>Latest job runs</CardDescription>
          </CardHeader>
          <CardContent>
            {recentJobs.length === 0 ? (
              <p className="text-muted-foreground text-sm">No job executions yet</p>
            ) : (
              <div className="space-y-3">
                {recentJobs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                  >
                    <div>
                      <p className="font-medium">{log.job.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {log.executedAt.toLocaleString()}
                      </p>
                    </div>
                    <Badge
                      variant={log.status === "success" ? "default" : "destructive"}
                    >
                      {log.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
            <Link
              href="/jobs"
              className="block mt-4 text-sm text-primary hover:underline"
            >
              View all jobs →
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Email Accounts Status */}
      <Card>
        <CardHeader>
          <CardTitle>Email Accounts</CardTitle>
          <CardDescription>Connected email accounts status</CardDescription>
        </CardHeader>
        <CardContent>
          {emailAccounts.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No email accounts connected.{" "}
              <Link href="/settings/email-accounts" className="text-primary hover:underline">
                Connect one now →
              </Link>
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {emailAccounts.map((account) => {
                const isExpired =
                  account.provider !== "yahoo" &&
                  account.tokenExpiry &&
                  new Date(account.tokenExpiry) <= new Date();
                return (
                  <div
                    key={account.id}
                    className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                  >
                    <div className="text-2xl">
                      {account.provider === "gmail"
                        ? "📧"
                        : account.provider === "outlook"
                        ? "📬"
                        : "📮"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{account.email}</p>
                      <p className="text-sm text-muted-foreground capitalize">
                        {account.provider}
                      </p>
                    </div>
                    <Badge variant={isExpired ? "destructive" : "default"}>
                      {isExpired ? "Expired" : "Connected"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
