import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EmailAccountsClient } from "./email-accounts-client";

async function getEmailAccounts(userId: string) {
  return prisma.emailAccount.findMany({
    where: { userId },
    select: {
      id: true,
      email: true,
      provider: true,
      tokenExpiry: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export default async function EmailAccountsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const accounts = await getEmailAccounts(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Email Accounts</h1>
        <p className="text-muted-foreground">
          Connect your email accounts for forwarding and notifications
        </p>
      </div>

      <EmailAccountsClient initialAccounts={accounts} />
    </div>
  );
}
