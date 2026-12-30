# Context

How LendLoop works inside, and why it was built this way. To run the project, start with the [README](README.md).

- [Where things are](#where-things-are)
- [Loan rules](#loan-rules)
- [Automation](#automation)
- [Reliability](#reliability)
- [Security](#security)
- [Interface](#interface)
- [Who sees what](#who-sees-what)
- [Working on the project](#working-on-the-project)

## Where things are

| Path | Contents |
| --- | --- |
| `convex/lib/loanRules.ts` | The lending rules as pure functions. Mutations enforce them, and the UI uses the same ones to decide which buttons to show |
| `convex/lib/bookings.ts` | Reads the approved loans of a tool. The wall, the calendar and the mutations all use it, so they cannot disagree about what is free |
| `convex/lib/functions.ts` | `userQuery`, `userMutation`, `adminQuery`, `adminMutation`: authentication and role checks |
| `convex/tools.ts`, `loans.ts`, `users.ts` | What the app can do |
| `convex/notifications.ts` | The outbox: queueing, signing, retries, claims, results |
| `convex/reminders.ts` | Which loans are overdue, and one reminder per loan per day |
| `convex/http.ts` | The endpoints n8n calls, all behind signature checks |
| `n8n/workflows/` | Four exported workflows |
| `src/app/` | Next.js pages, kept thin. `globals.css` holds the theme |
| `src/components/wall/` | The wall: every tool, the filters, and the public page |
| `src/components/bench/` | The bench: the picked tool, requests, loans and listings |
| `src/components/admin/`, `ui/` | The admin page, and the shared controls |
| `src/lib/use-wall.ts` | The tools on the wall, a page at a time, and the one that was picked |
| `src/lib/use-board-url.ts` | What is open on the board. The URL holds it, so there is no other state to keep in step |
| `src/test/` | The stand-in for Convex that the UI tests use |

## Loan rules

These are decisions the brief left open.

- **Only the lender marks a loan as returned.** Otherwise a borrower could silence their own reminders.
- **Approving a request declines overlapping ones,** and those borrowers are told right away.
- **An overdue tool stays unavailable** until it is returned, whatever its end date says.
- **A late borrower can cost the next one their days.** That next loan gets no reminders and does not count as late while the tool is out. The lender can cancel it as never handed over, also after the tool is back, because the loan keeps the day it came back. Borrowers cannot do this themselves. If the tool comes back with days to spare, the loan goes on as usual. If it comes back too late, the loan no longer reserves the tool.
- **Loans last up to 30 days** and can start up to 180 days ahead.
- **Contact details unlock on approval,** because people have to arrange the hand-over somehow.
- **Deleting a listing hides it,** so past loans keep their history. Owners cannot delete a tool with an active or upcoming loan. Admins can remove any listing, and a running loan stays open until the tool is back.
- **One neighborhood, one time zone.** It is UTC by default. Change `NEIGHBORHOOD_TIME_ZONE` in `convex/lib/dates.ts` and `GENERIC_TIMEZONE` in `docker-compose.yml` together.

## Automation

| Workflow | Trigger | Does |
| --- | --- | --- |
| Borrow request notifications | Webhook from Convex | Verify signature, respond 202, claim, email, report result |
| Overdue reminders | Daily at 09:00, with a catch-up at 12:00 | Fetch overdue loans, then claim, email and report them one at a time |
| Automation errors | Any failed run of the two above | Email the operator and report to Convex |
| Signed request to Convex | Called by the others | The one place that signs, sends and retries calls to Convex |

## Reliability

**A status change and its notification are saved together.** Both are written in one Convex transaction, so one cannot exist without the other. The `notifications` table is an outbox: a row stays open until n8n reports that the email was sent. A 202 from n8n does not count as delivered.

**Retries do not depend on the failing part.** Each delivery attempt schedules the next one before it starts. If the webhook call crashes, n8n is down, or n8n accepts the event and then dies, the next attempt still happens. After five attempts, a little over two hours in all, the row becomes `failed` and an admin can send it again.

**Old news is not sent.** Every email announces a status of the loan. When the loan changes, emails about the old status that have not gone out become `superseded`: they are not retried, n8n cannot claim them, and admins cannot send them again. The loan's activity says why. n8n's claim checks once more, right before the email goes out. An email that n8n has already handed to the mail server cannot be called back.

**Duplicates are harmless.** Every notification has a unique key: `loan:status` for requests, `loan:day` for reminders. Before sending, n8n claims the notification for ten minutes.

- Two overlapping runs: only one gets the claim.
- The same run repeats a claim because a response got lost: it succeeds.
- A write-back arrives twice: the second changes nothing.
- An address is rejected: only that reminder is retried. n8n repeats a step for all of its items, so reminders go through one loan at a time.

One gap remains. If an email is sent but all three attempts to report it back fail, the claim expires and that one email is sent again. A reminder run stops there, and the next run does the rest. For messages between neighbors, a rare duplicate is better than a missing one.

**Failures are visible.**

| What breaks | Where it shows |
| --- | --- |
| Email server | Loan activity, Admin > Automation, failed run in n8n |
| n8n | Admin > Automation, once retries run out |
| Convex | Email to the operator, failed run in n8n |
| The reminder schedule never fires | Admin > Automation warns when the workflow has been silent for 26 hours |

The last one matters because a schedule that does not run raises no error.

A failed reminder leaves the admin page once a later one is sent or the loan is over. If the later one fails too, that one takes its place. The loan keeps them all in its history. Requests to the n8n webhook without a valid signature are refused and raise no alarm, so strangers cannot fill the page or the operator's inbox.

## Security

**Access control lives in Convex.** Every client-callable function is built with one of four wrappers that load the user and check the role before the handler runs. There are two exceptions: the public tool list, and the function that creates the profile after sign-in. Ownership is then checked per document, from the verified token and never from an argument. Hiding a button is only a convenience. The public list takes no date, so a visitor cannot ask it about other days and find out when a tool is booked.

**Nobody can become an admin through the app.** New users are always `user`. Roles change only through an internal function that needs deployment access. Admins also cannot act on other people's loans, because the brief does not give them that.

**Requests are signed in both directions** with HMAC-SHA256 and a separate secret per direction, so one leaked key does not open both.

- Timestamps are part of the signature and expire after five minutes.
- Calls to Convex also sign the method and path, so a signature for one endpoint does not work on another.
- Signatures are compared in constant time and checked over the raw body, before parsing.
- Missing, stale and wrong signatures all get the same 401.

**Secrets stay out of the repository.** The exported workflows only reference credentials by ID. The export script refuses to write a file that contains a secret. The n8n server never sees the signing secrets as environment variables: a one-shot container stores them as encrypted credentials and exits.

**Abuse is limited.** Each borrow request emails someone, so requests are rate limited per person, including request-and-cancel loops. Every call from a signed-in person needs a verified email address, so nobody can point reminders at someone else's inbox, and a session that loses its verification loses access. A token that does not say whether the address is verified is refused too.

## Interface

**The app looks like a workshop.** The tools hang on a green pegboard. When one is out, only its painted outline is left, as on a real tool wall. What is going on lies on the bench next to it: requests to answer, loans and your own listings. On a large screen the bench can be closed, which gives the wall the whole width. A button in the header brings it back and counts what waits for an answer or a return. On a phone the bench is a panel at the bottom that opens over the wall.

**The state of a tool never depends on color or shape alone.** The words under it say whose it is or when it is back.

**Drawings come from the name.** "Bosch hammer drill" gets a drill. If no word matches, the category decides. Nobody has to upload a photo, and the public page gives nothing else away.

**Things move to show where they went.** A picked tool flies from the wall to the bench and back. Tools slide together when a filter changes, and rows glide to their new list. These are React view transitions of at most 0.42 seconds. Changes made by neighbors animate the same way. With reduced motion turned on in the system, nothing moves.

- **The URL holds the picked tool, the open view, the filters and whether the bench is closed,** so they survive a reload and can be shared as a link.
- **Every action on a loan asks first,** right where the button was, and says what will happen: who sees whose email address, and who will be told no.
- **Errors stay where they happened,** and nothing that was typed or picked is lost.
- **Booked days cannot be picked.** The calendar uses the same rules as the server, and the server still decides.
- **The months of the calendar scroll sideways,** by swipe, by button, or along with the keyboard focus. ui-sdk draws the days and picks the range. The scrolling is the browser's own, because ui-sdk's carousel keeps the arrow keys out of months that are out of sight.
- **The keyboard focus follows the action.** It moves to what opened, and back to where it came from.

**Interactive parts come from [ui-sdk](https://ui-sdk.dev).** It handles keyboard, focus and screen readers for the dialogs, calendar, selects, tabs and messages. The wrappers in `src/components/ui/` give them LendLoop's look. The version is pinned because ui-sdk is still in beta.

## Who sees what

| Who | Sees | Does not see |
| --- | --- | --- |
| Visitors | Name and category of available tools | Everything else. A return validator rejects extra fields |
| Members | Listings, "Priya S.", booked dates | Email addresses, full surnames, who booked |
| The two parties of an approved loan | Each other's email address, until the tool is returned | |
| Admins | All loans and members | Email addresses |
| n8n | Recipient's first name and email, and the tool name. Dates and the other party, as "Ben B.", only for the emails that mention them | User IDs, descriptions, roles |

Error messages from mail servers often quote addresses, so addresses are removed before errors are stored. n8n deletes its execution logs after three days.

## Working on the project

| Command | Does |
| --- | --- |
| `pnpm run dev` | Runs the app and Convex together. If one stops, so does the other. `pnpm run dev:app` and `pnpm run dev:convex` run them apart |
| `pnpm test` | Backend: access control, booking rules, signatures, who gets which email, retries and idempotency. UI: the public page, the wall and its filters, requesting, lending, listing and admin tasks. n8n: the exported workflows are active, scheduled, report their failures and send reminders one at a time |
| `pnpm run typecheck` | Checks types |
| `pnpm run lint` | Checks the code with oxlint |
| `pnpm run fmt` | Formats the code with oxfmt. `pnpm run fmt:check` only reports |
| `pnpm run build` | Formats and lints the code, then builds the app |
| `pnpm run reminders:run` | Runs the overdue reminder workflow now |
| `pnpm run n8n:export` | Saves workflow edits made in the n8n editor |

- **GitHub runs the checks on every push and pull request,** on Node.js 24. They need no secrets. See `.github/workflows/ci.yml`.
- **Export workflow edits before the next `docker compose up`.** Starting the stack reloads the workflows from the repository and overwrites what is in n8n.
- **The n8n editor** is at http://localhost:5678. It asks you to create a local owner account the first time.
- **An overdue loan comes from the demo data,** because the app refuses to book dates in the past.
- **On Linux,** n8n reaches Convex through `host.docker.internal`. If a firewall blocks traffic from Docker to the host, allow port 3211.
- **Use pnpm only.** `devEngines` in `package.json` sets the exact version, also for CI. pnpm 11 and newer switch to it by themselves, and npm refuses to run.
- **`@types/node` stays on 24,** so the types do not offer Node features that supported versions lack.
