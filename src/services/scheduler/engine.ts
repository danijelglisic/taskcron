import { prisma } from "@/lib/prisma";
import { calculateNextRun, parseSourceFilter } from "@/lib/cron-utils";
import { calculateNextDue } from "@/lib/reminder-utils";
import { forwardEmails } from "@/services/email/forwarder";
import { sendViaGmail, sendViaOutlook, sendViaYahoo } from "@/services/email/sender";
import { decrypt } from "@/lib/encryption";
import type { ScheduledJob, EmailAccount } from "@prisma/client";

export interface JobExecutionResult {
  success: boolean;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Execute all pending jobs
 */
export async function executePendingJobs(): Promise<{
  executed: number;
  failed: number;
  results: Array<{ jobId: string; result: JobExecutionResult }>;
}> {
  const now = new Date();
  const results: Array<{ jobId: string; result: JobExecutionResult }> = [];

  // Find jobs that are due
  const pendingJobs = await prisma.scheduledJob.findMany({
    where: {
      enabled: true,
      nextRun: { lte: now },
    },
    include: {
      sourceAccount: true,
      user: true,
    },
  });

  let executed = 0;
  let failed = 0;

  for (const job of pendingJobs) {
    try {
      // Mark as pending
      await prisma.scheduledJob.update({
        where: { id: job.id },
        data: { lastStatus: "pending" },
      });

      // Execute based on job type
      const result = await executeJob(job);

      // Log result
      await prisma.jobLog.create({
        data: {
          jobId: job.id,
          status: result.success ? "success" : "failed",
          message: result.message,
          details: result.details ? JSON.stringify(result.details) : null,
        },
      });

      // Update job status and next run
      const nextRun = calculateNextRun(
        job.frequency,
        job.timeOfDay,
        job.dayOfMonth,
        job.dayOfWeek,
        now
      );

      await prisma.scheduledJob.update({
        where: { id: job.id },
        data: {
          lastRun: now,
          lastStatus: result.success ? "success" : "failed",
          lastError: result.success ? null : result.message,
          nextRun,
        },
      });

      if (result.success) {
        executed++;
      } else {
        failed++;
      }

      results.push({ jobId: job.id, result });
    } catch (error) {
      failed++;
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      await prisma.jobLog.create({
        data: {
          jobId: job.id,
          status: "failed",
          message: errorMessage,
        },
      });

      await prisma.scheduledJob.update({
        where: { id: job.id },
        data: {
          lastRun: now,
          lastStatus: "failed",
          lastError: errorMessage,
          nextRun: calculateNextRun(
            job.frequency,
            job.timeOfDay,
            job.dayOfMonth,
            job.dayOfWeek,
            now
          ),
        },
      });

      results.push({
        jobId: job.id,
        result: { success: false, message: errorMessage },
      });
    }
  }

  return { executed, failed, results };
}

/**
 * Execute a single job
 */
async function executeJob(
  job: ScheduledJob & { sourceAccount: EmailAccount | null }
): Promise<JobExecutionResult> {
  switch (job.jobType) {
    case "forward_email":
      return executeForwardEmailJob(job);
    case "send_reminder":
      return executeSendReminderJob(job);
    default:
      return { success: false, message: `Unknown job type: ${job.jobType}` };
  }
}

/**
 * Get time range in milliseconds based on frequency
 */
function getFrequencyRange(frequency: string): number {
  switch (frequency) {
    case "daily":
      return 24 * 60 * 60 * 1000; // 1 day
    case "weekly":
      return 7 * 24 * 60 * 60 * 1000; // 7 days
    case "monthly":
      return 30 * 24 * 60 * 60 * 1000; // 30 days
    default:
      return 24 * 60 * 60 * 1000; // default 1 day
  }
}

/**
 * Execute email forwarding job
 */
async function executeForwardEmailJob(
  job: ScheduledJob & { sourceAccount: EmailAccount | null }
): Promise<JobExecutionResult> {
  if (!job.sourceAccount) {
    return { success: false, message: "Source email account not configured" };
  }

  if (!job.destinationEmail) {
    return { success: false, message: "Destination email not configured" };
  }

  const filter = parseSourceFilter(job.sourceFilter);

  // Calculate since date based on job frequency
  const timeRange = getFrequencyRange(job.frequency);
  const since = new Date(Date.now() - timeRange);

  const result = await forwardEmails(
    job.sourceAccount,
    { ...filter, since, limit: 100 },
    job.destinationEmail
  );

  return {
    success: result.success,
    message: result.success
      ? `Forwarded ${result.forwardedCount} email(s)`
      : `Failed: ${result.errors.join(", ")}`,
    details: {
      forwardedCount: result.forwardedCount,
      errors: result.errors,
    },
  };
}

/**
 * Execute reminder sending job
 */
async function executeSendReminderJob(
  job: ScheduledJob & { sourceAccount: EmailAccount | null }
): Promise<JobExecutionResult> {
  // Find reminders that are due within notification window
  const reminders = await prisma.reminder.findMany({
    where: {
      group: { userId: job.userId },
      notifyEmail: true,
      nextDue: {
        lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Next 7 days
      },
      OR: [
        { lastNotified: null },
        {
          lastNotified: {
            lt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Not notified in last 24 hours
          },
        },
      ],
    },
    include: {
      group: true,
    },
  });

  if (reminders.length === 0) {
    return { success: true, message: "No reminders due" };
  }

  // Get user's primary email account for sending
  const user = await prisma.user.findUnique({
    where: { id: job.userId },
    include: { emailAccounts: { take: 1 } },
  });

  if (!user?.emailAccounts?.[0]) {
    return { success: false, message: "No email account configured for sending" };
  }

  const emailAccount = user.emailAccounts[0];
  let sentCount = 0;
  const errors: string[] = [];

  for (const reminder of reminders) {
    try {
      const daysUntil = Math.ceil(
        (reminder.nextDue.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
      );

      // Only send if within notification window
      if (daysUntil > reminder.notifyDaysBefore) continue;

      const subject = `Reminder: ${reminder.title} due in ${daysUntil} day(s)`;
      const body = `
Hello,

This is a reminder that "${reminder.title}" is due on ${reminder.nextDue.toLocaleDateString()}.

${reminder.description ? `Details: ${reminder.description}` : ""}
${reminder.amount ? `Amount: ${reminder.currency} ${reminder.amount}` : ""}

Group: ${reminder.group.name}

--
Taskcron Reminder System
      `.trim();

      // Send email based on provider
      switch (emailAccount.provider) {
        case "gmail":
          if (emailAccount.accessToken) {
            await sendViaGmail(emailAccount.accessToken, {
              to: user.email,
              subject,
              body,
            });
          }
          break;
        case "outlook":
          if (emailAccount.accessToken) {
            await sendViaOutlook(emailAccount.accessToken, {
              to: user.email,
              subject,
              body,
            });
          }
          break;
        case "yahoo":
          if (emailAccount.imapPassword) {
            await sendViaYahoo(emailAccount.email, decrypt(emailAccount.imapPassword), {
              to: user.email,
              subject,
              body,
            });
          }
          break;
      }

      // Update reminder
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: { lastNotified: new Date() },
      });

      // If the reminder is due today, update nextDue
      if (daysUntil <= 0) {
        const nextDue = calculateNextDue(
          reminder.frequency,
          reminder.dayOfMonth,
          reminder.dayOfWeek,
          reminder.monthOfYear,
          new Date()
        );
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { nextDue },
        });
      }

