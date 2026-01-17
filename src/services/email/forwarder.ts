import type { EmailAccount } from "@prisma/client";
import type { EmailFilter, EmailMessage, EmailAttachment } from "./types";
import { GmailReader } from "./gmail-reader";
import { OutlookReader } from "./outlook-reader";
import { createYahooReader } from "./imap-reader";
import { sendViaGmail, sendViaOutlook, sendViaYahoo } from "./sender";
import { decrypt } from "@/lib/encryption";

export interface ForwardResult {
  success: boolean;
  forwardedCount: number;
  errors: string[];
  messages: EmailMessage[];
}

export async function forwardEmails(
  sourceAccount: EmailAccount,
  filter: EmailFilter,
  destinationEmail: string
): Promise<ForwardResult> {
  const result: ForwardResult = {
    success: true,
    forwardedCount: 0,
    errors: [],
    messages: [],
  };

  try {
    // Get reader based on provider
    const reader = await getReader(sourceAccount);
    await reader.connect();

    // Fetch emails matching filter
    const emails = await reader.fetchEmails(filter);
    await reader.disconnect();

    if (emails.length === 0) {
      return result;
    }

    // Forward each email
    for (const email of emails) {
      try {
        const forwardedSubject = `Fwd: ${email.subject}`;
        const forwardedBody = createForwardBody(email);

        await sendEmail(sourceAccount, {
          to: destinationEmail,
          subject: forwardedSubject,
          body: forwardedBody.text,
          bodyHtml: forwardedBody.html,
          attachments: email.attachments,
        });

        result.forwardedCount++;
        result.messages.push(email);
      } catch (error) {
        result.errors.push(
          `Failed to forward email "${email.subject}": ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }

    result.success = result.errors.length === 0;
  } catch (error) {
    result.success = false;
    result.errors.push(
      `Failed to process emails: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }

  return result;
}

async function getReader(account: EmailAccount) {
  switch (account.provider) {
    case "gmail":
      if (!account.accessToken) throw new Error("Gmail access token missing");
      return new GmailReader(account.accessToken);

    case "outlook":
      if (!account.accessToken) throw new Error("Outlook access token missing");
      return new OutlookReader(account.accessToken);

    case "yahoo":
      if (!account.imapPassword) throw new Error("Yahoo app password missing");
      const password = decrypt(account.imapPassword);
      return createYahooReader(account.email, password);

    default:
      throw new Error(`Unsupported email provider: ${account.provider}`);
  }
}

async function sendEmail(
  account: EmailAccount,
  options: { to: string; subject: string; body: string; bodyHtml?: string; attachments?: EmailAttachment[] }
) {
  switch (account.provider) {
    case "gmail":
      if (!account.accessToken) throw new Error("Gmail access token missing");
      await sendViaGmail(account.accessToken, options);
      break;

    case "outlook":
      if (!account.accessToken) throw new Error("Outlook access token missing");
      await sendViaOutlook(account.accessToken, options);
      break;

    case "yahoo":
      if (!account.imapPassword) throw new Error("Yahoo app password missing");
      const password = decrypt(account.imapPassword);
      await sendViaYahoo(account.email, password, options);
      break;

    default:
      throw new Error(`Unsupported email provider: ${account.provider}`);
  }
}

function createForwardBody(email: EmailMessage): { text: string; html: string } {
  const header = `
---------- Forwarded message ----------
From: ${email.from}
Date: ${email.date.toLocaleString()}
Subject: ${email.subject}
To: ${email.to.join(", ")}

`;

  const text = header + email.body;

  const html = `
<div style="font-family: sans-serif;">
  <div style="color: #666; border-left: 2px solid #ccc; padding-left: 10px; margin-bottom: 20px;">
    <p style="margin: 5px 0;"><strong>---------- Forwarded message ----------</strong></p>
    <p style="margin: 5px 0;">From: ${email.from}</p>
    <p style="margin: 5px 0;">Date: ${email.date.toLocaleString()}</p>
    <p style="margin: 5px 0;">Subject: ${email.subject}</p>
    <p style="margin: 5px 0;">To: ${email.to.join(", ")}</p>
  </div>
  <div>${email.bodyHtml || email.body.replace(/\n/g, "<br>")}</div>
</div>`;

  return { text, html };
}
