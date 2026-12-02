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
  panelClass: string;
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

export const BIOME_META: Record<BiomeKey, BiomeMeta> = {
  default: {
    label: "Nusantara Pesisir",
    subtitle: "Jelajahi ragam flora dan fauna dari Sabang sampai Merauke.",
    badgeClass: "border-coastal-500/50 bg-coastal-100 text-coastal-800",
    cardClass: "border-border bg-surface group-hover:border-coastal-500",
    panelClass: "border-border bg-surface",
    accentTextClass: "text-coastal-700",
    buttonClass: "bg-coastal-600 text-white hover:bg-coastal-700",
  },
  forest: {
    label: "Rimba Nusantara",
    subtitle: "Nuansa rimba tropis teduh untuk menjelajahi spesies darat Nusantara.",
    badgeClass: "border-[#8cc8a2] bg-[#d9f0e1] text-[#14472c]",
    cardClass: "border-[#9fd4b1] bg-[#f5fbf7] group-hover:border-[#275d42]",
    panelClass: "border-[#9fd4b1] bg-[#f5fbf7]",
    accentTextClass: "text-[#1d5438]",
    buttonClass: "bg-[#275d42] text-white hover:bg-[#1d4933]",
  },
  rainforest: {
    label: "Hutan Hujan Tropis",
    subtitle: "Kanopi zamrud lembap tempat beragam flora dan fauna hujan tropis hidup.",
    badgeClass: "border-[#7ec498] bg-[#d9f0e1] text-[#14472c]",
    cardClass: "border-[#9fd4b1] bg-[#f5fbf7] group-hover:border-[#275d42]",
    panelClass: "border-[#9fd4b1] bg-[#f5fbf7]",
    accentTextClass: "text-[#1d5438]",
    buttonClass: "bg-[#275d42] text-white hover:bg-[#1d4933]",
  },
  montane: {
    label: "Hutan Montane",
    subtitle: "Lereng pegunungan tinggi berkabut dengan vegetasi khas dan satwa tangguh.",
    badgeClass: "border-[#93b4ce] bg-[#dfe9f2] text-[#1c384f]",
    cardClass: "border-[#abc4d6] bg-[#f6f9fc] group-hover:border-[#2f5370]",
    panelClass: "border-[#abc4d6] bg-[#f6f9fc]",
    accentTextClass: "text-[#264761]",
    buttonClass: "bg-[#2f5370] text-white hover:bg-[#234057]",
  },
  mangrove: {
    label: "Hutan Mangrove",
    subtitle: "Zona pasang surut berakar tunjang yang menopang kehidupan darat dan perairan.",
    badgeClass: "border-[#7ec0b3] bg-[#d6ede7] text-[#13463d]",
    cardClass: "border-[#9acbc0] bg-[#f4faf8] group-hover:border-[#1f5d52]",
    panelClass: "border-[#9acbc0] bg-[#f4faf8]",
    accentTextClass: "text-[#194e45]",
    buttonClass: "bg-[#1f5d52] text-white hover:bg-[#164940]",
  },
  savanna: {
    label: "Sabana Nusantara",
    subtitle: "Padang terbuka hangat tempat satwa dan tumbuhan tahan kering Nusantara hidup.",
    badgeClass: "border-[#e3b868] bg-[#fcedcd] text-[#5c3506]",
    cardClass: "border-[#e5c17d] bg-[#fefaf1] group-hover:border-[#8a4f0a]",
    panelClass: "border-[#e5c17d] bg-[#fefaf1]",
    accentTextClass: "text-[#744108]",
    buttonClass: "bg-[#8a4f0a] text-white hover:bg-[#6e3e07]",
  },
  freshwater: {
    label: "Rawa & Air Tawar",
    subtitle: "Sungai, danau, dan rawa gambut yang menghidupi flora serta fauna air tawar.",
    badgeClass: "border-[#84bdb0] bg-[#d8efe9] text-[#14463b]",
    cardClass: "border-[#9fc8be] bg-[#f5faf8] group-hover:border-[#215b4f]",
    panelClass: "border-[#9fc8be] bg-[#f5faf8]",
    accentTextClass: "text-[#1b4d42]",
    buttonClass: "bg-[#215b4f] text-white hover:bg-[#18473d]",
  },
  coast: {
    label: "Pesisir & Pantai",
    subtitle: "Hamparan pasir pantai, angin laut, dan kehidupan zona perbatasan darat-samudra.",
    badgeClass: "border-[#84c3d3] bg-[#dcf0f5] text-[#134350]",
    cardClass: "border-[#a2cdd8] bg-[#f5fbfc] group-hover:border-[#145e6e]",
    panelClass: "border-[#a2cdd8] bg-[#f5fbfc]",
    accentTextClass: "text-[#12515f]",
    buttonClass: "bg-[#145e6e] text-white hover:bg-[#0e4956]",
  },
  reef: {
    label: "Terumbu Karang & Laut",
    subtitle: "Perairan tropis jernih dengan terumbu karang warna-warni dan penghuni laut.",
    badgeClass: "border-[#6fbfd1] bg-[#d4eff4] text-[#0d424f]",
    cardClass: "border-[#8ecad8] bg-[#f2fafc] group-hover:border-[#0e5a6b]",
    panelClass: "border-[#8ecad8] bg-[#f2fafc]",
    accentTextClass: "text-[#0d4d5c]",
    buttonClass: "bg-[#0e5a6b] text-white hover:bg-[#094553]",
  },
  coastal: {
    label: "Pesisir & Terumbu",
    subtitle: "Nuansa laut jernih dan pantai tropis untuk spesies pesisir dan perairan.",
    badgeClass: "border-[#6fbfd1] bg-[#d4eff4] text-[#0d424f]",
    cardClass: "border-[#8ecad8] bg-[#f2fafc] group-hover:border-[#0e5a6b]",
    panelClass: "border-[#8ecad8] bg-[#f2fafc]",
    accentTextClass: "text-[#0d4d5c]",
    buttonClass: "bg-[#0e5a6b] text-white hover:bg-[#094553]",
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
    features: ["Air tawar tenang & gambut", "Tepian gelagah & akar air", "Pasang surut banjir musiman"],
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
