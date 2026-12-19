import { createCn } from "cn/config";

// Our type scale (app/globals.css) uses names, so teach the merger they're font sizes.
// Without this, cn("text-h2 text-fg") drops text-h2, thinking both are colours.
export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: ["display", "h1", "h2", "h3", "body", "small", "caption"] }] } },
});
