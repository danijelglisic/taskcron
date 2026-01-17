# Email Scheduler & Reminder App - Task Lista

## Opis projekta
Aplikacija za upravljanje automatskim email prosljeđivanjem i podsjetnicima po grupama.
Self-hosted rješenje s minimalnim troškovima (VPS €3-5/mj).

## Tech Stack
- **Framework:** Next.js 14 (App Router)
- **Baza:** SQLite + Prisma ORM
- **Auth:** NextAuth.js (credentials za app login)
- **Email OAuth:** Gmail (Google), Outlook (Microsoft)
- **Email IMAP:** Yahoo (app password)
- **Email sending:** Nodemailer
- **Email reading:** IMAP (node-imap ili imapflow)
- **Cron:** node-cron (in-process) ili sistemski cron
- **UI:** Tailwind CSS + shadcn/ui
- **Deployment:** Docker + docker-compose

---

## FAZA 1: Inicijalni setup

### Task 1.1: Inicijalizacija projekta
- [ ] Kreiraj Next.js 14 projekt s App Router (`npx create-next-app@latest --typescript`)
- [ ] Instaliraj dependencies:
  ```
  npm install prisma @prisma/client next-auth nodemailer imapflow node-cron
  npm install tailwindcss postcss autoprefixer
  npm install @radix-ui/react-* (shadcn komponente)
  ```
- [ ] Konfiguriraj Tailwind CSS
- [ ] Postavi shadcn/ui (`npx shadcn-ui@latest init`)
- [ ] Kreiraj osnovnu folder strukturu:
  ```
  /app
    /api
    /(auth)
    /(dashboard)
  /components
  /lib
  /prisma
  /services
  /types
  ```

### Task 1.2: Baza podataka - Prisma schema
- [ ] Kreiraj `prisma/schema.prisma` s modelima:

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  password      String    // hashed
  name          String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  emailAccounts EmailAccount[]
  reminderGroups ReminderGroup[]
  scheduledJobs ScheduledJob[]
}

