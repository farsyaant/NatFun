import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BiomeBackdrop from "@/components/BiomeBackdrop";

describe("BiomeBackdrop", () => {
  const originalHidden = Object.getOwnPropertyDescriptor(document, "hidden");

  beforeEach(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
  });

  afterEach(() => {
    if (originalHidden) {
      Object.defineProperty(document, "hidden", originalHidden);
    }
    vi.restoreAllMocks();
  });

  it("merender konten anak di atas kanvas dekoratif yang aria-hidden dan pointer-events-none", () => {
    const { container } = render(
      <BiomeBackdrop>
        <h1>Jelajah Alam</h1>
      </BiomeBackdrop>,
    );

    expect(screen.getByRole("heading", { name: "Jelajah Alam" })).toBeInTheDocument();
    const stage = container.firstChild as HTMLElement;
    expect(stage).toHaveAttribute("data-biome", "default");
    const layer = stage.querySelector("[data-backdrop-layer]") as HTMLElement;
    expect(layer).toHaveAttribute("aria-hidden", "true");
    expect(layer.className).toContain("pointer-events-none");
  });

  it("merender elemen alam dan animasi khas untuk setiap bioma tanpa mengulang pemandangan datar", () => {
    const { container: cDefault } = render(<BiomeBackdrop biome="default">a</BiomeBackdrop>);
    const { container: cForest } = render(<BiomeBackdrop biome="forest">b</BiomeBackdrop>);
    const { container: cSavanna } = render(<BiomeBackdrop biome="savanna">c</BiomeBackdrop>);
    const { container: cCoastal } = render(<BiomeBackdrop biome="coastal">d</BiomeBackdrop>);

    // Default (Nusantara Pesisir): awan, burung, kupu-kupu, pohon palem, ombak mulus
    expect(cDefault.querySelector("[data-scene='default']")).toBeInTheDocument();
    expect(cDefault.querySelectorAll("[data-nature='cloud']").length).toBeGreaterThanOrEqual(2);
    expect(cDefault.querySelectorAll("[data-nature='butterfly']").length).toBeGreaterThanOrEqual(1);
    expect(cDefault.querySelectorAll("[data-nature='bird']").length).toBeGreaterThanOrEqual(1);
    expect(cDefault.querySelector("[data-nature='palm']")).toBeInTheDocument();
    expect(cDefault.querySelector(".nf-wave-track")).toBeInTheDocument();

    // Forest (Rimba Flora): berkas cahaya kanopi, tanaman merambat/pakis, kunang-kunang bercahaya
    expect(cForest.querySelector("[data-scene='forest']")).toBeInTheDocument();
    expect(cForest.querySelector("[data-nature='sunbeams']")).toBeInTheDocument();
    expect(cForest.querySelectorAll("[data-nature='firefly']").length).toBeGreaterThanOrEqual(4);
    expect(cForest.querySelector("[data-nature='vine']")).toBeInTheDocument();

    // Savanna (Sabana Fauna): matahari berotasi, akasia, rumput ilalang, burung terbang
    expect(cSavanna.querySelector("[data-scene='savanna']")).toBeInTheDocument();
    expect(cSavanna.querySelector("[data-nature='sun-rays']")).toBeInTheDocument();
    expect(cSavanna.querySelector("[data-nature='acacia']")).toBeInTheDocument();
    expect(cSavanna.querySelectorAll("[data-nature='savanna-grass']").length).toBeGreaterThanOrEqual(2);

    // Coastal (Pesisir & Terumbu): terumbu karang, ikan berenang, gelembung laut, ombak ganda
    expect(cCoastal.querySelector("[data-scene='coastal']")).toBeInTheDocument();
    expect(cCoastal.querySelectorAll("[data-nature='fish']").length).toBeGreaterThanOrEqual(2);
    expect(cCoastal.querySelectorAll("[data-nature='bubble']").length).toBeGreaterThanOrEqual(4);
    expect(cCoastal.querySelector("[data-nature='coral']")).toBeInTheDocument();
  });

  it("merender diorama unik untuk setiap dari 7 habitat spesifik", () => {
    const { container: cMontane } = render(<BiomeBackdrop biome="montane">m</BiomeBackdrop>);
    const { container: cMangrove } = render(<BiomeBackdrop biome="mangrove">g</BiomeBackdrop>);
    const { container: cFresh } = render(<BiomeBackdrop biome="freshwater">r</BiomeBackdrop>);
    const { container: cCoast } = render(<BiomeBackdrop biome="coast">c</BiomeBackdrop>);
    const { container: cRain } = render(<BiomeBackdrop biome="rainforest">h</BiomeBackdrop>);
    const { container: cReef } = render(<BiomeBackdrop biome="reef">k</BiomeBackdrop>);

    expect(cRain.querySelector("[data-scene='rainforest']")).toBeInTheDocument();
    expect(cMontane.querySelector("[data-scene='montane'] [data-nature='mountain']")).toBeInTheDocument();
    expect(cMangrove.querySelector("[data-scene='mangrove'] [data-nature='mangrove-roots']")).toBeInTheDocument();
    expect(cFresh.querySelector("[data-scene='freshwater'] [data-nature='marsh-reeds']")).toBeInTheDocument();
    expect(cCoast.querySelector("[data-scene='coast'] [data-nature='palm']")).toBeInTheDocument();
    expect(cReef.querySelector("[data-scene='reef'] [data-nature='coral']")).toBeInTheDocument();
  });

  it("menjeda animasi latar secara otomatis saat tab disembunyikan (visibilitychange)", () => {
    let hidden = false;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => hidden,
    });

    const { container } = render(<BiomeBackdrop biome="forest">konten</BiomeBackdrop>);
    const stage = container.firstChild as HTMLElement;
    expect(stage).toHaveAttribute("data-motion-paused", "false");

    act(() => {
      hidden = true;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(stage).toHaveAttribute("data-motion-paused", "true");

    act(() => {
      hidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(stage).toHaveAttribute("data-motion-paused", "false");
  });
});
