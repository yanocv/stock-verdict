import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must know the theme's own scales (globals.css): otherwise
 * `text-body` looks like a text colour and removes `text-primary-foreground`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["display", "score", "title", "heading", "subheading", "body", "note", "caption", "label"],
      shadow: ["card", "popover", "dialog"],
      spacing: ["control-l", "control-m", "control-s", "input", "header", "header-mobile", "page", "page-mobile"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
