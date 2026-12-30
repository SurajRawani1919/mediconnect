/** Pack colours by category, used by the 3D models and by the tint behind each catalogue picture. */
export const PACK_COLORS: Record<string, [string, string]> = {
  "Pain relief": ["#d8412f", "#ffd9c7"], Antibiotic: ["#157a52", "#f3c64b"], Allergy: ["#2f6fb7", "#cfe4f7"], Diabetes: ["#c9790f", "#ffe3ad"],
  Heart: ["#b3223f", "#f7c4cd"], Digestive: ["#0f7c86", "#c4ecec"], Vitamins: ["#e08a1a", "#fff0c9"], Respiratory: ["#3558c9", "#d5e0ff"], "Skin and eye": ["#a3236b", "#f8cde3"],
};
export const packOf = (m: { name: string; generic_name: string; form: string; category: string }) => {
  const [color, accent] = PACK_COLORS[m.category] ?? ["#157a52", "#d9f2e4"];
  return { name: m.name, generic: m.generic_name, form: m.form, color, accent };
};
const pictures = import.meta.glob<string>("../assets/medicines/*.webp", { eager: true, import: "default" });
/** Medicines a user adds later have no picture, so callers must handle undefined. */
export const pictureOf = (id: number): string | undefined => pictures[`../assets/medicines/${id}.webp`];
