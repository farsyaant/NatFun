import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/family", () => ({
  getMyLinkState: vi.fn(),
  requestParentLink: vi.fn(),
  cancelMyPendingRequest: vi.fn(),
  listIncomingRequests: vi.fn(),
  decideLink: vi.fn(),
  disconnectChild: vi.fn(),
  listMyChildren: vi.fn(),
}));
vi.mock("@/lib/profile", () => ({
  fetchProfile: vi.fn(async (webId: string) => ({ webId, name: null, storage: null })),
  displayName: vi.fn((p) => p?.name ?? p?.webId ?? "?"),
}));

import { useAuth } from "@/context/AuthContext";
import {
  getMyLinkState,
  requestParentLink,
  cancelMyPendingRequest,
  listIncomingRequests,
  decideLink,
  disconnectChild,
  listMyChildren,
} from "@/lib/family";
import Family from "@/pages/Family";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const getMyLinkStateMock = getMyLinkState as unknown as ReturnType<typeof vi.fn>;
const requestParentLinkMock = requestParentLink as unknown as ReturnType<typeof vi.fn>;
const cancelMock = cancelMyPendingRequest as unknown as ReturnType<typeof vi.fn>;
const listIncomingMock = listIncomingRequests as unknown as ReturnType<typeof vi.fn>;
const decideLinkMock = decideLink as unknown as ReturnType<typeof vi.fn>;
const disconnectChildMock = disconnectChild as unknown as ReturnType<typeof vi.fn>;
const listMyChildrenMock = listMyChildren as unknown as ReturnType<typeof vi.fn>;

const LINK = { linkId: "l1", parentWebId: "https://alice.example/profile/card#me", created: "" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Family — Child", () => {
  beforeEach(() => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Child",
        parentWebId: null,
        officialRoot: "https://official.example/natfun/",
      }),
    });
  });

  it("status none → form pengajuan tampil", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "none" });
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Kirim permintaan" })).toBeInTheDocument());
  });

  it("status pending → pesan menunggu + tombol Batalkan, TANPA form", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "pending", link: LINK });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/Menunggu persetujuan/)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Batalkan" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kirim permintaan" })).not.toBeInTheDocument();
  });

  it("status declined → pesan ditolak DAN form tampil lagi (boleh ajukan ulang)", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "declined", link: LINK });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/ditolak/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Kirim permintaan" })).toBeInTheDocument();
  });

  it("status accepted TAPI parentWebId masih null → pesan keluar-masuk lagi + tombol keluar inline", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "accepted", link: LINK });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/keluar lalu masuk lagi/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Keluar & Masuk Ulang/i })).toBeInTheDocument();
  });

  it("officialRoot null → tampilkan status peringatan dan TIDAK tampilkan form submit diam-diam", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Child",
        parentWebId: null,
        officialRoot: null,
      }),
    });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/Official Pod/i)).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Kirim permintaan" })).not.toBeInTheDocument();
  });

  it("LANGKAH 6: status revoked → pesan diputus parent, catatan akses chat, DAN form tampil lagi", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "revoked", link: LINK });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/diputus oleh parent/i)).toBeInTheDocument());
    expect(screen.getByText(/login berikutnya/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kirim permintaan" })).toBeInTheDocument();
  });

  it("state.parentWebId sudah terisi → 'Terhubung dengan ...', tidak panggil getMyLinkState", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Child",
        parentWebId: "https://alice.example/profile/card#me",
        officialRoot: "https://official.example/natfun/",
      }),
    });
    render(<Family />);
    await waitFor(() => expect(screen.getByText(/Terhubung dengan/)).toBeInTheDocument());
    expect(screen.getByText(/Hanya parent yang dapat memutus/i)).toBeInTheDocument();
    // LANGKAH 7: transparansi — child tertaut diberi tahu parent bisa memantau
    expect(screen.getByText(/dapat melihat suka, komentar, dan chat/i)).toBeInTheDocument();
  });

  it("kirim permintaan sukses → pesan konfirmasi", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "none" });
    requestParentLinkMock.mockResolvedValue(undefined);
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Kirim permintaan" })).toBeInTheDocument());
    await userEvent.type(screen.getByLabelText(/WebID Parent/), "https://alice.example/profile/card#me");
    await userEvent.click(screen.getByRole("button", { name: "Kirim permintaan" }));
    await waitFor(() => expect(screen.getByText(/Menunggu persetujuan parent/)).toBeInTheDocument());
    expect(requestParentLinkMock).toHaveBeenCalled();
  });

  it("kirim permintaan gagal → error tampil (role=alert)", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "none" });
    requestParentLinkMock.mockRejectedValue(new Error("Tidak bisa menautkan: pengguna ini belum berperan Parent."));
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Kirim permintaan" })).toBeInTheDocument());
    await userEvent.type(screen.getByLabelText(/WebID Parent/), "https://alice.example/profile/card#me");
    await userEvent.click(screen.getByRole("button", { name: "Kirim permintaan" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/berperan Parent/);
  });

  it("Batalkan sukses → memanggil cancelMyPendingRequest dengan linkId", async () => {
    getMyLinkStateMock.mockResolvedValue({ status: "pending", link: LINK });
    cancelMock.mockResolvedValue(undefined);
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Batalkan" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    await waitFor(() => expect(cancelMock).toHaveBeenCalledWith(expect.anything(), "l1"));
  });
});

