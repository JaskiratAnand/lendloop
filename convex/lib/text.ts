/** Collapses whitespace, so names cannot smuggle newlines into email subjects. */
export function singleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function firstName(fullName: string): string {
  return fullName.split(" ")[0];
}

/** "Priya Sharma" -> "Priya S.": enough to recognise a neighbor, no more. */
export function publicName(fullName: string): string {
  const [first, ...rest] = fullName.split(" ");
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : first;
}

/** Error text comes from SMTP servers and n8n, and often quotes an address. */
export function sanitizeError(message: string): string {
  return singleLine(message)
    .replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[email]")
    .slice(0, 200);
}
