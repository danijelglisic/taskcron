# Taskcron

Email Scheduler & Reminder Application - Self-hosted solution for managing automated email forwarding and reminders.

## Features

- **Email Account Integration**: Connect Gmail, Outlook, and Yahoo email accounts
- **Reminder Groups**: Organize reminders by categories (Home, Work, etc.)
- **Recurring Reminders**: Set up daily, weekly, monthly, or yearly reminders
- **Scheduled Jobs**: Automate email forwarding and reminder notifications
- **Calendar View**: Visual overview of upcoming reminders and scheduled tasks
- **Dashboard**: Quick overview of upcoming events and recent activity

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Database**: SQLite + Prisma ORM
- **Authentication**: NextAuth.js v5
- **Email OAuth**: Gmail (Google), Outlook (Microsoft)
- **Email IMAP**: Yahoo (app password)
- **Email Sending**: Nodemailer, Gmail API, Microsoft Graph
- **UI**: Tailwind CSS + shadcn/ui
- **Deployment**: Docker + docker-compose

## Quick Start

### Development

```bash
# Clone and install
git clone <repo>
cd taskcron
npm install

# Setup environment
cp .env.example .env
# Edit .env with your secrets

# Setup database
npx prisma migrate dev

# Run development server
npm run dev
```

### Production (Docker)

```bash
# Create data directory
mkdir -p data

# Copy and configure environment
cp .env.example .env
# Edit .env with production values

# Build and run
docker-compose up -d
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| DATABASE_URL | SQLite database path |
| NEXTAUTH_URL | Application URL |
| NEXTAUTH_SECRET | Auth encryption secret |
| GOOGLE_CLIENT_ID | Google OAuth client ID |
| GOOGLE_CLIENT_SECRET | Google OAuth client secret |
| MICROSOFT_CLIENT_ID | Microsoft OAuth client ID |
| MICROSOFT_CLIENT_SECRET | Microsoft OAuth client secret |
| ENCRYPTION_KEY | 32-character encryption key for IMAP passwords |
| CRON_SECRET | Secret for cron endpoint authentication |

## OAuth Setup

### Google (Gmail)

1. Go to Google Cloud Console
2. Create a new project or select existing
3. Enable Gmail API
4. Configure OAuth consent screen
5. Create OAuth 2.0 credentials
6. Add redirect URI: https://your-domain.com/api/email/connect/google

### Microsoft (Outlook)

1. Go to Azure Portal
2. Register a new application in Azure AD
3. Add Microsoft Graph permissions: Mail.Read, Mail.Send
4. Create client secret
5. Add redirect URI: https://your-domain.com/api/email/connect/microsoft

### Yahoo

1. Go to Yahoo Account Settings → Security
2. Generate an App Password
3. Use the app password when connecting in the application

## Cron Setup

The application includes a cron container that executes pending jobs every minute.

## License

MIT
