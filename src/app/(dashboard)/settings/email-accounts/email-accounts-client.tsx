"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { useEffect } from "react";

interface EmailAccount {
  id: string;
  email: string;
  provider: string;
  tokenExpiry: Date | null;
  createdAt: Date;
}

interface Props {
  initialAccounts: EmailAccount[];
}

export function EmailAccountsClient({ initialAccounts }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState(initialAccounts);
  const [isYahooDialogOpen, setIsYahooDialogOpen] = useState(false);
  const [yahooEmail, setYahooEmail] = useState("");
  const [yahooPassword, setYahooPassword] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);

  // Handle OAuth callbacks
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");

    if (success) {
      toast.success(
        success === "gmail_connected"
          ? "Gmail connected successfully"
          : success === "outlook_connected"
          ? "Outlook connected successfully"
          : "Account connected successfully"
      );
      router.replace("/settings/email-accounts");
      router.refresh();
    }

    if (error) {
      toast.error(
        error === "oauth_failed"
          ? "OAuth authorization failed"
          : error === "connection_failed"
          ? "Failed to connect email account"
          : "An error occurred"
      );
      router.replace("/settings/email-accounts");
    }
  }, [searchParams, router]);

  const handleConnectGoogle = () => {
    window.location.href = "/api/email/connect/google";
  };

  const handleConnectMicrosoft = () => {
    window.location.href = "/api/email/connect/microsoft";
  };

  const handleConnectYahoo = async () => {
    setIsConnecting(true);
    try {
      const res = await fetch("/api/email/connect/yahoo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: yahooEmail,
          appPassword: yahooPassword,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error);
      }

      toast.success("Yahoo account connected successfully");
      setIsYahooDialogOpen(false);
      setYahooEmail("");
      setYahooPassword("");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to connect Yahoo account"
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this email account?")) {
      return;
    }

    try {
      const res = await fetch(`/api/email-accounts/${accountId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to disconnect account");

      setAccounts(accounts.filter((a) => a.id !== accountId));
      toast.success("Account disconnected successfully");
    } catch {
      toast.error("Failed to disconnect account");
    }
  };

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "gmail":
        return "📧";
      case "outlook":
        return "📬";
      case "yahoo":
        return "📮";
      default:
        return "✉️";
    }
  };

  const getAccountStatus = (account: EmailAccount) => {
    if (account.provider === "yahoo") return "connected";
    if (!account.tokenExpiry) return "unknown";
    return new Date(account.tokenExpiry) > new Date() ? "connected" : "expired";
  };

  return (
    <div className="space-y-6">
      {/* Connect Buttons */}
      <Card>
        <CardHeader>
          <CardTitle>Connect Email Account</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button
              variant="outline"
              onClick={handleConnectGoogle}
              className="flex items-center gap-2"
            >
              <span>📧</span> Connect Gmail
            </Button>

            <Button
              variant="outline"
              onClick={handleConnectMicrosoft}
              className="flex items-center gap-2"
            >
              <span>📬</span> Connect Outlook
            </Button>

            <Dialog open={isYahooDialogOpen} onOpenChange={setIsYahooDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2">
                  <span>📮</span> Connect Yahoo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Connect Yahoo Account</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <p className="text-sm text-muted-foreground">
                    Yahoo requires an App Password for third-party access. You can
                    generate one in your Yahoo Account Settings under Security.
                  </p>
                  <div className="space-y-2">
                    <Label>Yahoo Email</Label>
                    <Input
                      type="email"
                      value={yahooEmail}
                      onChange={(e) => setYahooEmail(e.target.value)}
                      placeholder="your@yahoo.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>App Password</Label>
                    <Input
                      type="password"
                      value={yahooPassword}
                      onChange={(e) => setYahooPassword(e.target.value)}
                      placeholder="Your Yahoo app password"
                    />
                  </div>
                  <Button
                    onClick={handleConnectYahoo}
                    className="w-full"
                    disabled={isConnecting}
                  >
                    {isConnecting ? "Connecting..." : "Connect"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>

      {/* Connected Accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Connected Accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No email accounts connected yet.
            </p>
          ) : (
            <div className="space-y-3">
              {accounts.map((account) => {
                const status = getAccountStatus(account);
                return (
                  <div
                    key={account.id}
                    className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg"
                  >
                    <div className="flex items-center gap-4">
                      <span className="text-2xl">
                        {getProviderIcon(account.provider)}
                      </span>
                      <div>
                        <p className="font-medium">{account.email}</p>
                        <p className="text-sm text-muted-foreground capitalize">
                          {account.provider} • Connected{" "}
                          {new Date(account.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge
                        variant={status === "connected" ? "default" : "destructive"}
                      >
                        {status === "connected" ? "Connected" : "Token Expired"}
                      </Badge>
                      {status === "expired" && account.provider !== "yahoo" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            account.provider === "gmail"
                              ? handleConnectGoogle()
                              : handleConnectMicrosoft()
                          }
                        >
                          Reconnect
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDisconnect(account.id)}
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

      {/* Help Section */}
      <Card>
        <CardHeader>
          <CardTitle>Setup Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="font-medium">Gmail</h4>
            <p className="text-muted-foreground">
              Click &quot;Connect Gmail&quot; and authorize access through Google. Make sure
              you have enabled Gmail API in your Google Cloud Console.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Outlook</h4>
            <p className="text-muted-foreground">
              Click &quot;Connect Outlook&quot; and sign in with your Microsoft account.
              Requires Azure AD app registration.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Yahoo</h4>
            <p className="text-muted-foreground">
              Generate an App Password in Yahoo Account Settings → Security →
              Generate app password. Use this password instead of your regular
              password.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
