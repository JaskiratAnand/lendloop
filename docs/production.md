# What I would change for production

In the order I would do it.

## Before the first real user

- **Hosting.** Next.js on Vercel, Convex on its cloud, and n8n behind TLS with Postgres instead of SQLite. Two addresses change: `N8N_WEBHOOK_URL` in Convex and `baseUrl` in the *Signed request to Convex* workflow. A Clerk production instance replaces the development one.
- **Real email.** A provider with SPF, DKIM and DMARC, plus bounce handling. The notification ID can serve as the provider's idempotency key, which closes the remaining gap where an email could go out twice.
- **Secret rotation.** Keep secrets in a secret manager, and accept the current and the previous key during a rotation so it needs no downtime.
- **Alerts that leave the app.** Admins see a silent reminder workflow only when they look. An external monitor should check the heartbeat and page someone.
- **Account deletion.** A Clerk webhook for deleted and updated users, so names and emails are removed or corrected without waiting for the next sign-in.
- **More checks.** GitHub already runs the tests, lint, type checks and a build. I would add a secret scan and end-to-end tests using Clerk's test tokens, and allow a merge only when all of them pass.

## Soon after

- **Retention.** Delete old notifications, workflow errors and finished loans on a schedule.
- **Admin accountability.** MFA for admins and an audit log of removals, trust changes and role changes.
- **Notification preferences** and an unsubscribe link.
- **Content Security Policy,** and a rate limit in front of the n8n webhook. Forged calls are rejected, but each one still starts a run.

## When it grows

- **Limits.** The wall and the admin lists load in pages. People still see up to 200 open loans and their newest 50 of each finished kind, and a reminder run handles up to 500. That fits one neighborhood.
- **An index for what is available.** "Available now" reads every listing in the category and leaves out what is on loan. With many thousands of listings, I would store the availability of each tool and update it when loans change and at midnight.
- **Several neighborhoods.** Membership, per-neighborhood admins and time zones. This touches every query, so I would do it before the second neighborhood joins and not after.
- **n8n queue mode** with separate workers, once one instance is no longer enough.
