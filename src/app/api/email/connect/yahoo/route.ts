import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { z } from "zod";
import { encrypt } from "@/lib/encryption";
import { ImapFlow } from "imapflow";

const yahooSchema = z.object({
  email: z.string().email(),
  appPassword: z.string().min(16, "App password is required"),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { email, appPassword } = yahooSchema.parse(body);

    // Test IMAP connection
    const client = new ImapFlow({
      host: "imap.mail.yahoo.com",
      port: 993,
      secure: true,
      auth: {
        user: email,
        pass: appPassword,
      },
      logger: false,
    });

    try {
      await client.connect();
      await client.logout();
    } catch (imapError) {
      console.error("Yahoo IMAP connection error:", imapError);
      return NextResponse.json(
        { error: "Failed to connect. Please check your email and app password." },
        { status: 400 }
      );
    }

    // Encrypt and save
    const { prisma } = await import("@/lib/prisma");
    const encryptedPassword = encrypt(appPassword);

    await prisma.emailAccount.upsert({
      where: {
        userId_email: {
          userId: session.user.id,
          email: email,
        },
      },
      update: {
        imapPassword: encryptedPassword,
      },
      create: {
        userId: session.user.id,
        provider: "yahoo",
        email: email,
        imapPassword: encryptedPassword,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error("Yahoo connection error:", error);
    return NextResponse.json(
      { error: "Failed to connect email account" },
      { status: 500 }
    );
  }
}
