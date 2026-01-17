"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JobLog {
  id: string;
  status: string;
  message: string | null;
  executedAt: Date;
}

interface EmailAccount {
  id: string;
  email: string;
  provider: string;
}

interface ScheduledJob {
  id: string;
  name: string;
  enabled: boolean;
  jobType: string;
  sourceAccountId: string | null;
  sourceAccount: EmailAccount | null;
  sourceFilter: string | null;
  destinationEmail: string | null;
  frequency: string;
  dayOfMonth: number | null;
  dayOfWeek: number | null;
  timeOfDay: string;
  nextRun: Date;
  lastRun: Date | null;
  lastStatus: string | null;
  jobLogs: JobLog[];
}

interface Props {
  initialJobs: ScheduledJob[];
  emailAccounts: EmailAccount[];
}

export function ScheduledJobsClient({ initialJobs, emailAccounts }: Props) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initialJobs);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState<string | null>(null);

  // Form state
  const [jobName, setJobName] = useState("");
  const [jobType, setJobType] = useState("forward_email");
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [destinationEmail, setDestinationEmail] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [dayOfMonth, setDayOfMonth] = useState("1");
  const [dayOfWeek, setDayOfWeek] = useState("1");
  const [timeOfDay, setTimeOfDay] = useState("09:00");

  const resetForm = () => {
    setJobName("");
    setJobType("forward_email");
    setSourceAccountId("");
    setFilterFrom("");
    setFilterSubject("");
    setDestinationEmail("");
    setFrequency("daily");
    setDayOfMonth("1");
    setDayOfWeek("1");
    setTimeOfDay("09:00");
  };

  const handleCreateJob = async () => {
    // Validation
    if (!jobName.trim()) {
      toast.error("Job name is required");
      return;
    }

    if (jobType === "forward_email") {
      if (!sourceAccountId) {
        toast.error("Please select a source email account");
        return;
      }
      if (!destinationEmail) {
        toast.error("Please enter a destination email");
        return;
      }
    }

    try {
      const sourceFilter: { from?: string; subject?: string } = {};
      if (filterFrom) sourceFilter.from = filterFrom;
      if (filterSubject) sourceFilter.subject = filterSubject;

      const res = await fetch("/api/scheduled-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: jobName,
          jobType,
          sourceAccountId: sourceAccountId || undefined,
          sourceFilter: Object.keys(sourceFilter).length > 0 ? sourceFilter : undefined,
          destinationEmail: destinationEmail || undefined,
          frequency,
          dayOfMonth: frequency === "monthly" ? parseInt(dayOfMonth) : undefined,
          dayOfWeek: frequency === "weekly" ? parseInt(dayOfWeek) : undefined,
          timeOfDay,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }

      toast.success("Job created successfully");
      setIsDialogOpen(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create job");
    }
  };

  const handleEditJob = (job: ScheduledJob) => {
    setEditingJobId(job.id);
    setJobName(job.name);
    setJobType(job.jobType);
    setSourceAccountId(job.sourceAccountId || "");
    
    // Parse source filter
    if (job.sourceFilter) {
      try {
        const filter = JSON.parse(job.sourceFilter);
        setFilterFrom(filter.from || "");
        setFilterSubject(filter.subject || "");
      } catch {
        setFilterFrom("");
        setFilterSubject("");
      }
    } else {
      setFilterFrom("");
      setFilterSubject("");
    }
    
    setDestinationEmail(job.destinationEmail || "");
    setFrequency(job.frequency);
    setDayOfMonth(job.dayOfMonth?.toString() || "1");
    setDayOfWeek(job.dayOfWeek?.toString() || "1");
    setTimeOfDay(job.timeOfDay);
    setIsEditDialogOpen(true);
  };

  const handleUpdateJob = async () => {
    if (!editingJobId) return;

    // Validation
    if (!jobName.trim()) {
      toast.error("Job name is required");
      return;
    }

    if (jobType === "forward_email") {
      if (!sourceAccountId) {
        toast.error("Please select a source email account");
        return;
      }
      if (!destinationEmail) {
        toast.error("Please enter a destination email");
        return;
      }
    }

    try {
      const sourceFilter: { from?: string; subject?: string } = {};
      if (filterFrom) sourceFilter.from = filterFrom;
      if (filterSubject) sourceFilter.subject = filterSubject;

      const res = await fetch(`/api/scheduled-jobs/${editingJobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: jobName,
          jobType,
          sourceAccountId: sourceAccountId || undefined,
          sourceFilter: Object.keys(sourceFilter).length > 0 ? sourceFilter : undefined,
          destinationEmail: destinationEmail || undefined,
          frequency,
          dayOfMonth: frequency === "monthly" ? parseInt(dayOfMonth) : undefined,
          dayOfWeek: frequency === "weekly" ? parseInt(dayOfWeek) : undefined,
          timeOfDay,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }

      toast.success("Job updated successfully");
      setIsEditDialogOpen(false);
      setEditingJobId(null);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update job");
    }
  };

  const handleToggleJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/scheduled-jobs/${jobId}/toggle`, {
        method: "POST",
      });

      if (!res.ok) throw new Error("Failed to toggle job");

      const data = await res.json();
      setJobs(
        jobs.map((job) =>
          job.id === jobId ? { ...job, enabled: data.enabled } : job
        )
      );
      toast.success(data.enabled ? "Job enabled" : "Job disabled");
    } catch {
      toast.error("Failed to toggle job");
    }
  };

  const handleRunJob = async (jobId: string) => {
    setIsRunning(jobId);
    try {
      const res = await fetch(`/api/scheduled-jobs/${jobId}/run-now`, {
        method: "POST",
      });

      const data = await res.json();

      if (data.success) {
        toast.success(data.message || "Job executed successfully");
      } else {
        toast.error(data.message || "Job execution failed");
      }
      router.refresh();
    } catch {
      toast.error("Failed to run job");
    } finally {
      setIsRunning(null);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    if (!confirm("Are you sure you want to delete this job?")) return;

    try {
      const res = await fetch(`/api/scheduled-jobs/${jobId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete job");

      setJobs(jobs.filter((job) => job.id !== jobId));
      toast.success("Job deleted successfully");
    } catch {
      toast.error("Failed to delete job");
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Job Button */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button onClick={resetForm}>+ New Job</Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Scheduled Job</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label>Job Name</Label>
              <Input
                value={jobName}
                onChange={(e) => setJobName(e.target.value)}
                placeholder="e.g., Forward bank statements"
              />
            </div>

            <div className="space-y-2">
              <Label>Job Type</Label>
              <Select value={jobType} onValueChange={setJobType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="forward_email">Forward Emails</SelectItem>
                  <SelectItem value="send_reminder">Send Reminders</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {jobType === "forward_email" && (
              <>
                <div className="space-y-2">
                  <Label>Source Email Account</Label>
                  <Select value={sourceAccountId} onValueChange={setSourceAccountId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account" />
                    </SelectTrigger>
                    <SelectContent>
                      {emailAccounts.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.email} ({account.provider})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Filter: From (optional)</Label>
                  <Input
                    value={filterFrom}
                    onChange={(e) => setFilterFrom(e.target.value)}
                    placeholder="e.g., bank@example.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Filter: Subject Contains (optional)</Label>
                  <Input
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    placeholder="e.g., statement"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Destination Email</Label>
                  <Input
                    type="email"
                    value={destinationEmail}
                    onChange={(e) => setDestinationEmail(e.target.value)}
                    placeholder="forward@example.com"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {frequency === "monthly" && (
              <div className="space-y-2">
                <Label>Day of Month</Label>
                <Select value={dayOfMonth} onValueChange={setDayOfMonth}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <SelectItem key={day} value={day.toString()}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {frequency === "weekly" && (
              <div className="space-y-2">
                <Label>Day of Week</Label>
                <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Sunday</SelectItem>
                    <SelectItem value="1">Monday</SelectItem>
                    <SelectItem value="2">Tuesday</SelectItem>
                    <SelectItem value="3">Wednesday</SelectItem>
                    <SelectItem value="4">Thursday</SelectItem>
                    <SelectItem value="5">Friday</SelectItem>
                    <SelectItem value="6">Saturday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Time of Day</Label>
              <Input
                type="time"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value)}
              />
            </div>

            <Button onClick={handleCreateJob} className="w-full">
              Create Job
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Job Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Scheduled Job</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label>Job Name</Label>
              <Input
                value={jobName}
                onChange={(e) => setJobName(e.target.value)}
                placeholder="e.g., Forward bank statements"
              />
            </div>

            <div className="space-y-2">
              <Label>Job Type</Label>
              <Select value={jobType} onValueChange={setJobType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="forward_email">Forward Emails</SelectItem>
                  <SelectItem value="send_reminder">Send Reminders</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {jobType === "forward_email" && (
              <>
                <div className="space-y-2">
                  <Label>Source Email Account</Label>
                  <Select value={sourceAccountId} onValueChange={setSourceAccountId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account" />
                    </SelectTrigger>
                    <SelectContent>
                      {emailAccounts.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.email} ({account.provider})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Filter: From (optional)</Label>
                  <Input
                    value={filterFrom}
                    onChange={(e) => setFilterFrom(e.target.value)}
                    placeholder="e.g., bank@example.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Filter: Subject Contains (optional)</Label>
                  <Input
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    placeholder="e.g., statement"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Destination Email</Label>
                  <Input
                    type="email"
                    value={destinationEmail}
                    onChange={(e) => setDestinationEmail(e.target.value)}
                    placeholder="forward@example.com"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {frequency === "monthly" && (
              <div className="space-y-2">
                <Label>Day of Month</Label>
                <Select value={dayOfMonth} onValueChange={setDayOfMonth}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <SelectItem key={day} value={day.toString()}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {frequency === "weekly" && (
              <div className="space-y-2">
                <Label>Day of Week</Label>
                <Select value={dayOfWeek} onValueChange={setDayOfWeek}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Sunday</SelectItem>
                    <SelectItem value="1">Monday</SelectItem>
                    <SelectItem value="2">Tuesday</SelectItem>
                    <SelectItem value="3">Wednesday</SelectItem>
                    <SelectItem value="4">Thursday</SelectItem>
                    <SelectItem value="5">Friday</SelectItem>
                    <SelectItem value="6">Saturday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Time of Day</Label>
              <Input
                type="time"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value)}
              />
            </div>

            <Button onClick={handleUpdateJob} className="w-full">
              Update Job
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Jobs List */}
      {jobs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No scheduled jobs yet. Create one to automate your email tasks!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <Card key={job.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Switch
                      checked={job.enabled}
                      onCheckedChange={() => handleToggleJob(job.id)}
                    />
                    <div>
                      <CardTitle className="text-lg">{job.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {job.jobType === "forward_email" ? "📧 Forward Emails" : "🔔 Send Reminders"}{" "}
                        • {job.frequency} at {job.timeOfDay}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        job.lastStatus === "success"
                          ? "default"
                          : job.lastStatus === "failed"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {job.lastStatus || "Never run"}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isRunning === job.id}
                      onClick={() => handleRunJob(job.id)}
                    >
                      {isRunning === job.id ? "Running..." : "▶️ Run Now"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditJob(job)}
                    >
                      ✏️ Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteJob(job.id)}
                    >
                      🗑️
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="text-sm">
                    <p className="text-muted-foreground">Next Run</p>
                    <p>{new Date(job.nextRun).toLocaleString()}</p>
                  </div>
                  <div className="text-sm">
                    <p className="text-muted-foreground">Last Run</p>
                    <p>
                      {job.lastRun
                        ? new Date(job.lastRun).toLocaleString()
                        : "Never"}
                    </p>
                  </div>
                  {job.sourceAccount && (
                    <div className="text-sm">
                      <p className="text-muted-foreground">Source</p>
                      <p>{job.sourceAccount.email}</p>
                    </div>
                  )}
                  {job.destinationEmail && (
                    <div className="text-sm">
                      <p className="text-muted-foreground">Destination</p>
                      <p>{job.destinationEmail}</p>
                    </div>
                  )}
                </div>

                {job.jobLogs.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-sm font-medium mb-2">Recent Logs</p>
                    <div className="space-y-1">
                      {job.jobLogs.slice(0, 3).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between text-sm py-1"
                        >
                          <span className="text-muted-foreground">
                            {new Date(log.executedAt).toLocaleString()}
                          </span>
                          <span
                            className={
                              log.status === "success"
                                ? "text-green-600"
                                : "text-red-600"
                            }
                          >
                            {log.message || log.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
