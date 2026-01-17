"use client";

import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Reminder {
  id: string;
  title: string;
  nextDue: Date;
  group: { name: string; color: string };
}

interface Job {
  id: string;
  name: string;
  nextRun: Date;
  frequency: string;
}

interface Props {
  reminders: Reminder[];
  jobs: Job[];
}

export function CalendarClient({ reminders, jobs }: Props) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

  // Get events for selected date
  const getEventsForDate = (date: Date | undefined) => {
    if (!date) return { reminders: [], jobs: [] };

    const dateStr = date.toDateString();

    const dateReminders = reminders.filter(
      (r) => new Date(r.nextDue).toDateString() === dateStr
    );

    const dateJobs = jobs.filter(
      (j) => new Date(j.nextRun).toDateString() === dateStr
    );

    return { reminders: dateReminders, jobs: dateJobs };
  };

  // Get all dates with events for highlighting
  const getDatesWithEvents = () => {
    const dates: Date[] = [];

    reminders.forEach((r) => {
      dates.push(new Date(r.nextDue));
    });

    jobs.forEach((j) => {
      dates.push(new Date(j.nextRun));
    });

    return dates;
  };

  const selectedEvents = getEventsForDate(selectedDate);
  const eventDates = getDatesWithEvents();

  // Custom day renderer to highlight dates with events
  const modifiers = {
    hasEvent: eventDates,
  };

  const modifiersStyles = {
    hasEvent: {
      backgroundColor: "rgb(59 130 246 / 0.1)",
      borderRadius: "100%",
    },
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Calendar */}
      <Card>
        <CardHeader>
          <CardTitle>Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={setSelectedDate}
            modifiers={modifiers}
            modifiersStyles={modifiersStyles}
            className="rounded-md border"
          />
        </CardContent>
      </Card>

      {/* Selected Date Events */}
      <Card>
        <CardHeader>
          <CardTitle>
            {selectedDate
              ? selectedDate.toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : "Select a date"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedEvents.reminders.length === 0 &&
          selectedEvents.jobs.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No events scheduled for this date
            </p>
          ) : (
            <div className="space-y-4">
              {/* Reminders */}
              {selectedEvents.reminders.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <span>🔔</span> Reminders
                  </h4>
                  <div className="space-y-2">
                    {selectedEvents.reminders.map((reminder) => (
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
                        <Badge>Due</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Jobs */}
              {selectedEvents.jobs.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <span>⚙️</span> Scheduled Jobs
                  </h4>
                  <div className="space-y-2">
                    {selectedEvents.jobs.map((job) => (
                      <div
                        key={job.id}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                      >
                        <div>
                          <p className="font-medium">{job.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(job.nextRun).toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <Badge variant="secondary">{job.frequency}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upcoming Events List */}
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Upcoming Events (Next 30 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[...reminders, ...jobs]
              .filter((event) => {
                const eventDate = new Date(
                  "nextDue" in event ? event.nextDue : event.nextRun
                );
                const thirtyDaysFromNow = new Date();
                thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
                return eventDate <= thirtyDaysFromNow && eventDate >= new Date();
              })
              .sort((a, b) => {
                const dateA = new Date("nextDue" in a ? a.nextDue : a.nextRun);
                const dateB = new Date("nextDue" in b ? b.nextDue : b.nextRun);
                return dateA.getTime() - dateB.getTime();
              })
              .slice(0, 10)
              .map((event) => {
                const isReminder = "nextDue" in event;
                const eventDate = new Date(
                  isReminder ? event.nextDue : event.nextRun
                );
                const daysUntil = Math.ceil(
                  (eventDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
                );

                return (
                  <div
                    key={event.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">
                        {isReminder ? "🔔" : "⚙️"}
                      </span>
                      <div>
                        <p className="font-medium">
                          {isReminder
                            ? (event as Reminder).title
                            : (event as Job).name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {eventDate.toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                          {!isReminder && (
                            <>
                              {" "}
                              at{" "}
                              {eventDate.toLocaleTimeString("en-US", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={daysUntil <= 1 ? "destructive" : "secondary"}
                    >
                      {daysUntil === 0
                        ? "Today"
                        : daysUntil === 1
                        ? "Tomorrow"
                        : `${daysUntil} days`}
                    </Badge>
                  </div>
                );
              })}

            {reminders.length === 0 && jobs.length === 0 && (
              <p className="text-muted-foreground text-sm text-center py-4">
                No upcoming events
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
