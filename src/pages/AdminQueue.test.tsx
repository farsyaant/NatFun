import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/catalog", () => ({
  listSubmissions: vi.fn(),
  listDecisions: vi.fn(),
  fetchObservationDocument: vi.fn(),
  thumbnailUrlOf: vi.fn(() => "https://pod.example/photos/1_thumb.jpg"),
  syncCatalogEntry: vi.fn(),
  removeCatalogEntrySynced: vi.fn(),
  writeDecision: vi.fn(),
  deleteReport: vi.fn(),
}));
vi.mock("@/lib/ldp", () => ({
  listContainer: vi.fn(),
  readJson: vi.fn(),
}));
vi.mock("@/lib/profile", () => ({
  fetchProfileCached: vi.fn(async (webId: string) => ({ webId, name: "Pelapor", storage: null })),
  displayName: vi.fn((p) => p?.name ?? p?.webId ?? "?"),
}));
vi.mock("@/components/AuthImage", () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ""} src="blob:stub" />,
}));

import { useAuth } from "@/context/AuthContext";
import {
  listSubmissions,
  listDecisions,
  fetchObservationDocument,
  removeCatalogEntrySynced,
  writeDecision,
  deleteReport,
} from "@/lib/catalog";
import { listContainer, readJson } from "@/lib/ldp";
import AdminQueue from "@/pages/AdminQueue";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listSubsMock = listSubmissions as unknown as ReturnType<typeof vi.fn>;
const listDecsMock = listDecisions as unknown as ReturnType<typeof vi.fn>;
const fetchObsMock = fetchObservationDocument as unknown as ReturnType<typeof vi.fn>;
const removeSyncedMock = removeCatalogEntrySynced as unknown as ReturnType<typeof vi.fn>;
const writeDecisionMock = writeDecision as unknown as ReturnType<typeof vi.fn>;
const deleteReportMock = deleteReport as unknown as ReturnType<typeof vi.fn>;
const listContainerMock = listContainer as unknown as ReturnType<typeof vi.fn>;
const readJsonMock = readJson as unknown as ReturnType<typeof vi.fn>;

function renderQueue() {
  return render(
    <MemoryRouter>
      <AdminQueue />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  listDecsMock.mockResolvedValue([]);
  listContainerMock.mockResolvedValue([]);
  removeSyncedMock.mockResolvedValue({ "@context": {}, "@type": "Collection", items: [] });
  writeDecisionMock.mockResolvedValue(undefined);
  deleteReportMock.mockResolvedValue(undefined);
});

describe("AdminQueue — perbaikan bug unlist submissionId, konfirmasi & laporan", () => {
  it("unlist menulis keputusan 'unlisted' memakai submissionId (bukan observationId) dan meminta konfirmasi", async () => {
    const obsUrl = "https://alice.example/natfun/observations/obs-uuid-999.jsonld";
    listSubsMock.mockResolvedValue([
      {
        id: "sub-uuid-111",
        observationUrl: obsUrl,
        ownerWebId: "https://alice.example/profile/card#me",
        created: "2026-01-01T00:00:00Z",
      },
    ]);
    listDecsMock.mockResolvedValue([{ submissionId: "sub-uuid-111", status: "Approved", reason: null, created: "" }]);
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Admin",
        officialRoot: "https://official.example/natfun/",
        catalog: {
          "@context": {},
          "@type": "Collection",
          items: [
            {
              id: "obs-uuid-999",
              source: "community",
              observationUrl: obsUrl,
              ownerWebId: "https://alice.example/profile/card#me",
              localName: "Elang Jawa",
              scientificName: "Nisaetus bartelsi",
              kingdom: "Animalia",
              taxonClass: "Aves",
              family: "Accipitridae",
              province: "Jawa Barat",
              habitat: "Hutan Montane",
              conservationStatus: "EN",
              thumbnailUrl: "",
              approvedAt: "",
            },
          ],
        },
      }),
      refreshCatalog: vi.fn(),
    });

    renderQueue();
    await waitFor(() => expect(screen.getByText("Elang Jawa")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "Sembunyikan (unlist)" }));
    expect(removeSyncedMock).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Yakin sembunyikan?" }));
    await waitFor(() =>
      expect(writeDecisionMock).toHaveBeenCalledWith(
        "https://official.example/natfun/",
        "sub-uuid-111",
        "unlisted",
      ),
    );
  });

  it("baris antrean dengan obs === null menonaktifkan tombol Setujui", async () => {
    listSubsMock.mockResolvedValue([
      {
        id: "sub-broken",
        observationUrl: "https://alice.example/obs/broken.jsonld",
        ownerWebId: "https://alice.example/profile/card#me",
        created: "",
      },
    ]);
    fetchObsMock.mockResolvedValue(null);
    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Admin", officialRoot: "https://official.example/natfun/" }),
      refreshCatalog: vi.fn(),
    });

    renderQueue();
    await waitFor(() => expect(screen.getByText(/Observasi tidak dapat dibaca/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled();
  });

  it("Laporan memiliki tautan ke entri dan tombol Tutup laporan yang memanggil deleteReport", async () => {
    const reportUrl = "https://official.example/natfun/reports/rep1.jsonld";
    listSubsMock.mockResolvedValue([]);
    listContainerMock.mockResolvedValue([reportUrl]);
    readJsonMock.mockResolvedValue({
      "natfun:reason": "Foto tidak sesuai spesies",
      "natfun:observationUrl": "https://official.example/obs/obs-1.jsonld",
      "natfun:reporterWebId": "https://bob.example/profile/card#me",
    });
    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Admin", officialRoot: "https://official.example/natfun/" }),
      refreshCatalog: vi.fn(),
    });

    renderQueue();
    await waitFor(() => expect(screen.getByText("Foto tidak sesuai spesies")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /Buka entri/i })).toHaveAttribute("href", "/entry/obs-1");

    await userEvent.click(screen.getByRole("button", { name: "Tutup laporan" }));
    await waitFor(() => expect(deleteReportMock).toHaveBeenCalledWith(reportUrl));
  });
});
