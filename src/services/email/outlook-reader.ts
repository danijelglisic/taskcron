import type { EmailReader, EmailMessage, EmailFilter, EmailAttachment } from "./types";

const GRAPH_API_URL = "https://graph.microsoft.com/v1.0/me/messages";

export class OutlookReader implements EmailReader {
  private accessToken: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  async connect(): Promise<void> {
    // Microsoft Graph API doesn't require explicit connection
  }

  async disconnect(): Promise<void> {
    // Microsoft Graph API doesn't require explicit disconnection
  }

  async fetchEmails(filter: EmailFilter): Promise<EmailMessage[]> {
    const url = new URL(GRAPH_API_URL);

    // Build filter query
    const filters: string[] = [];
    if (filter.from) {
      filters.push(`from/emailAddress/address eq '${filter.from}'`);
    }
    if (filter.subject) {
      filters.push(`contains(subject, '${filter.subject}')`);
    }
    if (filter.since) {
      filters.push(`receivedDateTime ge ${filter.since.toISOString()}`);
    }
    if (filter.before) {
      filters.push(`receivedDateTime lt ${filter.before.toISOString()}`);
    }

    if (filters.length > 0) {
      url.searchParams.set("$filter", filters.join(" and "));
    }

    url.searchParams.set("$top", (filter.limit || 10).toString());
    url.searchParams.set("$orderby", "receivedDateTime desc");
    url.searchParams.set(
      "$select",
      "id,from,toRecipients,subject,body,receivedDateTime,hasAttachments"
    );
    url.searchParams.set("$expand", "attachments");

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Microsoft Graph API error: ${response.statusText}`);
    }

    const data = await response.json();
    const messages: EmailMessage[] = [];

    for (const msg of data.value || []) {
      // Parse attachments if present
      const attachments = await this.parseAttachments(msg);

      messages.push({
        id: msg.id,
        from: msg.from?.emailAddress?.address || "",
        to: (msg.toRecipients || []).map(
          (r: { emailAddress: { address: string } }) =>
            r.emailAddress?.address || ""
        ),
        subject: msg.subject || "",
        body: msg.body?.contentType === "text" ? msg.body.content : "",
        bodyHtml: msg.body?.contentType === "html" ? msg.body.content : undefined,
        date: new Date(msg.receivedDateTime),
        attachments: attachments.length > 0 ? attachments : undefined,
      });
    }

    return messages;
  }

  private async parseAttachments(msg: Record<string, unknown>): Promise<EmailAttachment[]> {
    const attachments: EmailAttachment[] = [];
    
    if (!msg.hasAttachments || !msg.attachments) {
      return attachments;
    }

    const attachmentList = msg.attachments as Array<Record<string, unknown>>;
    
    for (const attachment of attachmentList) {
      // Only process file attachments, not item attachments
      if (attachment["@odata.type"] === "#microsoft.graph.fileAttachment") {
        const contentBytes = attachment.contentBytes as string;
        
        attachments.push({
          filename: (attachment.name as string) || "attachment",
          contentType: (attachment.contentType as string) || "application/octet-stream",
          size: (attachment.size as number) || 0,
          content: contentBytes ? Buffer.from(contentBytes, "base64") : undefined,
        });
      }
    }

    return attachments;
  }
}
