export type BiomeKey = "default" | "forest" | "savanna" | "coastal";

export interface BiomeMeta {
  label: string;
  subtitle: string;
  badgeClass: string;
}

const COASTAL_HABITATS = new Set([
  "Terumbu Karang dan Laut",
  "Pesisir dan Pantai",
  "Rawa dan Air Tawar",
]);

const FOREST_HABITATS = new Set(["Hutan Hujan Tropis", "Hutan Montane", "Mangrove"]);

export const BIOME_META: Record<BiomeKey, BiomeMeta> = {
  default: {
    label: "Nusantara Pesisir",
    subtitle: "Jelajahi ragam flora dan fauna dari Sabang sampai Merauke.",
    badgeClass: "border-coastal-500/40 bg-coastal-100 text-coastal-800",
  },
  forest: {
    label: "Rimba Flora",
    subtitle: "Nuansa rimba tropis yang teduh untuk menjelajahi dunia tumbuhan.",
    badgeClass: "border-coastal-600/40 bg-coastal-100 text-coastal-800",
  },
  savanna: {
    label: "Sabana Fauna",
    subtitle: "Nuansa sabana hangat tempat satwa liar Nusantara berpetualang.",
    badgeClass: "border-warn-300 bg-warn-100 text-bark-700",
  },
  coastal: {
    label: "Pesisir & Terumbu",
    subtitle: "Nuansa laut jernih dan pantai tropis untuk spesies perairan.",
    badgeClass: "border-coastal-500/40 bg-[#d7f0eb] text-coastal-800",
  },
};

/**
 * Menentukan tema latar adaptif dari filter/metadata spesies.
 * Habitat spesifik diprioritaskan agar anak merasakan suasana ekosistemnya.
 */
export function resolveBiome(kingdom?: string | null, habitat?: string | null): BiomeKey {
  const h = habitat?.trim() ?? "";
  if (COASTAL_HABITATS.has(h)) return "coastal";
  if (h === "Sabana") return "savanna";
  if (FOREST_HABITATS.has(h)) return "forest";

  const k = kingdom?.trim() ?? "";
  if (k === "Plantae") return "forest";
  if (k === "Animalia") return "savanna";

  return "default";
}