      sentCount++;
    } catch (error) {
      errors.push(
        `Failed to send reminder "${reminder.title}": ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }

  return {
    success: errors.length === 0,
    message:
      errors.length === 0
        ? `Sent ${sentCount} reminder(s)`
        : `Sent ${sentCount}, failed ${errors.length}`,
    details: { sentCount, errors },
  };
}

/**
 * Execute a single job by ID (for manual trigger)
 */
export async function executeJobById(
  jobId: string,
  userId: string
): Promise<JobExecutionResult> {
  const job = await prisma.scheduledJob.findFirst({
    where: { id: jobId, userId },
    include: { sourceAccount: true },
  });

  if (!job) {
    return { success: false, message: "Job not found" };
  }

  try {
    const result = await executeJob(job);

    // Log result
    await prisma.jobLog.create({
      data: {
        jobId: job.id,
        status: result.success ? "success" : "failed",
        message: result.message,
        details: result.details ? JSON.stringify(result.details) : null,
      },
    });

    // Update last run
    await prisma.scheduledJob.update({
      where: { id: job.id },
      data: {
        lastRun: new Date(),
        lastStatus: result.success ? "success" : "failed",
        lastError: result.success ? null : result.message,
      },
    });

    return result;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    await prisma.jobLog.create({
      data: {
        jobId: job.id,
        status: "failed",
        message: errorMessage,
      },
    });

    return { success: false, message: errorMessage };
  }
}
