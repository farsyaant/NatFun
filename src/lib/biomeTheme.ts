import { habitats } from "@/config/appConfig";

export type HabitatName = (typeof habitats)[number];

export type BiomeKey =
  | "default"
  | "forest"
  | "coastal"
  | "rainforest"
  | "montane"
  | "mangrove"
  | "savanna"
  | "freshwater"
  | "coast"
  | "reef";

export interface BiomeMeta {
  label: string;
  subtitle: string;
  badgeClass: string;
  cardClass: string;
  headerBandClass: string;
  panelClass: string;
  tagClass: string;
  accentTextClass: string;
  buttonClass: string;
}

export interface HabitatProfile {
  habitat: HabitatName;
  zone: string;
  climate: string;
  summary: string;
  floraRole: string;
  faunaRole: string;
  features: readonly string[];
}

export interface SpeciesHabitatInput {
  habitat?: string | null;
  localName?: string | null;
  scientificName?: string | null;
  kingdom?: string | null;
  taxonClass?: string | null;
  family?: string | null;
  province?: string | null;
  source?: "official" | "community" | string | null;
}

export interface HabitatResolution {
  habitat: HabitatName;
  inferred: boolean;
  reason: string | null;
}

const HABITAT_TO_BIOME: Record<HabitatName, BiomeKey> = {
  "Hutan Hujan Tropis": "rainforest",
  "Hutan Montane": "montane",
  Mangrove: "mangrove",
  "Terumbu Karang dan Laut": "reef",
  Sabana: "savanna",
  "Rawa dan Air Tawar": "freshwater",
  "Pesisir dan Pantai": "coast",
};

const CANONICAL_BY_LOWER = new Map<string, HabitatName>(
  habitats.map((h) => [h.toLowerCase(), h]),
);

const HABITAT_SYNONYMS: ReadonlyArray<[RegExp, HabitatName]> = [
  [/terumbu|karang|laut|samudra|pelagis|marin/, "Terumbu Karang dan Laut"],
  [/pesisir|pantai|pasir|littoral/, "Pesisir dan Pantai"],
  [/mangrove|bakau|payau/, "Mangrove"],
  [/rawa|gambut|air tawar|sungai|danau/, "Rawa dan Air Tawar"],
  [/montane|pegunungan|gunung|subalpin|alpin/, "Hutan Montane"],
  [/sabana|savanna|padang rumput|stepa/, "Sabana"],
  [/hutan hujan|rimba|rainforest|dataran rendah/, "Hutan Hujan Tropis"],
];

/** Koreksi metadata katalog resmi lama sebelum Pod di-seed ulang dengan seed-data.json terbaru. */
const OFFICIAL_SEED_HABITAT_FIXES: ReadonlyArray<{
  match: RegExp;
  staleHabitat: HabitatName;
  corrected: HabitatName;
}> = [
  { match: /leucopsar rothschildi|jalak bali/i, staleHabitat: "Mangrove", corrected: "Sabana" },
  { match: /coelogyne pandurata|anggrek hitam kalimantan/i, staleHabitat: "Mangrove", corrected: "Hutan Hujan Tropis" },
  { match: /nepenthes sumatrana|kantong semar sumatera/i, staleHabitat: "Rawa dan Air Tawar", corrected: "Hutan Hujan Tropis" },
];

