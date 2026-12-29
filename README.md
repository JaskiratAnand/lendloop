# LendLoop

**Borrow what you need. Lend what you don't.**

A neighborhood tool-lending board. Neighbors list tools, request to borrow them for a date range, and get emails about every step. Overdue borrowers are reminded once a day.

Built with Next.js (App Router), Clerk, Convex, n8n and TypeScript.

- [Local setup](#local-setup)
- [Try the automation](#try-the-automation)
- [Architecture](#architecture)
- [Reliability](#reliability)
- [Security decisions](#security-decisions)
- [Data minimization](#data-minimization)
- [Decisions where the brief was open](#decisions-where-the-brief-was-open)
- [Running this in production](docs/production.md)

## Local setup

You need Node.js 22.12 or newer, Docker, and a free [Clerk](https://dashboard.clerk.com) account. Convex runs on your machine and needs no account.

### 1. Create the Clerk app

1. Create an application in the Clerk dashboard.
2. Activate the [Convex integration](https://dashboard.clerk.com/apps/setup/convex). This adds the `aud` claim Convex requires.
3. Under **Sessions**, add these claims to the session token. LendLoop reads names and email addresses only from this verified token.

   ```json
   {
     "name": "{{user.full_name}}",
     "email": "{{user.primary_email_address}}",
     "email_verified": "{{user.email_verified}}"
   }
   ```

### 2. Install and configure

```sh
npm install
cp .env.example .env.local   # then paste the two Clerk keys into it
npm run setup
```

`npm run setup` generates the signing secrets, writes the git-ignored env files for n8n, and sets the environment variables of your local Convex deployment. You can run it again at any time: it keeps existing secrets.

### 3. Start everything

```sh
npm run dev:convex     # terminal 1: Convex backend
npm run dev            # terminal 2: http://localhost:3000
docker compose up -d   # n8n and a local test inbox
```

| What | Where |
| --- | --- |
| LendLoop | http://localhost:3000 |
| Test inbox (Mailpit) | http://localhost:8025 |
| n8n editor | http://localhost:5678 |

n8n imports its credentials and workflows from this repository and publishes them. The first start takes a little longer. When you open the editor, n8n asks you to create a local owner account.

### 4. Add demo data and an admin

```sh
npx convex run seed:demo
npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'   # after signing in once
```

The app refuses to book dates in the past, so the seed is the way to get an overdue loan. To make that loan yours, sign in first and pass your email: `npx convex run seed:demo '{"borrowerEmail":"you@example.com"}'`.

### Environment variables

| Variable | Lives in | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk, public |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk, server only |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Written by the Convex CLI |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Whose tokens to trust. Derived from the publishable key |
| `N8N_WEBHOOK_URL` | Convex | Where to send request notifications |
| `CONVEX_TO_N8N_SECRET` | Convex, n8n credential | Signs webhooks |
| `N8N_TO_CONVEX_SECRET` | Convex, n8n credential | Signs calls back to Convex |
| `N8N_ENCRYPTION_KEY` | `n8n/n8n.env` | Encrypts credentials stored in n8n |
| `SMTP_*` | `n8n/credentials.env`, n8n credential | Mailpit by default. Point it at a real provider to send real email |

### Commands

| Command | Does |
| --- | --- |
| `npm test` | Access control, booking rules, signatures, retries and idempotency |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run reminders:run` | Runs the overdue reminder workflow now |
| `npm run n8n:export` | Saves workflow edits made in the n8n editor. Do this before the next `docker compose up`, which reloads the workflows from the repository |

**On Linux:** n8n reaches Convex through `host.docker.internal`. If a firewall blocks traffic from Docker to the host, allow port 3211.

## Try the automation

1. **Request notification.** Request a tool, then open the [test inbox](http://localhost:8025). Approve it from the other account and a second email arrives. The loan shows "Approval email sent to you 1 minute ago".
2. **Overdue reminder.** Seed the demo data and run `npm run reminders:run`. Run it again: still one email.
3. **Failure and recovery.** Run `docker compose stop mailpit` and request a tool. After three tries n8n reports the failure, which appears under **Admin > Automation**. Run `docker compose start mailpit` and the email arrives with the next retry, without anyone stepping in.

## Architecture

```mermaid
flowchart LR
  Browser -->|sign in| Clerk
  Browser -->|queries and mutations, Clerk JWT| Convex
  Next[Next.js] -->|public tool list| Convex
  Convex -->|signed webhook| N1[n8n: request notifications]
  N2[n8n: overdue reminders<br>daily] -->|signed calls| Convex
  N1 -->|claim, report result| Convex
  N1 --> SMTP
  N2 --> SMTP
  N1 -.fails.-> E[n8n: automation errors]
  N2 -.fails.-> E
  E -->|report| Convex
  E -->|email operator| SMTP
```

| Path | Contents |
| --- | --- |
| `convex/lib/loanRules.ts` | The lending rules as pure functions. Mutations enforce them, and the UI uses the same ones to decide which buttons to show |
| `convex/lib/functions.ts` | `userQuery`, `userMutation`, `adminQuery`, `adminMutation`: authentication and role checks |
| `convex/tools.ts`, `loans.ts`, `users.ts` | What the app can do |
| `convex/notifications.ts` | The outbox: queueing, signing, retries, claims, results |
| `convex/reminders.ts` | Which loans are overdue, and one reminder per loan per day |
| `convex/http.ts` | The endpoints n8n calls, all behind signature checks |
| `n8n/workflows/` | Four exported workflows |
| `src/` | Next.js app. Pages are thin, components hold the UI |

### The workflows

| Workflow | Trigger | Does |
| --- | --- | --- |
| Borrow request notifications | Webhook from Convex | Verify signature, respond 202, claim, email, report result |
| Overdue reminders | Daily at 09:00, with a catch-up at 12:00 | Fetch overdue loans, then claim, email and report each one |
| Automation errors | Any failed run of the two above | Email the operator and report to Convex |
| Signed request to Convex | Called by the others | The one place that signs, sends and retries calls to Convex |

## Reliability

**A status change and its notification are saved together.** Both are written in one Convex transaction, so one cannot exist without the other. The `notifications` table is an outbox: a row stays open until n8n reports that the email was sent. A 202 from n8n does not count as delivered.

**Retries do not depend on the failing part.** Each delivery attempt schedules the next one before it starts. If the webhook call crashes, n8n is down, or n8n accepts the event and then dies, the next attempt still happens. After five attempts over about two and a half hours the row becomes `failed`, and an admin can send it again.

**Duplicates are harmless.** Every notification has a unique key: `loan:status` for requests, `loan:day` for reminders. Before sending, n8n claims the notification for ten minutes.

- Two overlapping runs: only one gets the claim.
- The same run repeats a claim because a response got lost: it succeeds.
- A write-back arrives twice: the second changes nothing.

One gap remains. If an email is sent but all three attempts to report it back fail, the claim expires and the email is sent again. For messages between neighbors, a rare duplicate is better than a missing one.

**Failures are visible in several places.**

| What breaks | Where it shows |
| --- | --- |
| Email server | Loan activity, Admin > Automation, failed run in n8n |
| n8n | Admin > Automation, once retries run out |
| Convex | Email to the operator, failed run in n8n |
| The reminder schedule never fires | Admin > Automation warns when the workflow has been silent for 26 hours |

The last one matters because a schedule that does not run raises no error.

## Security decisions

**Access control lives in Convex.** Every client-callable function is built with one of four wrappers that load the user and check the role before the handler runs. The only exception is the public tool list. Ownership is then checked per document, from the verified token and never from an argument. Hiding a button is only a convenience.

**Nobody can become an admin through the app.** New users are always `user`. Roles change only through an internal function that needs deployment access. Admins also cannot act on other people's loans, because the brief does not give them that.

**Requests are signed in both directions** with HMAC-SHA256 and a separate secret per direction, so one leaked key does not open both.

- Timestamps are part of the signature and expire after five minutes.
- Calls to Convex also sign the method and path, so a signature for one endpoint does not work on another.
- Signatures are compared in constant time and checked over the raw body, before parsing.
- Missing, stale and wrong signatures all get the same 401.

**Secrets stay out of the repository.** The exported workflows only reference credentials by ID. The export script refuses to write a file that contains a secret. The n8n server never sees the signing secrets as environment variables: a one-shot container stores them as encrypted credentials and exits.

**Abuse limits.** Each borrow request emails someone, so requests are rate limited per person, including request-and-cancel loops. Profiles need a verified email address, so nobody can point reminders at someone else's inbox.

## Data minimization

| Who | Sees | Does not see |
| --- | --- | --- |
| Visitors | Name and category of available tools | Everything else. A return validator rejects extra fields |
| Members | Listings, "Priya S.", booked dates | Email addresses, full surnames, who booked |
| The two parties of an approved loan | Each other's email address, until the tool is returned | |
| Admins | All loans and members | Email addresses |
| n8n | Recipient's first name and email, tool name, dates, and for request emails "Ben B." as the other party | User IDs, descriptions, roles |

Error messages from mail servers often quote addresses, so addresses are removed before errors are stored. n8n deletes its execution logs after three days.

## Decisions where the brief was open

- **Only the lender marks a loan as returned.** Otherwise a borrower could silence their own reminders.
- **Approving a request declines overlapping ones,** and those borrowers are told right away.
- **An overdue tool stays unavailable** until it is returned, whatever its end date says.
- **Contact details unlock on approval,** because people have to arrange the hand-over somehow.
- **Deleting a listing hides it,** so past loans keep their history. Owners cannot delete a tool with an active or upcoming loan. Admins can remove any listing, and a running loan stays open until the tool is back.
- **One neighborhood, one time zone.** It is UTC by default. Change `NEIGHBORHOOD_TIME_ZONE` in `convex/lib/dates.ts` and `GENERIC_TIMEZONE` in `docker-compose.yml` together.
