import { ImapFlow } from "imapflow";
import type { EmailReader, EmailMessage, EmailFilter, EmailAttachment } from "./types";

interface ImapConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
}

export class ImapReader implements EmailReader {
  private client: ImapFlow;
  private config: ImapConfig;

  constructor(config: ImapConfig) {
    this.config = config;
    this.client = new ImapFlow({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.password,
      },
      logger: false,
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    await this.client.logout();
  }

  async fetchEmails(filter: EmailFilter): Promise<EmailMessage[]> {
    const messages: EmailMessage[] = [];

    try {
      const lock = await this.client.getMailboxLock("INBOX");

      try {
        // Build search criteria
        const searchCriteria: Record<string, unknown>[] = [];

        if (filter.from) {
          searchCriteria.push({ from: filter.from });
        }
        if (filter.subject) {
          searchCriteria.push({ subject: filter.subject });
        }
        if (filter.since) {
          searchCriteria.push({ since: filter.since });
        }
        if (filter.before) {
          searchCriteria.push({ before: filter.before });
        }

        const searchQuery =
          searchCriteria.length > 0 ? { and: searchCriteria } : { all: true };

        // Fetch messages with bodyStructure to get attachment info
        const fetchOptions = {
          envelope: true,
          bodyStructure: true,
          bodyParts: ["TEXT", "1"], // Fetch text part
        };

        let count = 0;
        const limit = filter.limit || 10;

        for await (const message of this.client.fetch(searchQuery, fetchOptions)) {
          if (count >= limit) break;

          const envelope = message.envelope;
          if (!envelope) continue;

          let body = "";
          let bodyHtml = "";

          // Extract body text
          if (message.bodyParts) {
            const textPart = message.bodyParts.get("1");
            if (textPart) {
              body = textPart.toString("utf-8");
            }
          }

          // Extract attachments
          const attachments = await this.extractAttachments(message as unknown as Record<string, unknown>);

          messages.push({
            id: message.uid.toString(),
            from: envelope.from?.[0]?.address || "",
            to: (envelope.to || []).map((t) => t.address || ""),
            subject: envelope.subject || "",
            body: body,
            bodyHtml: bodyHtml || undefined,
            date: envelope.date || new Date(),
            attachments: attachments.length > 0 ? attachments : undefined,
          });

          count++;
        }
      } finally {
        lock.release();
      }
    } catch (error) {
      console.error("IMAP fetch error:", error);
      throw error;
    }

    return messages;
  }

  private async extractAttachments(message: Record<string, unknown>): Promise<EmailAttachment[]> {
    const attachments: EmailAttachment[] = [];
    const bodyStructure = message.bodyStructure as Record<string, unknown>;

    if (!bodyStructure) {
      return attachments;
    }

    const processBodyPart = async (part: Record<string, unknown>, partId: string) => {
      const disposition = part.disposition as Record<string, unknown> | undefined;
      const type = part.type as string;
      const childNodes = part.childNodes as Array<Record<string, unknown>> | undefined;

      // Check if this is an attachment
      if (disposition?.type === "attachment" || disposition?.type === "inline") {
        const params = (disposition.params || part.parameters) as Record<string, string> | undefined;
        const filename = params?.filename || params?.name || "attachment";
        const contentType = `${type}/${part.subtype || "octet-stream"}`;
        const encoding = part.encoding as string;

        try {
          // Fetch the attachment content
          const uid = message.uid as number;
          const download = await this.client.download(uid.toString(), partId, {
            uid: true,
          });

          const chunks: Buffer[] = [];
          for await (const chunk of download.content) {
            chunks.push(chunk as Buffer);
          }
          const content = Buffer.concat(chunks);

          attachments.push({
            filename,
            contentType,
            size: content.length,
            content,
          });
        } catch (e) {
          console.error(`Failed to download attachment ${filename}:`, e);
        }
      }

      // Recursively process child nodes
      if (childNodes && Array.isArray(childNodes)) {
        for (let i = 0; i < childNodes.length; i++) {
          const childPartId = partId ? `${partId}.${i + 1}` : `${i + 1}`;
          await processBodyPart(childNodes[i], childPartId);
        }
      }
    };

    await processBodyPart(bodyStructure, "1");
    return attachments;
  }
}

// Factory for Yahoo specifically
export function createYahooReader(email: string, appPassword: string): ImapReader {
  return new ImapReader({
    host: "imap.mail.yahoo.com",
    port: 993,
    secure: true,
    user: email,
    password: appPassword,
  });
}
