# LendLoop

[![CI](https://github.com/JaskiratAnand/lendloop/actions/workflows/ci.yml/badge.svg)](https://github.com/JaskiratAnand/lendloop/actions/workflows/ci.yml)

**Borrow what you need. Lend what you don't.**

LendLoop is a tool-lending board for a neighborhood. List the drill you use twice a year, and borrow a tent for the one weekend you need it. Lenders approve or decline each request, people get an email when something changes, and late borrowers get a daily reminder.

Built with Next.js, Clerk, Convex, n8n, ui-sdk and TypeScript.

![The board. Tools hang on a green wall, and a dark outline marks each one that is out. The panel next to it shows an overdue loan and a request to answer.](docs/images/board.png)

<p>
  <img src="docs/images/borrow.png" width="49%" alt="Borrowing a drill: its details, a calendar with three days picked, and a button to ask the lender for it.">
  <img src="docs/images/loans.png" width="49%" alt="The admin page with all loans. Each one shows its status and the last email that was sent about it.">
</p>

- [Local setup](#local-setup)
- [Test it yourself](#test-it-yourself)
- [Architecture](#architecture)
- [Reliability](#reliability)
- [Security and data minimization](#security-and-data-minimization)
- [Environment variables](#environment-variables)
- [Read more](#read-more)

## Local setup

You need Node.js 24 (24.15 or newer) or 26, [pnpm](https://pnpm.io/installation) 11 or newer, Docker and a free [Clerk](https://dashboard.clerk.com) account. Convex runs on your machine and needs no account.

**1. Prepare Clerk.** Create an application and activate the [Convex integration](https://dashboard.clerk.com/apps/setup/convex). Then open **Sessions** and add these claims to the session token:

```json
{
  "name": "{{user.full_name}}",
  "email": "{{user.primary_email_address}}",
  "email_verified": "{{user.email_verified}}"
}
```

**2. Install and configure.**

```sh
pnpm install
cp .env.example .env.local   # paste your two Clerk keys into this file
pnpm run setup               # creates all the other secrets for you
```

The first time, Convex asks two questions. Press Enter for both, and it runs on your machine without an account. If you are logged in and it offers a cloud deployment, choose a local one, because the cloud cannot reach n8n on your machine.

**3. Start everything.**

```sh
docker compose up -d   # n8n and a test inbox
pnpm run dev           # the app and Convex, Ctrl+C stops both
```

**4. Make yourself at home.** Open http://localhost:3000 and sign in. Then run these in a second terminal, with the email you used:

```sh
pnpm convex run users:setRole '{"email":"you@example.com","role":"admin"}'
pnpm convex run seed:demo '{"borrowerEmail":"you@example.com"}'
```

You are now an admin on a board with six tools, one of which you should have returned two days ago.

## Test it yourself

### Try both sides

The demo neighbors cannot sign in, so nobody answers when you ask for their tools. To see a whole loan, use two accounts, each in its own browser or in a private window. With a Clerk development instance, `you+clerk_test@example.com` works as an address, and its code is always `424242`.

1. **As the lender,** sign in and list a drill under **My listings**.
2. **As the borrower,** sign in, pick the drill from the wall and ask for it for today. The lender's email is in the test inbox at http://localhost:8025.
3. **As the lender,** open **Incoming requests** and choose **Lend it**. Both of you now see each other's email address, and the borrower gets an email.
4. **As the lender,** choose **It's back** once you have it again. The drill is available, the email addresses are gone, and each side can see under the loan which emails were sent.
5. **As the borrower,** ask for it again. This time the lender chooses **Not this time**.

For reminders, use the overdue loan from the demo data, as described next.

### See the emails work

No real email is sent. Everything lands in the test inbox at http://localhost:8025.

- **Ask for a tool.** Its owner gets an email.
- **Get reminded.** Run `pnpm run reminders:run`. Run it again, and you still have only one email.
- **Break it.** Run `docker compose stop mailpit` and ask for another tool. After about 20 seconds, the failed run shows up under **Admin > Automation**. Run `docker compose start mailpit`, and the email arrives on the next retry. If you take the request back before that, the owner only hears that it was cancelled.

### Be the admin

- **Trust a lender.** Under **Admin > Members**, switch on **Trusted Lender** for Marcus. A badge now shows next to his name on his tools.
- **Remove a listing.** Under **Admin > Listings**, remove the stand mixer. It leaves the wall for everyone.
- **Try it without the role.** Your second account has no **Admin** link, and http://localhost:3000/admin shows it no data.

### Send a forged request

Nobody can make n8n send an email, or read who is overdue, without the right signature. Both of these get a `401`:

```sh
curl -i -X POST http://localhost:5678/webhook/borrow-request-notifications \
  -H 'content-type: application/json' -d '{"kind":"request_approved"}'

curl -i http://localhost:3211/automation/overdue-loans
```

### Run the automated tests

`pnpm test` covers access control, booking rules, signatures, retries, duplicates, the UI and the exported workflows. It needs no keys and no running services.

## Architecture

```mermaid
flowchart LR
  Browser -->|sign in| Clerk
  Browser -->|Clerk token| Convex
  Convex -->|signed webhook| n8n
  n8n -->|signed calls| Convex
  n8n --> Email
```

Convex holds the data and every rule. When a request changes, Convex saves an email job along with it and tells n8n. n8n sends the email and reports back. If anything fails on the way, Convex tries again. Once a day, n8n also asks Convex who is overdue.

There are four n8n workflows in [`n8n/workflows/`](n8n/workflows): request notifications, overdue reminders, an error workflow, and a shared one that signs every call to Convex.

## Reliability

- **No email is forgotten.** Convex saves a change and its email job in one transaction. The job stays open until n8n reports that the email was sent. Convex tries up to five times over a little more than two hours, then an admin can send it again.
- **Retries do not send duplicates.** There is one job per loan and event, and one reminder per loan and day. n8n has to claim a job before it sends the email, so two runs cannot both send it. [One rare gap](CONTEXT.md#reliability) remains.
- **Old news is not sent.** If the loan changes while an email waits for a retry, the outdated email is dropped.
- **Failures are visible.** When a run fails, the error workflow emails the operator and lists the run under **Admin > Automation**. That page also warns when the daily reminders have not run for 26 hours, because a schedule that never starts raises no error.

## Security and data minimization

- **Convex checks every action,** not only the UI. Members can change only their own listings, and only a tool's owner can answer requests for it.
- **Convex and n8n sign their messages** to each other, with a different secret for each direction. Old, altered or unsigned messages are rejected.
- **No secrets in the repository.** They live in git-ignored files, Convex and n8n's encrypted credentials.
- **Everyone gets only the data they need,** and so does n8n:

| Who | Sees | Does not see |
| --- | --- | --- |
| Visitors | Name and category of available tools | Everything else. A return validator rejects extra fields |
| Members | Listings, "Priya S.", booked dates | Email addresses, full surnames, who booked |
| The two parties of an approved loan | Each other's email address, until the tool is returned | |
| Admins | All loans and members | Email addresses |
| n8n | Recipient's first name and email, and the tool name. Dates and the other party, as "Ben B.", only for the emails that mention them | User IDs, descriptions, roles |

n8n deletes its execution logs after three days. Error messages from mail servers often quote addresses, so addresses are removed before errors are stored.

## Environment variables

You set the two Clerk keys. `.env.example` already holds the Clerk page settings, and `pnpm run setup` takes care of the rest. You can run it again at any time, because it keeps existing secrets. Stop `pnpm run dev` first.

| Variable | Lives in | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk, public |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk, server only |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `..._SIGN_UP_URL` | `.env.local` | LendLoop's own sign-in and sign-up pages |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`, `..._SIGN_UP_FALLBACK_REDIRECT_URL` | `.env.local` | Where people land after signing in or up |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Written by the Convex CLI |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Whose tokens to trust. Derived from the publishable key |
| `N8N_WEBHOOK_URL` | Convex | Where to send request notifications |
| `CONVEX_TO_N8N_SECRET` | Convex, n8n credential | Signs webhooks |
| `N8N_TO_CONVEX_SECRET` | Convex, n8n credential | Signs calls back to Convex |
| `N8N_ENCRYPTION_KEY` | `n8n/n8n.env` | Encrypts credentials stored in n8n |
| `SMTP_*` | `n8n/credentials.env`, n8n credential | Mailpit by default. Point it at a real provider to send real email |

## Read more

- [CONTEXT.md](CONTEXT.md): code map, loan rules, the reasons behind the design, and all commands
- [docs/production.md](docs/production.md): what I would change before going live
