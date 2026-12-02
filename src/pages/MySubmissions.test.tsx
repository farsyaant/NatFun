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
}));
vi.mock("@/lib/observations", () => ({
  deleteOwnObservation: vi.fn(),
}));
vi.mock("@/components/AuthImage", () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ""} src="blob:stub" />,
}));

import { useAuth } from "@/context/AuthContext";
import { listSubmissions, listDecisions, fetchObservationDocument } from "@/lib/catalog";
import MySubmissions from "@/pages/MySubmissions";
import { fakeAppState, fakePaths } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listSubsMock = listSubmissions as unknown as ReturnType<typeof vi.fn>;
const listDecsMock = listDecisions as unknown as ReturnType<typeof vi.fn>;
const fetchObsMock = fetchObservationDocument as unknown as ReturnType<typeof vi.fn>;

function renderSub() {
  return render(
    <MemoryRouter>
      <MySubmissions />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthMock.mockReturnValue({
    state: fakeAppState({
      role: "Parent",
      officialRoot: "https://official.example/natfun/",
      podPaths: fakePaths("alice.example"),
    }),
  });
});

describe("MySubmissions — perbaikan link Approved, warning hapus, & sembunyikan observasi terhapus", () => {
  it("entri Approved menautkan judul ke /entry/<observationId> dan memberi peringatan khusus sebelum hapus", async () => {
    listSubsMock.mockResolvedValue([
      {
        id: "sub-1",
        observationUrl: "https://alice.example/natfun/observations/obs-42.jsonld",
        ownerWebId: "https://alice.example/profile/card#me",
        created: "2026-01-01T00:00:00Z",
      },
    ]);
    listDecsMock.mockResolvedValue([{ submissionId: "sub-1", status: "Approved", reason: null, created: "" }]);
    fetchObsMock.mockResolvedValue({
      "dwc:vernacularName": "Elang Jawa",
      "dwc:scientificName": "Nisaetus bartelsi",
      "natfun:province": "Jawa Barat",
    });

    renderSub();
    await waitFor(() => expect(screen.getByRole("link", { name: "Elang Jawa" })).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Elang Jawa" })).toHaveAttribute("href", "/entry/obs-42");

    await userEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(screen.getByText(/sudah terpublikasi/i)).toBeInTheDocument();
  });

  it("menyembunyikan baris yang dokumen observasinya sudah dihapus (obs === null)", async () => {
    listSubsMock.mockResolvedValue([
      {
        id: "sub-gone",
        observationUrl: "https://alice.example/natfun/observations/obs-gone.jsonld",
        ownerWebId: "https://alice.example/profile/card#me",
        created: "2026-01-01T00:00:00Z",
      },
    ]);
    listDecsMock.mockResolvedValue([{ submissionId: "sub-gone", status: "Approved", reason: null, created: "" }]);
    fetchObsMock.mockResolvedValue(null);

    renderSub();
    await waitFor(() => expect(screen.getByText("Belum ada kiriman.")).toBeInTheDocument());
    expect(screen.queryByText(/obs-gone/i)).not.toBeInTheDocument();
  });

  it("memakai latar tema Nusantara Pesisir (data-biome='default')", async () => {
    listSubsMock.mockResolvedValue([]);
    listDecsMock.mockResolvedValue([]);
    const { container } = renderSub();
    await waitFor(() => expect(screen.getByText("Belum ada kiriman.")).toBeInTheDocument());
    expect(container.querySelector("[data-biome='default']")).toBeInTheDocument();
    expect(container.querySelector("[data-scene='default']")).toBeInTheDocument();
  });
});
