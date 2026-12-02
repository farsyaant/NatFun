import { describe, expect, it } from "vitest";
import { BIOME_META, resolveBiome } from "@/lib/biomeTheme";

describe("resolveBiome", () => {
  it("mengembalikan default saat kingdom dan habitat kosong", () => {
    expect(resolveBiome("", "")).toBe("default");
    expect(resolveBiome(undefined, undefined)).toBe("default");
  });

  it("memetakan Plantae ke forest dan Animalia ke savanna saat habitat belum dipilih", () => {
    expect(resolveBiome("Plantae", "")).toBe("forest");
    expect(resolveBiome("Animalia", "")).toBe("savanna");
  });

  it("memprioritaskan habitat spesifik saat dipilih (pesisir/terumbu -> coastal, sabana -> savanna, hutan -> forest)", () => {
    expect(resolveBiome("Plantae", "Terumbu Karang dan Laut")).toBe("coastal");
    expect(resolveBiome("Animalia", "Pesisir dan Pantai")).toBe("coastal");
    expect(resolveBiome("", "Rawa dan Air Tawar")).toBe("coastal");
    expect(resolveBiome("Plantae", "Sabana")).toBe("savanna");
    expect(resolveBiome("Animalia", "Hutan Hujan Tropis")).toBe("forest");
    expect(resolveBiome("Animalia", "Hutan Montane")).toBe("forest");
    expect(resolveBiome("Animalia", "Mangrove")).toBe("forest");
  });

  it("menyediakan metadata label dan kelas latar untuk semua bioma", () => {
    for (const biome of ["default", "forest", "savanna", "coastal"] as const) {
      expect(BIOME_META[biome].label.length).toBeGreaterThan(0);
      expect(BIOME_META[biome].badgeClass.length).toBeGreaterThan(0);
    }
  });
});
