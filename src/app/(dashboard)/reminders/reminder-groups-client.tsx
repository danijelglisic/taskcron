"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

interface Reminder {
  id: string;
  title: string;
  description: string | null;
  amount: number | null;
  currency: string | null;
  frequency: string;
  nextDue: Date;
  dayOfMonth: number | null;
  dayOfWeek: number | null;
  notifyDaysBefore: number;
}

interface ReminderGroup {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  reminders: Reminder[];
  _count: { reminders: number };
}

interface Props {
  initialGroups: ReminderGroup[];
}

const COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
  "#EC4899", "#06B6D4", "#84CC16",
];

const ICONS = ["🏠", "💼", "🚗", "💰", "🏦", "📝", "🎓", "❤️"];

export function ReminderGroupsClient({ initialGroups }: Props) {
  const router = useRouter();
  const [groups, setGroups] = useState(initialGroups);
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  const [isReminderDialogOpen, setIsReminderDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<ReminderGroup | null>(null);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  // Group form state
  const [groupName, setGroupName] = useState("");
  const [groupColor, setGroupColor] = useState(COLORS[0]);
  const [groupIcon, setGroupIcon] = useState(ICONS[0]);

  // Reminder form state
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDescription, setReminderDescription] = useState("");
  const [reminderAmount, setReminderAmount] = useState("");
  const [reminderCurrency, setReminderCurrency] = useState("EUR");
  const [reminderFrequency, setReminderFrequency] = useState("monthly");
  const [reminderDayOfMonth, setReminderDayOfMonth] = useState("1");
  const [reminderDayOfWeek, setReminderDayOfWeek] = useState("1");
  const [reminderNotifyDays, setReminderNotifyDays] = useState("3");

  const resetGroupForm = () => {
    setGroupName("");
    setGroupColor(COLORS[0]);
    setGroupIcon(ICONS[0]);
  };

  const resetReminderForm = () => {
    setReminderTitle("");
    setReminderDescription("");
    setReminderAmount("");
    setReminderCurrency("EUR");
    setReminderFrequency("monthly");
    setReminderDayOfMonth("1");
    setReminderDayOfWeek("1");
    setReminderNotifyDays("3");
    setEditingReminder(null);
  };

  const handleCreateGroup = async () => {
    try {
      const res = await fetch("/api/reminder-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName,
          color: groupColor,
          icon: groupIcon,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }

      toast.success("Group created successfully");
      setIsGroupDialogOpen(false);
      resetGroupForm();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create group");
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    if (!confirm("Are you sure you want to delete this group and all its reminders?")) {
      return;
    }

    try {
      const res = await fetch(`/api/reminder-groups/${groupId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete group");

      setGroups(groups.filter((g) => g.id !== groupId));
      toast.success("Group deleted successfully");
    } catch {
      toast.error("Failed to delete group");
    }
  };

  const handleCreateReminder = async () => {
    if (!selectedGroup) return;

    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: selectedGroup.id,
          title: reminderTitle,
          description: reminderDescription || undefined,
          amount: reminderAmount ? parseFloat(reminderAmount) : undefined,
          currency: reminderCurrency,
          frequency: reminderFrequency,
          dayOfMonth: reminderFrequency === "monthly" || reminderFrequency === "yearly"
            ? parseInt(reminderDayOfMonth)
            : undefined,
          dayOfWeek: reminderFrequency === "weekly" ? parseInt(reminderDayOfWeek) : undefined,
          notifyDaysBefore: parseInt(reminderNotifyDays),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }

      toast.success("Reminder created successfully");
      setIsReminderDialogOpen(false);
      resetReminderForm();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create reminder");
    }
  };

  const handleDeleteReminder = async (reminderId: string) => {
    if (!confirm("Are you sure you want to delete this reminder?")) {
      return;
    }

    try {
      const res = await fetch(`/api/reminders/${reminderId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete reminder");

      toast.success("Reminder deleted successfully");
      router.refresh();
    } catch {
      toast.error("Failed to delete reminder");
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Group Button */}
      <Dialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen}>
        <DialogTrigger asChild>
          <Button onClick={resetGroupForm}>+ New Group</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Reminder Group</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g., Home, Work"
              />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    className={`w-8 h-8 rounded-full border-2 ${
                      groupColor === color ? "border-black dark:border-white" : "border-transparent"
                    }`}
                    style={{ backgroundColor: color }}
                    onClick={() => setGroupColor(color)}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex gap-2 flex-wrap">
                {ICONS.map((icon) => (
                  <button
                    key={icon}
                    className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center ${
                      groupIcon === icon
                        ? "bg-gray-200 dark:bg-gray-700"
                        : "hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                    onClick={() => setGroupIcon(icon)}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={handleCreateGroup} className="w-full">
              Create Group
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Groups Grid */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No reminder groups yet. Create one to get started!
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-xl"
                      style={{ backgroundColor: group.color + "20" }}
                    >
                      {group.icon || "📁"}
                    </div>
                    <div>
                      <CardTitle>{group.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {group._count.reminders} reminder(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedGroup(group);
                        resetReminderForm();
                        setIsReminderDialogOpen(true);
                      }}
                    >
                      + Add
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteGroup(group.id)}
                    >
                      🗑️
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {group.reminders.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No reminders in this group</p>
                ) : (
                  <div className="space-y-2">
                    {group.reminders.map((reminder) => {
                      const daysUntil = Math.ceil(
                        (new Date(reminder.nextDue).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
                      );
                      return (
                        <div
                          key={reminder.id}
                          className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                        >
                          <div>
                            <p className="font-medium">{reminder.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {reminder.frequency} •{" "}
                              {reminder.amount
                                ? `${reminder.currency} ${reminder.amount}`
                                : "No amount"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={daysUntil <= 3 ? "destructive" : "secondary"}
                            >
                              {daysUntil <= 0
                                ? "Due"
                                : daysUntil === 1
                                ? "Tomorrow"
                                : `${daysUntil}d`}
                            </Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteReminder(reminder.id)}
                            >
                              🗑️
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Reminder Dialog */}
      <Dialog open={isReminderDialogOpen} onOpenChange={setIsReminderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Add Reminder to {selectedGroup?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={reminderTitle}
                onChange={(e) => setReminderTitle(e.target.value)}
                placeholder="e.g., Rent, Insurance"
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Input
                value={reminderDescription}
                onChange={(e) => setReminderDescription(e.target.value)}
                placeholder="Additional notes"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount (optional)</Label>
                <Input
                  type="number"
                  value={reminderAmount}
                  onChange={(e) => setReminderAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={reminderCurrency} onValueChange={setReminderCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                    <SelectItem value="HRK">HRK</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={reminderFrequency} onValueChange={setReminderFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(reminderFrequency === "monthly" || reminderFrequency === "yearly") && (
              <div className="space-y-2">
                <Label>Day of Month</Label>
                <Select value={reminderDayOfMonth} onValueChange={setReminderDayOfMonth}>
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
            {reminderFrequency === "weekly" && (
              <div className="space-y-2">
                <Label>Day of Week</Label>
                <Select value={reminderDayOfWeek} onValueChange={setReminderDayOfWeek}>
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
              <Label>Notify Days Before</Label>
              <Select value={reminderNotifyDays} onValueChange={setReminderNotifyDays}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Same day</SelectItem>
                  <SelectItem value="1">1 day before</SelectItem>
                  <SelectItem value="3">3 days before</SelectItem>
                  <SelectItem value="7">1 week before</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleCreateReminder} className="w-full">
              Create Reminder
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
