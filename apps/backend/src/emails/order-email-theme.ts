// Order service emails only: marketing templates retain their own migration path.
export { bgcolor, formatEta, formatMoney, formatPaymentDate, icons, logoUrl } from "./theme"
export type { FulfillmentType } from "./theme"
export const FONT_STACK = "Barlow, Arial, Helvetica, sans-serif"
export const DISPLAY_FONT_STACK = "'Barlow Condensed', 'Arial Narrow', Arial, Helvetica, sans-serif"
export const colors = {
  black: "#0A0A0A", text: "#0A0A0A", cream: "#F4F2ED",
  creamDeep: "#F4F2ED", white: "#F4F2ED", muted: "#6C6863",
  border: "#D8D4CC", yellow: "#C8D050", green: "#347349",
  greenSoft: "#E8EBD4", blue: "#0A0A0A", blueSoft: "#E8EBD4",
}
// Theme classes are emitted with inline light-mode defaults by OrderEmailDesign.
// Outlook web/mobile can expose data-ogsc/data-ogsb instead of the media query.
const darkPairs: Record<string, string> = {
  "surface-paper": "background-color:#191917!important;color:#F4F2ED!important",
  "surface-ink": "background-color:#0A0A0A!important;color:#F4F2ED!important",
  "surface-soft": "background-color:#303529!important;color:#F4F2ED!important",
  "surface-success": "background-color:#347349!important;color:#F4F2ED!important",
  "surface-warning": "background-color:#352521!important;color:#F4F2ED!important",
  "text-ink": "color:#F4F2ED!important",
  "text-muted": "color:#BDB8AF!important",
  "text-light": "color:#F4F2ED!important",
  "text-accent": "color:#C8D050!important",
  "text-success": "color:#C8D050!important",
  "text-warning": "color:#FFB8A8!important",
  "rule": "border-color:#625E56!important",
}
export const DARK_MODE_OVERRIDE_STYLE = `
:root { color-scheme:light dark; supported-color-schemes:light dark; }
@media (prefers-color-scheme: dark) {
${Object.entries(darkPairs).map(([role, style]) => `.order-${role}{${style}}`).join("\n")}
.em-bg-page{background-color:#191917!important;color:#F4F2ED!important;}
}
[data-ogsc] .em-bg-page,[data-ogsb] .em-bg-page{background-color:#191917!important;color:#F4F2ED!important;}
${Object.entries(darkPairs).map(([role, style]) => `[data-ogsc] .order-${role},[data-ogsb] .order-${role}{${style}}`).join("\n")}
`
