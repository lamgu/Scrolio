import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "primary-indigo": "#6258D9",
        "primary-indigo-dark": "#4F46BA",
        "secondary-coral": "#FF826E",
        "secondary-coral-dark": "#E66A56",
        "warm-cream": "#FFF8EF",
        "mint-accent": "#AEE5CE",
        "mint-dark": "#346856",
        "deep-charcoal": "#29283D",
        "soft-yellow": "#F5D66E",
        "pure-white": "#FFFFFF",
        "light-gray": "#F7F7FA",
        "border-gray": "#EAEAF0",
        "primary-soft": "#F3EEFF",
        "secondary-soft": "#FFEDEA",
        "tertiary-soft": "#E6FAF1",
        "warning-soft": "#FFF6D9",
        "muted-ink": "#5F5D6C",
        "subtle-ink": "#787585",
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "12px",
        md: "16px",
        lg: "20px",
        xl: "28px",
      },
      fontFamily: {
        display: ["var(--font-nunito)", "Nunito", "sans-serif"],
        headline: ["var(--font-nunito)", "Nunito", "sans-serif"],
        body: ["var(--font-inter)", "Inter", "sans-serif"],
        mono: ["var(--font-red-hat-mono)", "Red Hat Mono", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(41, 40, 61, 0.04), 0 4px 12px rgba(41, 40, 61, 0.03)",
        soft: "0 2px 8px rgba(41, 40, 61, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
