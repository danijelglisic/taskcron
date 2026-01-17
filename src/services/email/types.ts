export interface EmailMessage {
  id: string;
  from: string;
  to: string[];
  subject: string;
  body: string;
  bodyHtml?: string;
  date: Date;
  attachments?: EmailAttachment[];
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  content?: Buffer;
}

export interface EmailFilter {
  from?: string;
  to?: string;
  subject?: string; // contains
  since?: Date;
  before?: Date;
  limit?: number;
}

export interface EmailReader {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  fetchEmails(filter: EmailFilter): Promise<EmailMessage[]>;
}

export interface EmailSender {
  sendEmail(options: SendEmailOptions): Promise<void>;
}

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  body: string;
  bodyHtml?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}
