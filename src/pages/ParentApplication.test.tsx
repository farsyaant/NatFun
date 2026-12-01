import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/parentApplication", () => ({
  getApplicationStatus: vi.fn(),
  submitApplication: vi.fn(),
  cleanupOwnApplication: vi.fn(),
}));

import { useAuth } from "@/context/AuthContext";
import {
  getApplicationStatus,
  submitApplication,
  cleanupOwnApplication,
} from "@/lib/parentApplication";
import ParentApplication from "@/pages/ParentApplication";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const statusMock = getApplicationStatus as unknown as ReturnType<typeof vi.fn>;
const submitMock = submitApplication as unknown as ReturnType<typeof vi.fn>;
const cleanupMock = cleanupOwnApplication as unknown as ReturnType<typeof vi.fn>;

const FILE = new File(["x"], "ktp.jpg", { type: "image/jpeg" });

beforeEach(() => {
  vi.clearAllMocks();
  cleanupMock.mockResolvedValue(undefined);
  useAuthMock.mockReturnValue({
    state: fakeAppState({ role: "Child", parentWebId: null }),
  });
});

describe("ParentApplication", () => {
  it("status none → form unggah tampil", async () => {
    statusMock.mockResolvedValue("none");
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByText(/belum mengajukan/i)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Ajukan menjadi Parent/i })).toBeInTheDocument();
  });

  it("status pending → form TIDAK tampil", async () => {
    statusMock.mockResolvedValue("pending");
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByText(/menunggu keputusan Admin/i)).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Ajukan menjadi Parent/i })).not.toBeInTheDocument();
  });

  it("status approved → pesan keluar-masuk lagi, form TIDAK tampil", async () => {
    statusMock.mockResolvedValue("approved");
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByText(/DISETUJUI/)).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Ajukan menjadi Parent/i })).not.toBeInTheDocument();
  });

  it("status rejected → form tampil lagi (boleh mengajukan ulang)", async () => {
    statusMock.mockResolvedValue("rejected");
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Ajukan menjadi Parent/i })).toBeInTheDocument());
  });

  it("submit gagal → error tampil (role=alert)", async () => {
    statusMock.mockResolvedValue("none");
    submitMock.mockRejectedValue(new Error("Gagal mengirim pengajuan ke Admin. Coba lagi nanti."));
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Ajukan menjadi Parent/i })).toBeInTheDocument());
    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    await userEvent.upload(fileInput, FILE);
    await userEvent.click(screen.getByRole("button", { name: /Ajukan menjadi Parent/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/Admin/);
  });

  it("submit sukses → pesan konfirmasi, tidak ada alert", async () => {
    statusMock.mockResolvedValue("none");
    submitMock.mockResolvedValue(undefined);
    render(<ParentApplication />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Ajukan menjadi Parent/i })).toBeInTheDocument());
    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    await userEvent.upload(fileInput, FILE);
    await userEvent.click(screen.getByRole("button", { name: /Ajukan menjadi Parent/i }));
    await waitFor(() => expect(screen.getByText(/Pengajuan terkirim/)).toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
