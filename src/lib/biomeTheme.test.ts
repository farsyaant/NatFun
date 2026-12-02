import { describe, expect, it } from "vitest";
import { habitats } from "@/config/appConfig";
import {
  BIOME_META,
  HABITAT_PROFILES,
  getHabitatProfile,
  inferReasonableHabitat,
  resolveBiome,
  resolveEntryHabitat,
} from "@/lib/biomeTheme";

describe("resolveBiome", () => {
  it("mengembalikan default saat kingdom dan habitat kosong", () => {
    expect(resolveBiome("", "")).toBe("default");
    expect(resolveBiome(undefined, undefined)).toBe("default");
  });

  it("memetakan Plantae ke forest dan Animalia ke savanna saat habitat belum dipilih", () => {
    expect(resolveBiome("Plantae", "")).toBe("forest");
    expect(resolveBiome("Animalia", "")).toBe("savanna");
  });

  it("memetakan ke-7 habitat resmi 1-to-1 ke tema unik masing-masing", () => {
    const mapped = habitats.map((h) => resolveBiome("Animalia", h));
    expect(new Set(mapped).size).toBe(habitats.length);
    expect(resolveBiome("Plantae", "Hutan Hujan Tropis")).toBe("rainforest");
    expect(resolveBiome("Animalia", "Hutan Montane")).toBe("montane");
    expect(resolveBiome("Animalia", "Mangrove")).toBe("mangrove");
    expect(resolveBiome("Animalia", "Terumbu Karang dan Laut")).toBe("reef");
    expect(resolveBiome("Plantae", "Sabana")).toBe("savanna");
    expect(resolveBiome("", "Rawa dan Air Tawar")).toBe("freshwater");
    expect(resolveBiome("Animalia", "Pesisir dan Pantai")).toBe("coast");
  });

  it("menyediakan metadata lengkap (badge, kartu, panel, tombol) dan profil ekosistem untuk semua bioma", () => {
    const allBiomes = [
      "default",
      "forest",
      "coastal",
      "rainforest",
      "montane",
      "mangrove",
      "savanna",
      "freshwater",
      "coast",
      "reef",
    ] as const;
    for (const biome of allBiomes) {
      expect(BIOME_META[biome].label.length).toBeGreaterThan(0);
      expect(BIOME_META[biome].badgeClass.length).toBeGreaterThan(0);
      expect(BIOME_META[biome].cardClass.length).toBeGreaterThan(0);
      expect(BIOME_META[biome].panelClass.length).toBeGreaterThan(0);
      expect(BIOME_META[biome].buttonClass.length).toBeGreaterThan(0);
    }
    for (const h of habitats) {
      const profile = getHabitatProfile(h);
      expect(profile).toBe(HABITAT_PROFILES[h]);
      expect(profile?.zone.length).toBeGreaterThan(0);
      expect(profile?.features.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("inferReasonableHabitat & resolveEntryHabitat", () => {
  it("mempertahankan habitat kanonik tanpa menandai inferred", () => {
    const res = resolveEntryHabitat({ localName: "Komodo", habitat: "Sabana" });
    expect(res).toEqual({ habitat: "Sabana", inferred: false, reason: null });
  });

  it("menetapkan habitat masuk akal jika data asli kosong berdasarkan spesies/takson/provinsi", () => {
    expect(
      resolveEntryHabitat({
        localName: "Penyu Sisik",
        scientificName: "Eretmochelys imbricata",
        kingdom: "Animalia",
        taxonClass: "Reptilia",
        family: "Cheloniidae",
        habitat: "",
      }),
    ).toMatchObject({ habitat: "Terumbu Karang dan Laut", inferred: true });

    expect(
      resolveEntryHabitat({
        localName: "Ikan Arwana",
        taxonClass: "Actinopterygii",
        kingdom: "Animalia",
        habitat: "",
      }),
    ).toMatchObject({ habitat: "Rawa dan Air Tawar", inferred: true });

    expect(
      resolveEntryHabitat({
        localName: "Bekantan",
        kingdom: "Animalia",
        province: "Kalimantan Selatan",
        habitat: "",
      }),
    ).toMatchObject({ habitat: "Mangrove", inferred: true });

    expect(
      resolveEntryHabitat({
        localName: "Edelweiss Jawa",
        kingdom: "Plantae",
        habitat: "",
      }),
    ).toMatchObject({ habitat: "Hutan Montane", inferred: true });

    expect(
      inferReasonableHabitat({
        localName: "Rusa Timor",
        kingdom: "Animalia",
        province: "Nusa Tenggara Timur",
      }).habitat,
    ).toBe("Sabana");
  });

  it("menyelaraskan entri official seed lama (Jalak Bali Mangrove -> Sabana) tanpa mengganggu unggahan komunitas", () => {
    expect(
      resolveEntryHabitat({
        localName: "Jalak Bali",
        scientificName: "Leucopsar rothschildi",
        habitat: "Mangrove",
        source: "official",
      }),
    ).toEqual({ habitat: "Sabana", inferred: false, reason: null });

    expect(
      resolveEntryHabitat({
        localName: "Jalak Bali",
        scientificName: "Leucopsar rothschildi",
        habitat: "Mangrove",
        source: "community",
      }),
    ).toEqual({ habitat: "Mangrove", inferred: false, reason: null });
  });
});
