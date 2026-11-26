/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {},
  },
  safelist: [
    {
      pattern: /^(bg|border|text)-(red|yellow|orange|blue|green|indigo|purple|slate|gray)-(50|100|400|500|600|800|900)$/,
      variants: ['dark', 'hover', 'dark:hover'],
    },
    {
      pattern: /^(bg|border)-(red|yellow|orange|blue|green|indigo|purple|slate|gray)-(800|900)\/(20|30|50)$/,
      variants: ['dark'],
    }
  ],
  plugins: [],
};
