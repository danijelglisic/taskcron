import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const accounts = await prisma.emailAccount.findMany({
      where: { userId: session.user.id },
      select: {
        id: true,
        provider: true,
        email: true,
        tokenExpiry: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Add status based on token expiry
    const accountsWithStatus = accounts.map((account) => ({
      ...account,
      status:
        account.provider === "yahoo"
          ? "connected"
          : account.tokenExpiry && new Date(account.tokenExpiry) > new Date()
          ? "connected"
          : "expired",
    }));

    return NextResponse.json(accountsWithStatus);
  } catch (error) {
    console.error("Error fetching email accounts:", error);
    return NextResponse.json(
      { error: "Failed to fetch email accounts" },
      { status: 500 }
    );
  }
}