describe("Family — Parent", () => {
  beforeEach(() => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Parent",
        officialRoot: "https://official.example/natfun/",
      }),
    });
  });

  const REQUEST = {
    linkId: "r1",
    childWebId: "https://charlie.example/profile/card#me",
    parentWebId: "https://alice.example/profile/card#me",
    created: "",
  };

  it("kosong → menampilkan WebID Parent + tombol Salin, dan pesan tidak ada permintaan masuk / belum ada anak", async () => {
    listIncomingMock.mockResolvedValue([]);
    listMyChildrenMock.mockResolvedValue([]);
    render(<Family />);
    await waitFor(() => expect(screen.getByText("Tidak ada permintaan masuk.")).toBeInTheDocument());
    expect(screen.getByText("Belum ada anak terhubung.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Salin WebID/i })).toBeInTheDocument();
  });

  it("permintaan masuk tampil dengan WebID anak dan tombol Terima/Tolak", async () => {
    listIncomingMock.mockResolvedValue([REQUEST]);
    listMyChildrenMock.mockResolvedValue([]);
    render(<Family />);
    await waitFor(() => expect(screen.getAllByText(REQUEST.childWebId).length).toBeGreaterThan(0));
    expect(screen.getByRole("button", { name: "Terima" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tolak" })).toBeInTheDocument();
  });

  it("Terima → decideLink dipanggil dengan 'accepted', daftar dimuat ulang", async () => {
    listIncomingMock.mockResolvedValueOnce([REQUEST]).mockResolvedValueOnce([]);
    listMyChildrenMock.mockResolvedValue([]);
    decideLinkMock.mockResolvedValue(undefined);
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Terima" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Terima" }));
    await waitFor(() =>
      expect(decideLinkMock).toHaveBeenCalledWith(expect.anything(), expect.anything(), REQUEST, "accepted"),
    );
    await waitFor(() => expect(screen.getByText("Tidak ada permintaan masuk.")).toBeInTheDocument());
  });

  it("Tolak gagal → error tampil (role=alert)", async () => {
    listIncomingMock.mockResolvedValue([REQUEST]);
    listMyChildrenMock.mockResolvedValue([]);
    decideLinkMock.mockRejectedValue(new Error("Gagal menulis: 403"));
    render(<Family />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Tolak" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Tolak" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/403/);
  });

  it("daftar anak terhubung tampil", async () => {
    listIncomingMock.mockResolvedValue([]);
    listMyChildrenMock.mockResolvedValue([{ childWebId: "https://charlie.example/profile/card#me", linkId: "l1" }]);
    render(<Family />);
    await waitFor(() =>
      expect(screen.getAllByText("https://charlie.example/profile/card#me").length).toBeGreaterThan(0),
    );
  });

  describe("LANGKAH 6 — putus tautan (konfirmasi dua langkah)", () => {
    const CHILD_LINK = { childWebId: "https://charlie.example/profile/card#me", linkId: "l1" };

    beforeEach(() => {
      listIncomingMock.mockResolvedValue([]);
      listMyChildrenMock.mockResolvedValue([CHILD_LINK]);
    });

    it("klik pertama ('Putus tautan') TIDAK memanggil disconnectChild, hanya menampilkan konfirmasi", async () => {
      render(<Family />);
      await waitFor(() => expect(screen.getByRole("button", { name: "Putus tautan" })).toBeInTheDocument());
      await userEvent.click(screen.getByRole("button", { name: "Putus tautan" }));
      expect(disconnectChildMock).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Yakin putus?" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Batal" })).toBeInTheDocument();
    });

    it("'Batal' membatalkan konfirmasi tanpa memanggil disconnectChild", async () => {
      render(<Family />);
      await waitFor(() => expect(screen.getByRole("button", { name: "Putus tautan" })).toBeInTheDocument());
      await userEvent.click(screen.getByRole("button", { name: "Putus tautan" }));
      await userEvent.click(screen.getByRole("button", { name: "Batal" }));
      expect(disconnectChildMock).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Putus tautan" })).toBeInTheDocument();
    });

    it("klik 'Yakin putus?' memanggil disconnectChild dengan linkId, lalu memuat ulang daftar", async () => {
      disconnectChildMock.mockResolvedValue(undefined);
      listMyChildrenMock.mockResolvedValueOnce([CHILD_LINK]).mockResolvedValueOnce([]);
      render(<Family />);
      await waitFor(() => expect(screen.getByRole("button", { name: "Putus tautan" })).toBeInTheDocument());
      await userEvent.click(screen.getByRole("button", { name: "Putus tautan" }));
      await userEvent.click(screen.getByRole("button", { name: "Yakin putus?" }));
      await waitFor(() =>
        expect(disconnectChildMock).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.anything(),
          "l1",
        ),
      );
      await waitFor(() => expect(screen.getByText("Belum ada anak terhubung.")).toBeInTheDocument());
    });

    it("disconnectChild gagal → error tampil (role=alert)", async () => {
      disconnectChildMock.mockRejectedValue(new Error("Tidak diizinkan: manageChildren"));
      const { container } = render(<Family />);
      await waitFor(() => expect(screen.getByRole("button", { name: "Putus tautan" })).toBeInTheDocument());
      expect(container.querySelector("[data-biome='default']")).toBeInTheDocument();
      expect(container.querySelector("[data-scene='default']")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Putus tautan" }));
      await userEvent.click(screen.getByRole("button", { name: "Yakin putus?" }));
      await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
      expect(screen.getByRole("alert").textContent).toMatch(/manageChildren/);
    });
  });
});
