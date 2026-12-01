import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/parentApplication", () => ({
  listPendingRequests: vi.fn(),
  decideRequest: vi.fn(),
}));
vi.mock("@/components/AuthImage", () => ({
  default: () => <div data-testid="authimg-stub" />,
}));

import { useAuth } from "@/context/AuthContext";
import { listPendingRequests, decideRequest } from "@/lib/parentApplication";
import AdminParentRequests from "@/pages/AdminParentRequests";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listMock = listPendingRequests as unknown as ReturnType<typeof vi.fn>;
const decideMock = decideRequest as unknown as ReturnType<typeof vi.fn>;

const REQUEST = {
  requestUrl: "https://official.example/natfun/parent-requests/r1.jsonld",
  requestId: "r1",
  applicantWebId: "https://alice.example/profile/card#me",
  ktpUrl: "https://alice.example/natfun/ktp/abc.jpg",
  created: "2026-01-01T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthMock.mockReturnValue({
    state: fakeAppState({ role: "Admin", officialRoot: "https://official.example/natfun/" }),
  });
});

describe("AdminParentRequests", () => {
  it("kosong → pesan 'Kosong.'", async () => {
    listMock.mockResolvedValue([]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByText("Kosong.")).toBeInTheDocument());
  });

  it("menampilkan WebID pelamar, TIDAK pernah NIK/isi KTP (hanya pointer via AuthImage)", async () => {
    listMock.mockResolvedValue([REQUEST]);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByText(REQUEST.applicantWebId)).toBeInTheDocument());
    expect(screen.getByTestId("authimg-stub")).toBeInTheDocument();
  });

  it("Setujui → decideRequest dipanggil dengan 'approved', daftar dimuat ulang", async () => {
    listMock.mockResolvedValueOnce([REQUEST]).mockResolvedValueOnce([]);
    decideMock.mockResolvedValue(undefined);
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Setujui" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() =>
      expect(decideMock).toHaveBeenCalledWith("https://official.example/natfun/", REQUEST, "approved"),
    );
    await waitFor(() => expect(screen.getByText("Kosong.")).toBeInTheDocument());
  });

  it("Tolak gagal → error tampil (role=alert)", async () => {
    listMock.mockResolvedValue([REQUEST]);
    decideMock.mockRejectedValue(new Error("Gagal memutuskan: 403"));
    render(<AdminParentRequests />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Tolak" })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Tolak" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/403/);
  });
});
