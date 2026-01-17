/**
 * Generate a cron expression from schedule settings
 */
export function generateCronExpression(
  frequency: string,
  timeOfDay: string,
  dayOfMonth?: number | null,
  dayOfWeek?: number | null
): string {
  const [hours, minutes] = timeOfDay.split(":").map(Number);

  switch (frequency) {
    case "daily":
      // Every day at specified time
      return `${minutes} ${hours} * * *`;

    case "weekly":
      // Every week on specified day at specified time
      const day = dayOfWeek ?? 1; // Default to Monday
      return `${minutes} ${hours} * * ${day}`;

    case "monthly":
      // Every month on specified day at specified time
      const date = dayOfMonth ?? 1;
      return `${minutes} ${hours} ${date} * *`;

    default:
      // Default to daily
      return `${minutes} ${hours} * * *`;
  }
}

/**
 * Calculate next run time based on cron expression
 */
export function calculateNextRun(
  frequency: string,
  timeOfDay: string,
  dayOfMonth?: number | null,
  dayOfWeek?: number | null,
  fromDate: Date = new Date()
): Date {
  const [hours, minutes] = timeOfDay.split(":").map(Number);
  const next = new Date(fromDate);
  next.setHours(hours, minutes, 0, 0);

  // If time has passed today, start from tomorrow
  if (next <= fromDate) {
    next.setDate(next.getDate() + 1);
  }

  switch (frequency) {
    case "daily":
      // Already set to next occurrence
      return next;

    case "weekly":
      const targetDay = dayOfWeek ?? 1;
      const currentDay = next.getDay();
      let daysUntil = targetDay - currentDay;
      if (daysUntil < 0) daysUntil += 7;
      if (daysUntil === 0 && next <= fromDate) daysUntil = 7;
      next.setDate(next.getDate() + daysUntil);
      return next;

    case "monthly":
      const targetDate = dayOfMonth ?? 1;
      // Set to target day of current month
      next.setDate(targetDate);
      // If already passed, move to next month
      if (next <= fromDate) {
        next.setMonth(next.getMonth() + 1);
        next.setDate(targetDate);
      }
      return next;

    default:
      return next;
  }
}

/**
 * Parse filter JSON from database
 */
export function parseSourceFilter(filterJson: string | null): {
  from?: string;
  subject?: string;
} {
  if (!filterJson) return {};

  try {
    return JSON.parse(filterJson);
  } catch {
    return {};
  }
}
