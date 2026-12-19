/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Source Sans 3"', "Segoe UI", "sans-serif"],
      },
      colors: {
        ink: "#0F2744",
        tide: "#0F6E6B",
        mist: "#F4F6F8",
        line: "#E2E8F0",
      },
    },
  },
  plugins: [],
};
