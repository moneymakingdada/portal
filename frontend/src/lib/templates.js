import { useApi } from "./useApi";

/** The built-in template library (industries, categories, wording) and the list of blanks the server refuses to send. */
export function useTemplateLibrary() {
  const { data } = useApi("/templates/library");
  return { industries: data?.industries ?? [], blanks: data?.blanks ?? [], ready: Boolean(data) };
}

function pattern(blanks) {
  if (!blanks.length) return null;
  const escaped = [...blanks].sort((a, b) => b.length - a.length).map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`\\[(${escaped.join("|")})\\]`, "g");
}

/** Blank names (without brackets) still in `text`, in order of first use. */
export function findBlanks(text, blanks) {
  const re = pattern(blanks);
  if (!re) return [];
  return [...new Set([...(text || "").matchAll(re)].map((m) => m[1]))];
}

/** Splits text into plain and blank pieces so a blank can be highlighted: [{ text, blank }]. */
export function splitBlanks(text, blanks) {
  const re = pattern(blanks);
  if (!re) return [{ text, blank: false }];
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), blank: false });
    parts.push({ text: m[0], blank: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), blank: false });
  return parts;
}

/** Fills the tags the form can know about; anything else stays for the server to fill when it sends. */
export function previewBody(body, { customerName = "", businessName = "" } = {}) {
  const first = customerName.trim().split(/\s+/)[0] || "there";
  return body
    .replaceAll("{customer_name}", customerName || "there")
    .replaceAll("{first_name}", first)
    .replaceAll("{business_name}", businessName || "");
}

/** "Restaurants, bakeries and food › Orders" for a template saved from the library, or null. */
export function sourceLabel(source, industries) {
  if (!source) return null;
  const [industryId, categoryId] = source.split(".");
  const industry = industries.find((i) => i.id === industryId);
  const category = industry?.categories.find((c) => c.id === categoryId);
  return industry && category ? `${industry.name} › ${category.name}` : null;
}
