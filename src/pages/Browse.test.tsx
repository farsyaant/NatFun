import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "@/lib/appState";

vi.mock("@/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/lib/catalog", () => ({
  loadValidEntries: vi.fn(),
  clearObservationCache: vi.fn(),
}));

import { useAuth } from "@/context/AuthContext";
import { loadValidEntries, clearObservationCache } from "@/lib/catalog";
import Browse from "@/pages/Browse";
import { provinces } from "@/config/appConfig";
import { provinceShapes } from "@/config/provinceMapShapes";
import type { CatalogEntry } from "@/lib/vocab";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const loadValidEntriesMock = loadValidEntries as unknown as ReturnType<typeof vi.fn>;
const clearCacheMock = clearObservationCache as unknown as ReturnType<typeof vi.fn>;

function fakeAppState(overrides: Partial<AppState> = {}): AppState {
  return {
    profile: { webId: "https://parent-a.example/card#me", name: "Alice", storage: null },
    role: "Parent",
    storage: "https://parent-a.example/",
    podPaths: null as unknown as AppState["podPaths"],
    officialRoot: "https://official.example/natfun/",
    parentWebId: null,
    catalog: { "@context": {}, "@type": "Collection", items: [] },
    isNewPod: false,
    ...overrides,
  };
}

function entry(overrides: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: "e1",
    source: "official",
    observationUrl: "https://o.example/obs/1.jsonld",
    ownerWebId: "https://o.example/card#me",
    localName: "Komodo",
    scientificName: "Varanus komodoensis",
    kingdom: "Animalia",
    taxonClass: "Reptilia",
    family: "Varanidae",
    province: "Nusa Tenggara Timur",
    habitat: "Sabana",
    conservationStatus: "EN",
    thumbnailUrl: "https://o.example/photos/1.jpg",
    approvedAt: "",
    ...overrides,
  };
}

function renderBrowse() {
  return render(
    <MemoryRouter initialEntries={["/browse"]}>
      <Routes>
        <Route path="/browse" element={<Browse />} />
        <Route path="/entry/:entryId" element={<p>DETAIL</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  useAuthMock.mockReset();
  loadValidEntriesMock.mockReset();
  loadValidEntriesMock.mockResolvedValue({ verified: [], dead: [], transient: 0 });
  useAuthMock.mockReturnValue({ state: fakeAppState(), reloadCatalog: vi.fn() });
});

describe("Browse — katalog instan + verifikasi latar belakang (poin 5)", () => {
  it("KRITERIA SUKSES: SEMUA entri index tampil INSTAN tanpa menunggu verifikasi", async () => {
    // verifikasi tidak pernah selesai (berjalan di belakang) — entri tetap tampil
    loadValidEntriesMock.mockReturnValue(new Promise(() => {}));
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: {
          "@context": {},
          "@type": "Collection",
          items: [entry(), entry({ id: "e2", localName: "Rafflesia", observationUrl: "https://o.example/obs/2.jsonld" })],
        },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    expect(await screen.findByText("Komodo")).toBeInTheDocument();
    expect(screen.getByText("Rafflesia")).toBeInTheDocument();
  });

  it("entri yang benar-benar hilang (dead) disembunyikan setelah verifikasi", async () => {
    loadValidEntriesMock.mockResolvedValue({
      verified: [],
      dead: ["https://o.example/obs/2.jsonld"],
      transient: 0,
    });
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: {
          "@context": {},
          "@type": "Collection",
          items: [entry(), entry({ id: "e2", localName: "Rafflesia", observationUrl: "https://o.example/obs/2.jsonld" })],
        },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    expect(await screen.findByText("Komodo")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Rafflesia")).not.toBeInTheDocument());
    expect(screen.getByText("Komodo")).toBeInTheDocument();
  });

  it("gagal sementara (transient) → entri TETAP tampil + banner dengan tombol Coba lagi", async () => {
    loadValidEntriesMock.mockResolvedValue({ verified: [], dead: [], transient: 1 });
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: { "@context": {}, "@type": "Collection", items: [entry()] },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    expect(await screen.findByText("Komodo")).toBeInTheDocument();
    const banner = await screen.findByRole("status");
    expect(banner.textContent).toMatch(/belum terverifikasi|coba lagi/i);
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/i }));
    expect(clearCacheMock).toHaveBeenCalled();
    expect(loadValidEntriesMock).toHaveBeenCalledTimes(2);
  });

  it("officialRoot null → pesan konfigurasi jelas, bukan macet di 'Memuat katalog…', dan tidak menyarankan unggah", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({ officialRoot: null }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    await waitFor(() => {
      expect(screen.queryByText("Memuat katalog…")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Official Pod tidak dapat diakses/)).toBeInTheDocument();
    expect(screen.queryByText("Katalog masih kosong.")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unggah observasi pertama/i })).not.toBeInTheDocument();
  });

  it("loadValidEntries melempar error → tampilkan pesan error merah, tidak crash", async () => {
    loadValidEntriesMock.mockRejectedValue(new Error("boom"));
    useAuthMock.mockReturnValue({ state: fakeAppState(), reloadCatalog: vi.fn() });
    renderBrowse();
    await waitFor(() => expect(screen.getByText(/Gagal memuat katalog/)).toBeInTheDocument());
  });
});

