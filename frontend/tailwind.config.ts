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
        brand: {
          DEFAULT: "#7000FF",
          hover: "#5B00D6",
          soft: "#F2E8FF",
          dark: "#4700A6",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          muted: "#F4F5F5",
          subtle: "#F8F9FA",
        },
      },
    },
  },
  plugins: [],
};

export default config;
