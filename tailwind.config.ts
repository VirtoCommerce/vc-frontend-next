import { uiKitPreset } from "./client-app/ui-kit/tailwind-preset.js";
import type { Config } from "tailwindcss";

module.exports = {
  // tw-elements' plugin brings its own `theme.screens`, colours and shadows, and a plugin's theme beats
  // the presets of the config that lists it. Listed in a preset before the kit's, it loses to the kit.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- tw-elements ships no types for its plugin
  presets: [{ plugins: [require("tw-elements/dist/plugin.cjs")] }, uiKitPreset],

  content: [
    "./index.html",
    "./client-app/**/*.{vue,js,ts,jsx,tsx}",
    // Kit component styles live in their own files; utilities named in their `@apply` are generated too.
    "./client-app/ui-kit/components/**/*.scss",
    // Generated GraphQL types (1+ MiB, 25k-char lines) trigger catastrophic backtracking in the
    // Tailwind class extractor regex, adding tens of seconds to every cold dev start and build.
    // Codegen output cannot contain real class names.
    "!./client-app/**/api/graphql/**/types.ts",
    "./node_modules/tw-elements/dist/js/**/*.js",
  ],

  // Section backgrounds come from page builder content as class names
  // (`client-app/plugins/builder-preview/schemas/shared/_sections.json`).
  safelist: ["lg:inline", "bg-additional-50", "bg-neutral-100", "bg-neutral-800"],

  // Only `extend`: a key set directly under `theme` replaces the preset's whole scale. A design-system
  // scale goes into the ui-kit preset (`client-app/ui-kit/tailwind-preset.ts`).
  theme: {
    extend: {
      maxHeight: {
        "screen-60": "60vh",
        "screen-75": "75vh",
      },
      fontFamily: {
        // Named after the font, like `lato`: the generic `body`/`sans` keys are already
        // taken by the tw-elements plugin (Roboto) and lose silently.
        // Noto sits LAST on purpose: it ships its own latin and cyrillic, and leading
        // the stack would pull European text out of it. Slices load by unicode-range.
        geologica: ["Geologica", "Noto Sans JP", "Noto Sans SC", "system-ui", "sans-serif"],
        inter: ["Inter", "Noto Sans JP", "Noto Sans SC", "system-ui", "sans-serif"],
      },
    },
  },
} satisfies Config;