export const BIOME_META: Record<BiomeKey, BiomeMeta> = {
  default: {
    label: "Nusantara Pesisir",
    subtitle: "Jelajahi ragam flora dan fauna dari Sabang sampai Merauke.",
    badgeClass: "border-coastal-500/50 bg-coastal-100 text-coastal-800",
    cardClass: "border-border bg-surface group-hover:border-coastal-500",
    headerBandClass: "border-border bg-coastal-50 text-coastal-800",
    panelClass: "border-border bg-surface",
    tagClass: "border-coastal-500/40 bg-coastal-50 text-coastal-800",
    accentTextClass: "text-coastal-700",
    buttonClass: "bg-coastal-600 text-white hover:bg-coastal-700",
  },
  forest: {
    label: "Rimba Nusantara",
    subtitle: "Nuansa rimba tropis teduh untuk menjelajahi spesies darat Nusantara.",
    badgeClass: "border-[#63b382] bg-[#d6f0df] text-[#124227]",
    cardClass: "border-[#7ec498] bg-[#eff8f2] group-hover:border-[#1f5c3a]",
    headerBandClass: "border-[#8ecba5] bg-[#dcefe2] text-[#124227]",
    panelClass: "border-[#7ec498] bg-[#f3faf5]",
    tagClass: "border-[#7ec498] bg-[#e1f4e7] text-[#14472b]",
    accentTextClass: "text-[#1b5234]",
    buttonClass: "bg-[#22593b] text-white hover:bg-[#19462d]",
  },
  rainforest: {
    label: "Hutan Hujan Tropis",
    subtitle: "Kanopi zamrud lembap rumah bagi beragam flora dan fauna hujan tropis.",
    badgeClass: "border-[#54a874] bg-[#d2eedb] text-[#103f24]",
    cardClass: "border-[#74bd90] bg-[#eef8f1] group-hover:border-[#1c5936]",
    headerBandClass: "border-[#7dc497] bg-[#d6eedf] text-[#103f24]",
    panelClass: "border-[#74bd90] bg-[#f2faf4]",
    tagClass: "border-[#7ec497] bg-[#ddf3e5] text-[#124528]",
    accentTextClass: "text-[#195032]",
    buttonClass: "bg-[#1f5939] text-white hover:bg-[#16442b]",
  },
  montane: {
    label: "Hutan Montane",
    subtitle: "Lereng pegunungan tinggi berkabut dengan vegetasi khas dan satwa tangguh.",
    badgeClass: "border-[#7399ba] bg-[#dbe8f4] text-[#18334a]",
    cardClass: "border-[#88aac9] bg-[#eef4fa] group-hover:border-[#294d6e]",
    headerBandClass: "border-[#91b1ce] bg-[#dde9f4] text-[#18334a]",
    panelClass: "border-[#88aac9] bg-[#f3f7fb]",
    tagClass: "border-[#9ab7d1] bg-[#e3edf6] text-[#1c3952]",
    accentTextClass: "text-[#224563]",
    buttonClass: "bg-[#2a4e6e] text-white hover:bg-[#1f3c57]",
  },
  mangrove: {
    label: "Hutan Mangrove",
    subtitle: "Zona pasang surut berakar tunjang yang menopang kehidupan darat dan perairan.",
    badgeClass: "border-[#5da997] bg-[#d2ece5] text-[#104137]",
    cardClass: "border-[#7db8a8] bg-[#edf7f4] group-hover:border-[#1c594c]",
    headerBandClass: "border-[#b59d7e] bg-[#e6ebe4] text-[#1b463b]",
    panelClass: "border-[#7db8a8] bg-[#f2f9f6]",
    tagClass: "border-[#c4ab89] bg-[#f4ece0] text-[#523819]",
    accentTextClass: "text-[#174d41]",
    buttonClass: "bg-[#1d594c] text-white hover:bg-[#144439]",
  },
  savanna: {
    label: "Sabana Nusantara",
    subtitle: "Padang terbuka keemasan tempat satwa dan tumbuhan tahan kering Nusantara hidup.",
    badgeClass: "border-[#d89c3b] bg-[#fce7b8] text-[#573004]",
    cardClass: "border-[#deb25d] bg-[#fdf6e4] group-hover:border-[#854a06]",
    headerBandClass: "border-[#dfb460] bg-[#fbeac2] text-[#573004]",
    panelClass: "border-[#deb25d] bg-[#fef9ec]",
    tagClass: "border-[#deb25d] bg-[#fdf0ce] text-[#613605]",
    accentTextClass: "text-[#733f06]",
    buttonClass: "bg-[#874c08] text-white hover:bg-[#6b3b05]",
  },
  freshwater: {
    label: "Rawa & Air Tawar",
    subtitle: "Sungai, danau, dan rawa gambut yang menghidupi flora serta fauna air tawar.",
    badgeClass: "border-[#67ab8c] bg-[#d6eee2] text-[#134232]",
    cardClass: "border-[#84bda1] bg-[#eff8f3] group-hover:border-[#1f5942]",
    headerBandClass: "border-[#9bc4b1] bg-[#dceddf] text-[#134232]",
    panelClass: "border-[#84bda1] bg-[#f3faf6]",
    tagClass: "border-[#d99fb0] bg-[#fcebf0] text-[#751d38]",
    accentTextClass: "text-[#1b4f3a]",
    buttonClass: "bg-[#215c45] text-white hover:bg-[#174634]",
  },
  coast: {
    label: "Pesisir & Pantai",
    subtitle: "Hamparan pasir hangat, angin laut, dan kehidupan zona pertemuan darat-samudra.",
    badgeClass: "border-[#67aec4] bg-[#d7eff6] text-[#113f4d]",
    cardClass: "border-[#85c0d3] bg-[#f2f9fb] group-hover:border-[#125a6e]",
    headerBandClass: "border-[#d8be8e] bg-[#eef5f6] text-[#113f4d]",
    panelClass: "border-[#85c0d3] bg-[#f5fafb]",
    tagClass: "border-[#d9be8c] bg-[#fbf1da] text-[#5c3e12]",
    accentTextClass: "text-[#115061]",
    buttonClass: "bg-[#135c6e] text-white hover:bg-[#0c4654]",
  },
  reef: {
    label: "Terumbu Karang & Laut",
    subtitle: "Perairan tropis biru jernih dengan terumbu karang hidup dan satwa samudra.",
    badgeClass: "border-[#4ab0c7] bg-[#cbeefa] text-[#093c4a]",
    cardClass: "border-[#66bed3] bg-[#eaf7fc] group-hover:border-[#0a5469]",
    headerBandClass: "border-[#6ac1d6] bg-[#cfeff8] text-[#093c4a]",
    panelClass: "border-[#66bed3] bg-[#eff9fc]",
    tagClass: "border-[#e5a299] bg-[#fde9e5] text-[#782218]",
    accentTextClass: "text-[#0b4b5c]",
    buttonClass: "bg-[#0c5669] text-white hover:bg-[#084252]",
  },
  coastal: {
    label: "Pesisir & Terumbu",
    subtitle: "Nuansa laut jernih dan pantai tropis untuk spesies pesisir dan perairan.",
    badgeClass: "border-[#4ab0c7] bg-[#cbeefa] text-[#093c4a]",
    cardClass: "border-[#66bed3] bg-[#eaf7fc] group-hover:border-[#0a5469]",
    headerBandClass: "border-[#6ac1d6] bg-[#cfeff8] text-[#093c4a]",
    panelClass: "border-[#66bed3] bg-[#eff9fc]",
    tagClass: "border-[#e5a299] bg-[#fde9e5] text-[#782218]",
    accentTextClass: "text-[#0b4b5c]",
    buttonClass: "bg-[#0c5669] text-white hover:bg-[#084252]",
  },
};

