import { clerkMiddleware } from "@clerk/nextjs/server";

// Makes the session available to Server Components. It protects nothing by
// itself: pages call `auth.protect()`, and Convex authorizes every request.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Everything except Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
