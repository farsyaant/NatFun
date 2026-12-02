import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/parentApplication", () => ({
  listPendingRequests: vi.fn(),
  decideRequest: vi.fn(),
  listApprovedParents: vi.fn(),
  revokeParent: vi.fn(),
}));
vi.mock("@/components/AuthImage", () => ({
  default: ({ onError }: { onError?: () => void }) => (
    <span
      data-testid="authimg-stub"
      onClick={(e) => {
        e.stopPropagation();
        onError?.();
      }}
    />
  ),
}));

import { useAuth } from "@/context/AuthContext";
import {
  listPendingRequests,
  decideRequest,
  listApprovedParents,
  revokeParent,
} from "@/lib/parentApplication";
import AdminParentRequests from "@/pages/AdminParentRequests";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listMock = listPendingRequests as unknown as ReturnType<typeof vi.fn>;
const decideMock = decideRequest as unknown as ReturnType<typeof vi.fn>;
const listApprovedMock = listApprovedParents as unknown as ReturnType<typeof vi.fn>;
const revokeMock = revokeParent as unknown as ReturnType<typeof vi.fn>;

const REQUEST = {
  requestUrl: "https://official.example/natfun/parent-requests/r1.jsonld",
  requestId: "r1",
  applicantWebId: "https://alice.example/profile/card#me",
  ktpUrl: "https://alice.example/natfun/ktp/abc.jpg",
  created: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  listApprovedMock.mockResolvedValue([]);
  useAuthMock.mockReturnValue({
    state: fakeAppState({ role: "Admin", officialRoot: "https://official.example/natfun/" }),
  });
});

describe("AdminParentRequests", () => {
  it("kosong → pesan deskriptif 'Tidak ada pengajuan Parent yang menunggu.'", async () => {
    listMock.mockResolvedValue([]);
    render(<AdminParentRequests />);
    await waitFor(() =>
      expect(screen.getByText("Tidak ada pengajuan Parent yang menunggu.")).toBeInTheDocument(),
    );
  });

  it("menampilkan WebID pelamar, TIDAK pernah NIK/isi KTP (hanya pointer via AuthImage)", async () => {
    listMock.mockResolvedValue([REQUEST]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByText(REQUEST.applicantWebId)).toBeInTheDocument());
    expect(screen.getByTestId("authimg-stub")).toBeInTheDocument();
  });

  it("Setujui memerlukan konfirmasi dan memanggil decideRequest dengan 'approved'", async () => {
    listMock.mockResolvedValueOnce([REQUEST]).mockResolvedValueOnce([]);
    decideMock.mockResolvedValue(undefined);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Setujui" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect(decideMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yakin setujui?" }));
    await waitFor(() =>
      expect(decideMock).toHaveBeenCalledWith("https://official.example/natfun/", REQUEST, "approved"),
    );
    await waitFor(() =>
      expect(screen.getByText("Tidak ada pengajuan Parent yang menunggu.")).toBeInTheDocument(),
    );
  });

  it("bila foto KTP gagal dimuat → tombol Setujui dinonaktifkan", async () => {
    listMock.mockResolvedValue([REQUEST]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Setujui" })).toBeInTheDocument());
    await userEvent.click(screen.getByTestId("authimg-stub"));
    expect(screen.getByRole("button", { name: "Setujui" })).toBeDisabled();
  });

  it("Tolak membuka input alasan dan meneruskan alasan penolakan; bila gagal → error tampil (role=alert)", async () => {
    listMock.mockResolvedValue([REQUEST]);
    decideMock.mockRejectedValue(new Error("Gagal memutuskan: 403"));
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Tolak" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Tolak" }));
    await userEvent.type(screen.getByLabelText(/Alasan penolakan/i), "Foto KTP tidak terbaca");
    await userEvent.click(screen.getByRole("button", { name: "Kirim penolakan" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(decideMock).toHaveBeenCalledWith(
      "https://official.example/natfun/",
      REQUEST,
      "rejected",
      "Foto KTP tidak terbaca",
    );
    expect(screen.getByRole("alert").textContent).toMatch(/403/);
  });
});

describe("AdminParentRequests — Parent aktif (LANGKAH 6, konfirmasi dua langkah)", () => {
  const PARENT = {
    docId: "p1",
    parentWebId: "https://alice.example/profile/card#me",
    decidedAt: "2026-01-01T00:00:00.000Z",
  };

  beforeEach(() => {
    listMock.mockResolvedValue([]);
  });

  it("kosong → pesan 'Belum ada Parent aktif.'", async () => {
    listApprovedMock.mockResolvedValue([]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByText("Belum ada Parent aktif.")).toBeInTheDocument());
  });

  it("menampilkan WebID Parent aktif", async () => {
    listApprovedMock.mockResolvedValue([PARENT]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByText(PARENT.parentWebId)).toBeInTheDocument());
  });

  it("klik pertama ('Cabut status Parent') TIDAK memanggil revokeParent, hanya menampilkan konfirmasi", async () => {
    listApprovedMock.mockResolvedValue([PARENT]);
    render(<AdminParentRequests />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cabut status Parent" })).toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cabut status Parent" }));
    expect(revokeMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Yakin cabut?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Batal" })).toBeInTheDocument();
  });

  it("'Batal' membatalkan konfirmasi tanpa memanggil revokeParent", async () => {
    listApprovedMock.mockResolvedValue([PARENT]);
    render(<AdminParentRequests />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cabut status Parent" })).toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cabut status Parent" }));
    await userEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(revokeMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cabut status Parent" })).toBeInTheDocument();
  });

  it("klik 'Yakin cabut?' memanggil revokeParent, lalu memuat ulang daftar", async () => {
    listApprovedMock.mockResolvedValueOnce([PARENT]).mockResolvedValueOnce([]);
    revokeMock.mockResolvedValue(undefined);
    render(<AdminParentRequests />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cabut status Parent" })).toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cabut status Parent" }));
    await userEvent.click(screen.getByRole("button", { name: "Yakin cabut?" }));
    await waitFor(() =>
      expect(revokeMock).toHaveBeenCalledWith(
        expect.anything(),
        "https://official.example/natfun/",
        PARENT.parentWebId,
      ),
    );
    await waitFor(() => expect(screen.getByText("Belum ada Parent aktif.")).toBeInTheDocument());
  });

  it("revokeParent gagal → error tampil (role=alert)", async () => {
    listApprovedMock.mockResolvedValue([PARENT]);
    revokeMock.mockRejectedValue(new Error("Tidak diizinkan: moderate"));
    render(<AdminParentRequests />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cabut status Parent" })).toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole("button", { name: "Cabut status Parent" }));
    await userEvent.click(screen.getByRole("button", { name: "Yakin cabut?" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/moderate/);
  });
});