export const HABITAT_PROFILES: Record<HabitatName, HabitatProfile> = {
  "Hutan Hujan Tropis": {
    habitat: "Hutan Hujan Tropis",
    zone: "Dataran rendah hingga perbukitan (0–1.000 mdpl)",
    climate: "Lembap sepanjang tahun dengan kanopi berlapis dan sinar matahari tersaring",
    summary:
      "Ekosistem hutan paling kaya keanekaragaman hayati di Nusantara, membentang dari Sumatera, Kalimantan, Sulawesi hingga Papua.",
    floraRole: "Membentuk kanopi bertingkat, tumbuhan epifit, liana, dan penghasil bunga hutan langka.",
    faunaRole: "Menjelajahi lantai hutan lembap hingga tajuk pohon sebagai pemencar biji, penyerbuk, dan pemangsa puncak.",
    features: ["Kanopi rimba bertingkat", "Kelembapan & curah hujan tinggi", "Serasah hutan kaya hara"],
  },
  "Hutan Montane": {
    habitat: "Hutan Montane",
    zone: "Lereng & punggung pegunungan (1.000–3.000+ mdpl)",
    climate: "Udara sejuk berkabut, angin gunung, dan sinar UV tinggi di puncak terbuka",
    summary:
      "Hutan pegunungan Indonesia yang berlumut dan berkabut di bagian atas, menjadi benteng alami bagi spesies endemik dataran tinggi.",
    floraRole: "Beradaptasi pada suhu dingin dengan daun tebal, kantong penangkap serangga, atau bunga abadi pegunungan.",
    faunaRole: "Bertahan di medan curam dan suhu rendah sebagai penjelajah tajuk gunung dan pemangsa udara.",
    features: ["Kabut gunung rutin", "Suhu sejuk & lembap", "Vegetasi lumut & pakis tinggi"],
  },
  Mangrove: {
    habitat: "Mangrove",
    zone: "Muara & zona pasang surut antara darat dan laut",
    climate: "Air payau dinamis, lumpur kaya organik, dan pasang surut harian",
    summary:
      "Hutan bakau pelindung garis pantai dari abrasi sekaligus daerah asuhan penting bagi ikan, burung, kelelawar, dan primata pesisir.",
    floraRole: "Mengembangkan akar tunjang atau akar napas untuk bertahan di lumpur asin yang minim oksigen.",
    faunaRole: "Mencari makan saat surut dan bertengger di kanopi bakau sebagai penyerbuk malam maupun pemakan krustasea.",
    features: ["Akar tunjang air payau", "Siklus pasang surut", "Penahan alami ombak pesisir"],
  },
  "Terumbu Karang dan Laut": {
    habitat: "Terumbu Karang dan Laut",
    zone: "Perairan laut dangkal hingga terumbu tropis jernih",
    climate: "Sinar matahari menembus air hangat berarus sedang dan salinitas laut stabil",
    summary:
      "Indonesia berada di jantung Segitiga Terumbu Karang dunia yang menampung ribuan jenis ikan karang, reptil laut, dan mamalia perairan.",
    floraRole: "Padang lamun dan alga bentik memproduksi oksigen serta menjadi padang makan penyu dan dugong.",
    faunaRole: "Menjaga keseimbangan rantai makanan terumbu dari pemakan spons hingga predator karang.",
    features: ["Air laut hangat & jernih", "Struktur karang bercabang", "Arus laut pembawa nutrien"],
  },
  Sabana: {
    habitat: "Sabana",
    zone: "Padang rumput terbuka & hutan musim kering",
    climate: "Cahaya matahari melimpah dengan musim kemarau panjang dan curah hujan musiman",
    summary:
      "Bentang alam terbuka berumput emas dan pepohonan akasia yang khas di Nusa Tenggara, Jawa bagian timur, dan sebagian Bali.",
    floraRole: "Menghemat air dengan daun kecil, kulit kayu beraroma, atau tajuk palem tahan terik.",
    faunaRole: "Berkelana dan berburu di padang terbuka maupun beristirahat di bawah keteduhan pohon jarang.",
    features: ["Rumput ilalang keemasan", "Pohon akasia & lontar jarang", "Paparan matahari cerah"],
  },
  "Rawa dan Air Tawar": {
    habitat: "Rawa dan Air Tawar",
    zone: "Sungai besar, danau pedalaman, rawa gambut, & dataran banjir",
    climate: "Genangan air tawar kaya bahan organik dan fluktuasi muka air musiman",
    summary:
      "Ekosistem perairan darat seperti rawa gambut Kalimantan dan sungai Sumatera yang menjadi rumah spesies air tawar unik.",
    floraRole: "Tahan genangan berkepanjangan dengan batang tahan lapuk atau perangkap nutrien tambahan.",
    faunaRole: "Berenang, berburu, dan bersarang di tepian sungai berarus tenang serta perairan bervegetasi rapat.",
    features: ["Air tawar tenang & gambut", "Tepian gelagah & teratai", "Fluktuasi banjir musiman"],
  },
  "Pesisir dan Pantai": {
    habitat: "Pesisir dan Pantai",
    zone: "Garis pantai berpasir, bukit pasir pesisir, & hutan pantai",
    climate: "Angin laut kencang, uap garam, dan panas matahari di hamparan pasir terbuka",
    summary:
      "Zona peralihan antara laut dan daratan tempat tumbuhan penahan angin tumbuh dan burung serta penyu bertelur di pasir hangat.",
    floraRole: "Menahan hembusan angin laut dan erosi dengan perakaran kuat serta daun jarum/tebal.",
    faunaRole: "Memanfaatkan pasir pantai yang menyerap panas matahari untuk menetaskan telur atau mencari makan di tepi ombak.",
    features: ["Hamparan pasir hangat", "Angin laut & semburan garam", "Vegetasi cemara & palem pantai"],
  },
};

