# Review desk

A working prototype of the screen where a person reviews what an AI support agent at a food delivery company can't finish alone.

Live page: https://feliciatiffany.github.io/review-desk/

Each case is in one of three states: needs approval, needs input, or failed. Similar cases are grouped by cause, and the list is ordered by urgency. It is designed for laptop screens. All data is sample data, and reloading the page starts over.

## Run it

```bash
npm install
npm run dev
```

`npm run build` creates a single file, `dist/index.html`.

Built with React, TypeScript, Vite, Tailwind CSS and shadcn/ui.
