import type { EmailReader, EmailMessage, EmailFilter, EmailAttachment } from "./types";

const GMAIL_API_URL = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailReader implements EmailReader {
  private accessToken: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  async connect(): Promise<void> {
    // Gmail API doesn't require explicit connection
  }

  async disconnect(): Promise<void> {
    // Gmail API doesn't require explicit disconnection
  }

  async fetchEmails(filter: EmailFilter): Promise<EmailMessage[]> {
    const query = this.buildQuery(filter);
    const limit = filter.limit || 100;

    // Search for messages
    const searchUrl = new URL(`${GMAIL_API_URL}/messages`);
    if (query) searchUrl.searchParams.set("q", query);
    searchUrl.searchParams.set("maxResults", limit.toString());

    const searchResponse = await fetch(searchUrl.toString(), {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });

    if (!searchResponse.ok) {
      throw new Error(`Gmail API error: ${searchResponse.statusText}`);
    }

    const searchData = await searchResponse.json();
    const messages: EmailMessage[] = [];

    if (!searchData.messages) {
      return messages;
    }

    // Fetch each message details
    for (const msg of searchData.messages) {
      const messageUrl = `${GMAIL_API_URL}/messages/${msg.id}?format=full`;
      const messageResponse = await fetch(messageUrl, {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      });

      if (!messageResponse.ok) continue;

      const messageData = await messageResponse.json();
      const email = await this.parseMessage(messageData);
      if (email) messages.push(email);
    }

    return messages;
  }

  private buildQuery(filter: EmailFilter): string {
    const parts: string[] = [];

    if (filter.from) parts.push(`from:${filter.from}`);
    if (filter.to) parts.push(`to:${filter.to}`);
    if (filter.subject) parts.push(`subject:${filter.subject}`);
    // Use Unix timestamp for precise filtering
    if (filter.since) {
      const timestamp = Math.floor(filter.since.getTime() / 1000);
      parts.push(`after:${timestamp}`);
    }
    if (filter.before) {
      const timestamp = Math.floor(filter.before.getTime() / 1000);
      parts.push(`before:${timestamp}`);
    }

    return parts.join(" ");
  }

  private async parseMessage(data: Record<string, unknown>): Promise<EmailMessage | null> {
    try {
      const headers = (data.payload as Record<string, unknown>)?.headers as Array<{
        name: string;
        value: string;
      }>;
      if (!headers) return null;

      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
          ?.value || "";

      const body = this.extractBody(data.payload as Record<string, unknown>);
      const attachments = await this.extractAttachments(
        data.id as string,
        data.payload as Record<string, unknown>
      );

      return {
        id: data.id as string,
        from: getHeader("from"),
        to: getHeader("to").split(",").map((t) => t.trim()),
        subject: getHeader("subject"),
        body: body.text,
        bodyHtml: body.html,
        date: new Date(parseInt(data.internalDate as string)),
        attachments: attachments.length > 0 ? attachments : undefined,
      };
    } catch {
      return null;
    }
  }

  private extractBody(payload: Record<string, unknown>): {
    text: string;
    html?: string;
  } {
    let text = "";
    let html = "";

    const processPart = (part: Record<string, unknown>) => {
      const mimeType = part.mimeType as string;
      const body = part.body as Record<string, unknown>;

      if (mimeType === "text/plain" && body?.data && !text) {
        text = Buffer.from(body.data as string, "base64url").toString("utf-8");
      } else if (mimeType === "text/html" && body?.data && !html) {
        html = Buffer.from(body.data as string, "base64url").toString("utf-8");
      }

      if (part.parts) {
        (part.parts as Array<Record<string, unknown>>).forEach(processPart);
      }
    };

    processPart(payload);

    return { text, html: html || undefined };
  }

  private async extractAttachments(
    messageId: string,
    payload: Record<string, unknown>
  ): Promise<EmailAttachment[]> {
    const attachments: EmailAttachment[] = [];

    const findAttachments = async (part: Record<string, unknown>) => {
      const filename = part.filename as string;
      const body = part.body as Record<string, unknown>;
      const mimeType = part.mimeType as string;

      if (filename && body?.attachmentId) {
        try {
          // Fetch attachment data from Gmail API
          const attachmentUrl = `${GMAIL_API_URL}/messages/${messageId}/attachments/${body.attachmentId}`;
          const attachmentResponse = await fetch(attachmentUrl, {
            headers: { Authorization: `Bearer ${this.accessToken}` },
          });

          if (attachmentResponse.ok) {
            const attachmentData = await attachmentResponse.json();
            attachments.push({
              filename,
              contentType: mimeType || "application/octet-stream",
              size: parseInt(body.size as string) || 0,
              content: Buffer.from(attachmentData.data, "base64url"),
            });
          }
        } catch (e) {
          console.error(`Failed to fetch attachment ${filename}:`, e);
        }
      }

      if (part.parts) {
        for (const subPart of part.parts as Array<Record<string, unknown>>) {
          await findAttachments(subPart);
        }
      }
    };

    await findAttachments(payload);
    return attachments;
  }
}