export function normalizeHabitatName(habitat?: string | null): HabitatName | null {
  const raw = habitat?.trim() ?? "";
  if (!raw) return null;
  const exact = CANONICAL_BY_LOWER.get(raw.toLowerCase());
  if (exact) return exact;
  const low = raw.toLowerCase();
  for (const [pattern, target] of HABITAT_SYNONYMS) {
    if (pattern.test(low)) return target;
  }
  return null;
}

export function isCanonicalHabitat(habitat?: string | null): habitat is HabitatName {
  return normalizeHabitatName(habitat) !== null && habitats.includes(habitat?.trim() as HabitatName);
}

/**
 * Menetapkan habitat paling masuk akal secara ekologis ketika entri belum memiliki
 * metadata habitat yang lengkap (atau berasal dari unggahan lama tanpa natfun:habitat).
 */
export function inferReasonableHabitat(species: SpeciesHabitatInput): { habitat: HabitatName; reason: string } {
  const existing = normalizeHabitatName(species.habitat);
  if (existing) {
    return { habitat: existing, reason: `Sesuai dengan metadata habitat "${existing}".` };
  }

  const text = `${species.localName ?? ""} ${species.scientificName ?? ""} ${species.taxonClass ?? ""} ${species.family ?? ""}`
    .toLowerCase()
    .trim();
  const province = (species.province ?? "").toLowerCase();
  const taxonClass = (species.taxonClass ?? "").toLowerCase();
  const family = (species.family ?? "").toLowerCase();
  const kingdom = (species.kingdom ?? "").trim();

  if (/(hiu|penyu sisik|dugong|duyung|carcharhinidae|cheloniidae|karang|lumba|paus)/.test(text)) {
    return { habitat: "Terumbu Karang dan Laut", reason: "Spesies perairan laut atau terumbu karang Nusantara." };
  }
  if (/(maleo|penyu lekang|penyu belimbing|cemara laut|casuarina|kelapa|kepiting pantai|dermochelyidae|megapodiidae)/.test(text)) {
    return { habitat: "Pesisir dan Pantai", reason: "Spesies pesisir yang hidup atau bertelur di pantai berpasir." };
  }
  if (/(mangrove|bakau|bekantan|kalong|pteropus|rhizophor|nasalis)/.test(text)) {
    return { habitat: "Mangrove", reason: "Spesies khas ekosistem bakau dan zona pasang surut air payau." };
  }
  if (
    /(arwana|pesut|buaya|senyulong|orlitia|scleropages|tomistoma|orcaella|melaleuca|terubuk|teratai|ikan air tawar|kura-kura)/.test(
      text,
    ) ||
    taxonClass === "actinopterygii" ||
    family === "osteoglossidae" ||
    family === "geoemydidae"
  ) {
    return { habitat: "Rawa dan Air Tawar", reason: "Spesies perairan tawar, sungai pedalaman, atau rawa gambut." };
  }
  if (
    /(elang|anoa|lutung|edelweiss|anaphalis|rajah|kanguru pohon|dendrolagus|owa|pegung|gunung|montane|hylobatidae)/.test(
      text,
    )
  ) {
    return { habitat: "Hutan Montane", reason: "Spesies dataran tinggi dan lereng pegunungan sejuk." };
  }
  if (
    /(komodo|varanus|banteng|bos javanicus|jalak bali|leucopsar|kakatua|cacatua|cendana|santalum|borassus|lontar|sabana)/.test(
      text,
    )
  ) {
    return { habitat: "Sabana", reason: "Spesies padang terbuka atau hutan musim beriklim hangat." };
  }
  if (taxonClass === "chondrichthyes") {
    return { habitat: "Terumbu Karang dan Laut", reason: "Kelas ikan bertulang rawan yang hidup di perairan laut." };
  }
  if (/(nusa tenggara)/.test(province)) {
    return { habitat: "Sabana", reason: "Wilayah Nusa Tenggara didominasi ekosistem sabana dan hutan kering." };
  }
  if (/(kepulauan riau|kepulauan bangka)/.test(province) && kingdom === "Animalia") {
    return { habitat: "Pesisir dan Pantai", reason: "Wilayah kepulauan pesisir yang kaya zona pantai." };
  }
  if (kingdom === "Plantae") {
    return { habitat: "Hutan Hujan Tropis", reason: "Habitat utama bagi mayoritas tumbuhan tropis Indonesia." };
  }
  return { habitat: "Hutan Hujan Tropis", reason: "Habitat hutan tropis paling representatif untuk fauna Nusantara." };
}

