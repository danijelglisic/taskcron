import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const MICROSOFT_AUTH_URL =
  "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const MICROSOFT_TOKEN_URL =
  "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const MICROSOFT_GRAPH_URL = "https://graph.microsoft.com/v1.0/me";

const SCOPES = [
  "openid",
  "email",
  "offline_access",
  "Mail.Read",
  "Mail.Send",
].join(" ");

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  // If no code, redirect to Microsoft OAuth
  if (!code) {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    if (!clientId) {
      return NextResponse.json(
        { error: "Microsoft OAuth not configured" },
        { status: 500 }
      );
    }

    const redirectUri = `${process.env.NEXTAUTH_URL}/api/email/connect/microsoft`;
    const state = session.user.id;

    const authUrl = new URL(MICROSOFT_AUTH_URL);
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", SCOPES);
    authUrl.searchParams.set("state", state);

    return NextResponse.redirect(authUrl.toString());
  }

  // Handle callback with code
  try {
    const { prisma } = await import("@/lib/prisma");

    const redirectUri = `${process.env.NEXTAUTH_URL}/api/email/connect/microsoft`;

    // Exchange code for tokens
    const tokenResponse = await fetch(MICROSOFT_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.MICROSOFT_CLIENT_ID!,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokens = await tokenResponse.json();

    if (tokens.error) {
      console.error("Microsoft token error:", tokens);
      return NextResponse.redirect(
        `${process.env.NEXTAUTH_URL}/settings/email-accounts?error=oauth_failed`
      );
    }

    // Get user email from Microsoft Graph
    const userResponse = await fetch(MICROSOFT_GRAPH_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const userInfo = await userResponse.json();

    const email = userInfo.mail || userInfo.userPrincipalName;

    // Save or update email account
    await prisma.emailAccount.upsert({
      where: {
        userId_email: {
          userId: session.user.id,
          email: email,
        },
      },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || undefined,
        tokenExpiry: tokens.expires_in
          ? new Date(Date.now() + tokens.expires_in * 1000)
          : null,
      },
      create: {
        userId: session.user.id,
        provider: "outlook",
        email: email,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        tokenExpiry: tokens.expires_in
          ? new Date(Date.now() + tokens.expires_in * 1000)
          : null,
      },
    });

    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL}/settings/email-accounts?success=outlook_connected`
    );
  } catch (error) {
    console.error("Microsoft OAuth error:", error);
    return NextResponse.redirect(
      `${process.env.NEXTAUTH_URL}/settings/email-accounts?error=connection_failed`
    );
  }
}
