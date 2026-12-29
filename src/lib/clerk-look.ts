import type { ClerkProvider } from "@clerk/nextjs";

type Props = React.ComponentProps<typeof ClerkProvider>;

// Clerk's own rules select on data attributes, so a plain style loses to them.
const visibleEdge = {
  "&[data-variant]": { boxShadow: "0 0 0 1px #75877d" },
  "&[data-variant]:hover": { boxShadow: "0 0 0 1px #14231d" },
  "&[data-variant][data-feedback=error]": { boxShadow: "0 0 0 1px #a62218" },
  "&[data-variant][data-variant]:focus-visible": {
    boxShadow: "0 0 0 2px #14231d",
  },
};

/** Dresses Clerk's forms and menus like the rest of the app. */
export const clerkAppearance: Props["appearance"] = {
  variables: {
    colorPrimary: "#14231d",
    colorForeground: "#14231d",
    colorMutedForeground: "#4d5f56",
    colorDanger: "#a62218",
    colorSuccess: "#17594a",
    colorNeutral: "#14231d",
    colorBackground: "#ffffff",
    fontFamily: "var(--font-archivo), ui-sans-serif, system-ui, sans-serif",
    borderRadius: "0.375rem",
  },
  elements: {
    formFieldInput: visibleEdge,
    otpCodeFieldInput: visibleEdge,
    socialButtonsBlockButton: visibleEdge,
    formButtonPrimary: {
      backgroundColor: "#ffcb2e",
      color: "#14231d",
      fontWeight: 700,
      "&:hover, &:focus, &:active": { backgroundColor: "#ffd95f" },
      "&[data-variant][data-color]": { boxShadow: "none" },
      "&[data-variant][data-color]:focus-visible": {
        boxShadow: "0 0 0 2px #ffffff, 0 0 0 4px #14231d",
      },
    },
  },
};

export const clerkText: Props["localization"] = {
  signIn: {
    start: {
      title: "Sign in to LendLoop",
      subtitle: "Lend and borrow tools with your neighbors.",
    },
  },
  signUp: {
    start: {
      title: "Join LendLoop",
      subtitle: "Borrow what you need. Lend what you don't.",
    },
  },
};
