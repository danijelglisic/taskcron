/**
 * Calculate the next due date based on frequency settings
 */
export function calculateNextDue(
  frequency: string,
  dayOfMonth?: number | null,
  dayOfWeek?: number | null,
  monthOfYear?: number | null,
  fromDate: Date = new Date()
): Date {
  const now = new Date(fromDate);
  now.setHours(9, 0, 0, 0); // Default to 9 AM

  switch (frequency) {
    case "daily":
      now.setDate(now.getDate() + 1);
      return now;

    case "weekly":
      const targetDay = dayOfWeek ?? 1; // Default to Monday
      const currentDay = now.getDay();
      const daysUntil = (targetDay - currentDay + 7) % 7 || 7;
      now.setDate(now.getDate() + daysUntil);
      return now;

    case "monthly":
      const targetDate = dayOfMonth ?? 1;
      now.setMonth(now.getMonth() + 1);
      now.setDate(Math.min(targetDate, getDaysInMonth(now)));
      return now;

    case "yearly":
      const targetMonth = (monthOfYear ?? 1) - 1; // Convert to 0-indexed
      const targetDayOfMonth = dayOfMonth ?? 1;
      now.setFullYear(now.getFullYear() + 1);
      now.setMonth(targetMonth);
      now.setDate(Math.min(targetDayOfMonth, getDaysInMonth(now)));
      return now;

    default:
      // For custom, just add a month by default
      now.setMonth(now.getMonth() + 1);
      return now;
  }
}

/**
 * Get number of days in a month
 */
function getDaysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

/**
 * Calculate initial next due date for a new reminder
 */
export function calculateInitialNextDue(
  frequency: string,
  dayOfMonth?: number | null,
  dayOfWeek?: number | null,
  monthOfYear?: number | null
): Date {
  const now = new Date();
  now.setHours(9, 0, 0, 0);

  switch (frequency) {
    case "daily":
      // Tomorrow
      now.setDate(now.getDate() + 1);
      return now;

    case "weekly":
      const targetDay = dayOfWeek ?? 1;
      const currentDay = now.getDay();
      let daysUntil = targetDay - currentDay;
      if (daysUntil <= 0) daysUntil += 7;
      now.setDate(now.getDate() + daysUntil);
      return now;

    case "monthly":
      const targetDate = dayOfMonth ?? 1;
      const currentDate = now.getDate();
      if (targetDate > currentDate) {
        // This month
        now.setDate(Math.min(targetDate, getDaysInMonth(now)));
      } else {
        // Next month
        now.setMonth(now.getMonth() + 1);
        now.setDate(Math.min(targetDate, getDaysInMonth(now)));
      }
      return now;

    case "yearly":
      const targetMonth = (monthOfYear ?? 1) - 1;
      const targetDayForYear = dayOfMonth ?? 1;
      const currentMonth = now.getMonth();

      if (targetMonth > currentMonth ||
          (targetMonth === currentMonth && targetDayForYear > now.getDate())) {
        // This year
        now.setMonth(targetMonth);
        now.setDate(Math.min(targetDayForYear, getDaysInMonth(now)));
      } else {
        // Next year
        now.setFullYear(now.getFullYear() + 1);
        now.setMonth(targetMonth);
        now.setDate(Math.min(targetDayForYear, getDaysInMonth(now)));
      }
      return now;

    default:
      // Default to one month from now
      now.setMonth(now.getMonth() + 1);
      return now;
  }
}
