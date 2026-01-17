import nodemailer from "nodemailer";
import type { SendEmailOptions, EmailAttachment } from "./types";

const GMAIL_API_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const GRAPH_API_URL = "https://graph.microsoft.com/v1.0/me/sendMail";

// Helper to create MIME boundary
function generateBoundary(): string {
  return `----=_Part_${Date.now()}_${Math.random().toString(36).substr(2)}`;
}

// Gmail sender using API with attachment support
export async function sendViaGmail(
  accessToken: string,
  options: SendEmailOptions
): Promise<void> {
  const to = Array.isArray(options.to) ? options.to.join(", ") : options.to;
  const hasAttachments = options.attachments && options.attachments.length > 0;

  let message: string;

  if (hasAttachments) {
    // Create multipart MIME message with attachments
    const boundary = generateBoundary();
    const parts: string[] = [];

    // Headers
    parts.push(`To: ${to}`);
    parts.push(`Subject: =?UTF-8?B?${Buffer.from(options.subject).toString("base64")}?=`);
    parts.push("MIME-Version: 1.0");
    parts.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    parts.push("");

    // HTML/Text body part
    parts.push(`--${boundary}`);
    parts.push('Content-Type: text/html; charset="UTF-8"');
    parts.push("Content-Transfer-Encoding: base64");
    parts.push("");
    parts.push(Buffer.from(options.bodyHtml || options.body).toString("base64"));
    parts.push("");

    // Attachment parts
    for (const attachment of options.attachments!) {
      parts.push(`--${boundary}`);
      parts.push(`Content-Type: ${attachment.contentType}; name="${attachment.filename}"`);
      parts.push("Content-Transfer-Encoding: base64");
      parts.push(`Content-Disposition: attachment; filename="${attachment.filename}"`);
      parts.push("");
      parts.push(attachment.content?.toString("base64") || "");
      parts.push("");
    }

    parts.push(`--${boundary}--`);
    message = parts.join("\r\n");
  } else {
    // Simple message without attachments
    const messageParts = [
      `To: ${to}`,
      `Subject: =?UTF-8?B?${Buffer.from(options.subject).toString("base64")}?=`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(options.bodyHtml || options.body).toString("base64"),
    ];
    message = messageParts.join("\r\n");
  }

  const encodedMessage = Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const response = await fetch(GMAIL_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: encodedMessage }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Gmail send error: ${error.error?.message || response.statusText}`);
  }
}

// Outlook sender using Microsoft Graph
export async function sendViaOutlook(
  accessToken: string,
  options: SendEmailOptions
): Promise<void> {
  const toRecipients = (Array.isArray(options.to) ? options.to : [options.to]).map(
    (email) => ({
      emailAddress: { address: email },
    })
  );

  const messagePayload: Record<string, unknown> = {
    subject: options.subject,
    body: {
      contentType: options.bodyHtml ? "HTML" : "Text",
      content: options.bodyHtml || options.body,
    },
    toRecipients,
  };

  // Add attachments if present
  if (options.attachments && options.attachments.length > 0) {
    messagePayload.attachments = options.attachments.map((att) => ({
      "@odata.type": "#microsoft.graph.fileAttachment",
      name: att.filename,
      contentType: att.contentType,
      contentBytes: att.content?.toString("base64") || "",
    }));
  }

  const response = await fetch(GRAPH_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: messagePayload,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      `Outlook send error: ${error.error?.message || response.statusText}`
    );
  }
}

// Yahoo/IMAP sender using SMTP
export async function sendViaSmtp(
  smtpConfig: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
  },
  fromEmail: string,
  options: SendEmailOptions
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: smtpConfig.host,
    port: smtpConfig.port,
    secure: smtpConfig.secure,
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.password,
    },
  });

  const mailOptions: Record<string, unknown> = {
    from: fromEmail,
    to: options.to,
    subject: options.subject,
    text: options.body,
    html: options.bodyHtml,
    replyTo: options.replyTo,
  };

  // Add attachments if present
  if (options.attachments && options.attachments.length > 0) {
    mailOptions.attachments = options.attachments.map((att) => ({
      filename: att.filename,
      content: att.content,
      contentType: att.contentType,
    }));
  }

  await transporter.sendMail(mailOptions);
}

// Factory for Yahoo SMTP
export async function sendViaYahoo(
  email: string,
  appPassword: string,
  options: SendEmailOptions
): Promise<void> {
  await sendViaSmtp(
    {
      host: "smtp.mail.yahoo.com",
      port: 465,
      secure: true,
      user: email,
      password: appPassword,
    },
    email,
    options
  );
}
