// Prints the credentials the workflows refer to, filled in from the environment.
// The IDs are fixed because the exported workflows reference them.
const required = (name) => {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is missing. Run "pnpm run setup" first.`);
    process.exit(1);
  }
  return value;
};

console.log(
  JSON.stringify([
    {
      id: "lendloopVerifyKey",
      name: "LendLoop: verify Convex webhooks",
      type: "crypto",
      data: { hmacSecret: required("CONVEX_TO_N8N_SECRET") },
    },
    {
      id: "lendloopSigningKey",
      name: "LendLoop: sign requests to Convex",
      type: "crypto",
      data: { hmacSecret: required("N8N_TO_CONVEX_SECRET") },
    },
    {
      id: "lendloopSmtp",
      name: "LendLoop: SMTP",
      type: "smtp",
      data: {
        host: required("SMTP_HOST"),
        port: Number(required("SMTP_PORT")),
        user: process.env.SMTP_USER ?? "",
        password: process.env.SMTP_PASSWORD ?? "",
        secure: process.env.SMTP_SECURE === "true",
      },
    },
  ]),
);
