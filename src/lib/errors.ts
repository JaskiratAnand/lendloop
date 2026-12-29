import { ConvexError } from "convex/values";

/** Our Convex functions throw `{ code, message }`; anything else is unexpected. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ConvexError) {
    const { message } = error.data as { message?: unknown };
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}
