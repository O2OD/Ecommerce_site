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
          DEFAULT: "#0F766E",
          hover: "#115E59",
          soft: "#E6F4F1",
          dark: "#134E4A",
        },
        accent: {
          DEFAULT: "#D97706",
          soft: "#FEF3C7",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          muted: "#EFF2F0",
          subtle: "#F6F7F5",
        },
      },
    },
  },
  plugins: [],
};

export default config;