export function resolveEntryHabitat(species: SpeciesHabitatInput): HabitatResolution {
  const canonical = normalizeHabitatName(species.habitat);
  if (canonical) {
    if (species.source === "official") {
      const identity = `${species.localName ?? ""} ${species.scientificName ?? ""}`;
      for (const rule of OFFICIAL_SEED_HABITAT_FIXES) {
        if (canonical === rule.staleHabitat && rule.match.test(identity)) {
          return { habitat: rule.corrected, inferred: false, reason: null };
        }
      }
    }
    return { habitat: canonical, inferred: false, reason: null };
  }
  const inferred = inferReasonableHabitat(species);
  return { habitat: inferred.habitat, inferred: true, reason: inferred.reason };
}

export function getHabitatProfile(habitat?: string | null): HabitatProfile | null {
  const canonical = normalizeHabitatName(habitat);
  return canonical ? HABITAT_PROFILES[canonical] : null;
}

/**
 * Menentukan tema latar & palet UI adaptif dari metadata spesies.
 * Setiap 7 habitat resmi dipetakan 1-to-1 ke temanya sendiri; ketika filter
 * habitat kosong, kingdom memandu ke rimba atau sabana secara netral.
 */
export function resolveBiome(kingdom?: string | null, habitat?: string | null): BiomeKey {
  const canonical = normalizeHabitatName(habitat);
  if (canonical) return HABITAT_TO_BIOME[canonical];

  const k = kingdom?.trim() ?? "";
  if (k === "Plantae") return "forest";
  if (k === "Animalia") return "savanna";

  return "default";
}