describe("Browse & ProvinceMap — perbaikan UX, filter, dan aksesibilitas", () => {
  it("semua 34 provinsi di appConfig sinkron 1:1 dengan provinceShapes (termasuk Kalimantan Utara)", () => {
    const shapeNames = new Set(provinceShapes.map((p) => p.name));
    for (const p of provinces) {
      expect(shapeNames.has(p)).toBe(true);
    }
    expect(provinceShapes).toHaveLength(34);
  });

  it("filter Habitat ada di Filter Utama, Status konservasi berlabel bahasa Indonesia, dan tidak ada duplikat select kingdom", () => {
    renderBrowse();
    expect(screen.getByLabelText("habitat")).toBeInTheDocument();
    expect(screen.queryByLabelText("kingdom")).not.toBeInTheDocument();
    const statusSelect = screen.getByLabelText("status konservasi");
    expect(statusSelect.textContent).toContain("EN — Terancam");
    expect(statusSelect.textContent).toContain("CR — Kritis");
  });

  it("mengganti filter kelompok TIDAK membongkar ulang node <ul> daftar spesies (anti image flicker)", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: { "@context": {}, "@type": "Collection", items: [entry()] },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    const heading = await screen.findByRole("heading", { level: 2, name: "Komodo" });
    const listBefore = heading.closest("ul");
    expect(listBefore).not.toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Fauna" }));
    const listAfter = screen.getByRole("heading", { level: 2, name: "Komodo" }).closest("ul");
    expect(listAfter).toBe(listBefore);
  });

  it("ProvinceMap modal dapat dibuka dari preview dan provinsi bisa dipilih lewat keyboard (Enter)", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: { "@context": {}, "@type": "Collection", items: [entry()] },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    await userEvent.click(screen.getByRole("button", { name: "Perbesar peta" }));
    const dialog = screen.getByRole("dialog", { name: /Peta provinsi/i });
    expect(dialog).toBeInTheDocument();

    const kaltaraBtn = screen.getByRole("button", { name: /Kalimantan Utara/i });
    kaltaraBtn.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: /Provinsi: Kalimantan Utara/i })).toBeInTheDocument();
  });

  it("kartu spesies memakai tema habitat masing-masing dan mengisi habitat perkiraan jika kosong", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: {
          "@context": {},
          "@type": "Collection",
          items: [
            entry({ id: "e1", localName: "Elang Jawa", habitat: "Hutan Montane", observationUrl: "https://ex/1.jsonld" }),
            entry({
              id: "e2",
              localName: "Penyu Sisik",
              scientificName: "Eretmochelys imbricata",
              family: "Cheloniidae",
              habitat: "",
              observationUrl: "https://ex/2.jsonld",
            }),
          ],
        },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    const elangLink = (await screen.findByText("Elang Jawa")).closest("a")!;
    const penyuLink = screen.getByText("Penyu Sisik").closest("a")!;
    expect(elangLink).toHaveAttribute("data-entry-biome", "montane");
    expect(penyuLink).toHaveAttribute("data-entry-biome", "reef");
    expect(penyuLink.textContent).toContain("Terumbu Karang dan Laut (perkiraan)");
  });

  it("entri resmi Jalak Bali ber-habitat seed lama (Mangrove) dinormalisasi ke Sabana agar konsisten dengan detail", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        catalog: {
          "@context": {},
          "@type": "Collection",
          items: [
            entry({
              id: "jb",
              source: "official",
              localName: "Jalak Bali",
              scientificName: "Leucopsar rothschildi",
              habitat: "Mangrove",
              observationUrl: "https://ex/jb.jsonld",
            }),
          ],
        },
      }),
      reloadCatalog: vi.fn(),
    });
    renderBrowse();
    const jalakLink = (await screen.findByText("Jalak Bali")).closest("a")!;
    expect(jalakLink).toHaveAttribute("data-entry-biome", "savanna");
    expect(jalakLink.textContent).toContain("Sabana");
    expect(jalakLink.textContent).not.toContain("Mangrove");
  });
});