model EmailAccount {
  id            String    @id @default(cuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  provider      String    // "gmail", "outlook", "yahoo"
  email         String
  
  // OAuth tokens (Gmail, Outlook)
  accessToken   String?
  refreshToken  String?
  tokenExpiry   DateTime?
  
  // IMAP credentials (Yahoo)
  imapPassword  String?   // encrypted app password
  
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  @@unique([userId, email])
}

model ReminderGroup {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  name        String    // "Kuća", "Firma"
  color       String    @default("#3B82F6") // hex color
  icon        String?   // emoji ili icon name
  
  reminders   Reminder[]
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model Reminder {
  id          String    @id @default(cuid())
  groupId     String
  group       ReminderGroup @relation(fields: [groupId], references: [id], onDelete: Cascade)
  
  title       String    // "Kirija", "Porez"
  description String?
  amount      Decimal?  // opcionalno - iznos za plaćanje
  currency    String?   @default("EUR")
  
  // Scheduling
  frequency   String    // "monthly", "weekly", "yearly", "custom"
  dayOfMonth  Int?      // 1-31 za monthly
  dayOfWeek   Int?      // 0-6 za weekly
  monthOfYear Int?      // 1-12 za yearly
  customCron  String?   // za custom
  
  nextDue     DateTime
  lastNotified DateTime?
  
  // Notification settings
  notifyDaysBefore Int   @default(3)
  notifyEmail      Boolean @default(true)
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model ScheduledJob {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  name        String    // "Proslijedi mailove od banke"
  enabled     Boolean   @default(true)
  
  // Job type
  jobType     String    // "forward_email", "send_reminder"
  
  // Email forwarding config
  sourceAccountId   String?
  sourceFilter      Json?   // { from: "banka@...", subject: "contains:izvod" }
  destinationEmail  String?
  
  // Schedule
  frequency   String    // "daily", "weekly", "monthly"
  dayOfMonth  Int?
  dayOfWeek   Int?
  timeOfDay   String    @default("09:00") // HH:mm
  
  // Cron expression (computed)
  cronExpression String
  
  nextRun     DateTime
  lastRun     DateTime?
  lastStatus  String?   // "success", "failed", "pending"
  lastError   String?
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

model JobLog {
  id          String    @id @default(cuid())
  jobId       String
  
  status      String    // "success", "failed"
  message     String?
  details     Json?     // broj proslijeđenih mailova, itd.
  
  executedAt  DateTime  @default(now())
}
```

- [ ] Pokreni `npx prisma migrate dev --name init`
- [ ] Generiraj Prisma client

### Task 1.3: Environment varijable
- [ ] Kreiraj `.env.example`:
```env
# App
DATABASE_URL="file:./dev.db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-random-secret"

# Google OAuth (Gmail)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Microsoft OAuth (Outlook)
MICROSOFT_CLIENT_ID=""
MICROSOFT_CLIENT_SECRET=""

# Encryption key za IMAP passwords
ENCRYPTION_KEY="32-character-random-string"
```

---

## FAZA 2: Autentifikacija

### Task 2.1: NextAuth.js setup
- [ ] Kreiraj `/app/api/auth/[...nextauth]/route.ts`
- [ ] Konfiguriraj Credentials provider za app login (email/password)
- [ ] Dodaj password hashing s bcrypt
- [ ] Kreiraj signup API route `/app/api/auth/signup/route.ts`

### Task 2.2: Auth stranice
- [ ] Kreiraj `/app/(auth)/login/page.tsx` - login forma
- [ ] Kreiraj `/app/(auth)/signup/page.tsx` - registracija forma
- [ ] Dodaj auth middleware za zaštitu dashboard ruta

### Task 2.3: Session management
- [ ] Konfiguriraj JWT session strategy
- [ ] Dodaj user ID u session token
- [ ] Kreiraj `useSession` hook wrapper ako treba

---

## FAZA 3: Email Account Connection

### Task 3.1: Google OAuth (Gmail)
- [ ] Kreiraj Google Cloud projekt i omogući Gmail API
- [ ] Konfiguriraj OAuth consent screen
- [ ] Kreiraj OAuth credentials
- [ ] Implementiraj `/app/api/email/connect/google/route.ts`:
  - Redirect na Google OAuth
  - Callback handler
  - Spremi access/refresh token u bazu
- [ ] Implementiraj token refresh logic

### Task 3.2: Microsoft OAuth (Outlook)
- [ ] Registriraj app u Azure Portal
- [ ] Dodaj Microsoft Graph permissions (Mail.Read, Mail.Send)
- [ ] Implementiraj `/app/api/email/connect/microsoft/route.ts`:
  - Redirect na Microsoft OAuth
  - Callback handler
  - Spremi tokens
- [ ] Implementiraj token refresh logic

### Task 3.3: Yahoo IMAP
- [ ] Kreiraj encryption util za app passwords (`/lib/encryption.ts`)
- [ ] Implementiraj `/app/api/email/connect/yahoo/route.ts`:
  - Prima email + app password
  - Testira IMAP konekciju
  - Spremi encrypted password

### Task 3.4: Email Account Management UI
- [ ] Kreiraj `/app/(dashboard)/settings/email-accounts/page.tsx`
- [ ] Komponenta `EmailAccountList` - lista povezanih računa
- [ ] Komponenta `ConnectEmailModal` - izbor providera
- [ ] Komponenta `YahooConnectForm` - forma za Yahoo
- [ ] Akcije: disconnect, test connection, refresh token

---

## FAZA 4: Email Services

### Task 4.1: Email Reader Service
- [ ] Kreiraj `/services/email/reader.ts`
- [ ] Implementiraj `GmailReader` klasu:
  - Fetch emails s Gmail API
  - Filter by sender, subject, date
  - Parse email content
- [ ] Implementiraj `OutlookReader` klasu:
  - Fetch emails s Microsoft Graph API
  - Isti interface kao Gmail
- [ ] Implementiraj `YahooReader` klasu:
  - Connect via IMAP
  - Fetch i filter emails
- [ ] Factory funkcija `getEmailReader(provider)`

### Task 4.2: Email Sender Service
- [ ] Kreiraj `/services/email/sender.ts`
- [ ] Implementiraj slanje preko Gmail API
- [ ] Implementiraj slanje preko Microsoft Graph
- [ ] Implementiraj slanje preko SMTP (Yahoo)
- [ ] Unified interface za sve providere

### Task 4.3: Email Forwarder Service
- [ ] Kreiraj `/services/email/forwarder.ts`
- [ ] Logika za:
  - Dohvati mailove prema filteru
  - Formatiraj kao forward
  - Pošalji na destination email
  - Markiraj kao proslijeđeno (opcionalno)

---

## FAZA 5: Reminder Groups & Reminders

### Task 5.1: Reminder Groups CRUD
- [ ] API routes:
  - `GET /api/reminder-groups` - lista grupa
  - `POST /api/reminder-groups` - nova grupa
  - `PUT /api/reminder-groups/[id]` - edit
  - `DELETE /api/reminder-groups/[id]` - delete
- [ ] Validacija s Zod

### Task 5.2: Reminders CRUD
- [ ] API routes:
  - `GET /api/reminders?groupId=` - lista
  - `POST /api/reminders` - novi reminder
  - `PUT /api/reminders/[id]` - edit
  - `DELETE /api/reminders/[id]` - delete
- [ ] Logika za izračun `nextDue` datuma

### Task 5.3: Reminder Groups UI
- [ ] Kreiraj `/app/(dashboard)/reminders/page.tsx`
- [ ] Komponenta `ReminderGroupCard` - kartica grupe s bojom i ikonom
- [ ] Komponenta `ReminderGroupForm` - modal za kreiranje/edit grupe
- [ ] Default grupe pri registraciji: "Kuća", "Firma"

### Task 5.4: Reminders UI
- [ ] Komponenta `ReminderList` - lista podsjetnika u grupi
- [ ] Komponenta `ReminderForm` - modal za kreiranje/edit
- [ ] Frequency picker komponenta (monthly, weekly, yearly, custom)
- [ ] Amount input s currency selector

---

## FAZA 6: Scheduled Jobs

### Task 6.1: Scheduled Jobs CRUD
- [ ] API routes:
  - `GET /api/scheduled-jobs`
  - `POST /api/scheduled-jobs`
  - `PUT /api/scheduled-jobs/[id]`
  - `DELETE /api/scheduled-jobs/[id]`
  - `POST /api/scheduled-jobs/[id]/toggle` - enable/disable
  - `POST /api/scheduled-jobs/[id]/run-now` - manual trigger
- [ ] Cron expression generator iz frequency settings
- [ ] Validacija job konfiguracije

### Task 6.2: Scheduled Jobs UI
- [ ] Kreiraj `/app/(dashboard)/jobs/page.tsx`
- [ ] Komponenta `JobList` - lista svih jobova
- [ ] Komponenta `JobCard` - prikazuje job info, status, next run
- [ ] Komponenta `JobForm` - wizard za kreiranje joba:
  - Step 1: Odaberi tip (forward email, send reminder)
  - Step 2: Konfiguriraj source (email account, filter)
  - Step 3: Konfiguriraj destination
  - Step 4: Postavi schedule
- [ ] Email filter builder UI (from, subject contains, date range)

### Task 6.3: Job Logs UI
- [ ] Kreiraj `/app/(dashboard)/jobs/[id]/logs/page.tsx`
- [ ] Lista execucija s statusom
- [ ] Detail view za svaki log

---

## FAZA 7: Job Scheduler Engine

### Task 7.1: Cron Engine
- [ ] Kreiraj `/services/scheduler/engine.ts`
- [ ] Opcija A - node-cron (in-process):
  ```typescript
  // Pokreće se sa serverom
  // Provjerava bazu svaku minutu
  // Izvršava jobove čiji je nextRun <= now
  ```
- [ ] Opcija B - API endpoint + sistemski cron:
  ```typescript
  // /api/cron/execute - poziva se izvana
  // Provjerava secret header
  // Izvršava pending jobove
  ```
- [ ] Implementiraj job executor koji:
  - Lockira job (sprječava duplicate execution)
  - Izvršava prema tipu
  - Updatea lastRun, nextRun, lastStatus
  - Logira rezultat

### Task 7.2: Job Types Implementation
- [ ] `ForwardEmailJob`:
  - Dohvati mailove s filterom od lastRun
  - Proslijedi na destination
  - Logiraj koliko je proslijeđeno
- [ ] `SendReminderJob`:
  - Provjeri remindere čiji je nextDue blizu
  - Pošalji email podsjetnik
  - Update lastNotified

### Task 7.3: Error Handling & Retry
- [ ] Retry logika za failed jobs (max 3 pokušaja)
- [ ] Alerting za repeated failures (opcionalno)
- [ ] Dead letter handling

---

## FAZA 8: Dashboard & Calendar

### Task 8.1: Main Dashboard
- [ ] Kreiraj `/app/(dashboard)/page.tsx`
- [ ] Widget: Upcoming reminders (next 7 days)
- [ ] Widget: Recent job executions
- [ ] Widget: Connected email accounts status
- [ ] Widget: Quick actions

### Task 8.2: Calendar View
- [ ] Kreiraj `/app/(dashboard)/calendar/page.tsx`
- [ ] Monthly calendar komponenta
- [ ] Prikaži remindere kao events
- [ ] Prikaži scheduled jobs kao recurring events
- [ ] Click na dan → lista obaveza za taj dan

### Task 8.3: Notifications
- [ ] Email notification templates
- [ ] Reminder notification email
- [ ] Job failure notification (admin)

---

## FAZA 9: Docker & Deployment

### Task 9.1: Dockerfile
- [ ] Kreiraj `Dockerfile`:
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000
CMD ["node", "server.js"]
```

### Task 9.2: Docker Compose
- [ ] Kreiraj `docker-compose.yml`:
```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=file:/app/data/app.db
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

### Task 9.3: Cron Setup za VPS
- [ ] Dokumentiraj sistemski cron setup:
```bash
# /etc/cron.d/email-scheduler
* * * * * curl -X POST http://localhost:3000/api/cron/execute -H "Authorization: Bearer ${CRON_SECRET}"
```

### Task 9.4: Nginx & SSL
- [ ] Kreiraj `nginx.conf` example
- [ ] Dokumentiraj Let's Encrypt setup s certbot

---

## FAZA 10: Polish & Security

### Task 10.1: Security
- [ ] Rate limiting na API routes
- [ ] CSRF protection
- [ ] Input sanitization
- [ ] Encrypted storage za sensitive data
- [ ] Audit logging za sensitive actions

### Task 10.2: UI Polish
- [ ] Loading states svugdje
- [ ] Error handling s toast notifications
- [ ] Empty states
- [ ] Responsive design (mobile-friendly)
- [ ] Dark mode (opcionalno)

### Task 10.3: Testing
- [ ] Unit tests za services
- [ ] Integration tests za API routes
- [ ] E2E tests za critical flows (login, create job)

### Task 10.4: Documentation
- [ ] README.md s setup uputama
- [ ] OAuth setup guide (Google, Microsoft)
- [ ] Deployment guide
- [ ] API documentation

---

## FAZA 11: Future Enhancements (Backlog)

- [ ] Multi-language support (i18n)
- [ ] Webhook notifications (Slack, Discord)
- [ ] Mobile app (React Native)
- [ ] Two-factor authentication
- [ ] Team/organization support
- [ ] Email templates customization
- [ ] Analytics dashboard
- [ ] Backup & export data
- [ ] More email providers (iCloud, ProtonMail)

---

## Quick Start za Development

```bash
# 1. Clone i install
git clone <repo>
cd email-scheduler
npm install

# 2. Setup env
cp .env.example .env
# Popuni NEXTAUTH_SECRET, database URL

# 3. Database
npx prisma migrate dev

# 4. Run
npm run dev
```

## Notes za Claude Code

- Koristi App Router (ne Pages Router)
- Server Components gdje god je moguće
- Server Actions za mutacije
- Zod za validaciju
- Prisma za bazu
- shadcn/ui komponente (Button, Card, Dialog, Form, Input, Select, etc.)
- Tailwind za styling
- TypeScript strict mode