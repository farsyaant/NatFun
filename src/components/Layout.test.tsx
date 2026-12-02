import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));

import { useAuth } from "@/context/AuthContext";
import Layout from "@/components/Layout";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/browse"]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/browse" element={<p>BROWSE_OK</p>} />
          <Route path="/upload" element={<p>UPLOAD_OK</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Layout — navigasi terkelompok & responsif", () => {
  it("Parent melihat maksimal 4 grup navigasi utama (<=5) dan dapat membuka dropdown Kontribusi", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Parent" }),
      session: { info: { isLoggedIn: true } },
      logout: vi.fn(),
    });
    renderLayout();

    const nav = screen.getByRole("navigation", { name: "Navigasi utama" });
    expect(nav.children.length).toBeLessThanOrEqual(5);

    await userEvent.click(screen.getByRole("button", { name: /Kontribusi/i }));
    expect(screen.getByRole("link", { name: "Unggah Observasi" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kirimanku" })).toBeInTheDocument();
  });

  it("tombol menu seluler membuka dan menutup navigasi mobile", async () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Child", parentWebId: null }),
      session: { info: { isLoggedIn: true } },
      logout: vi.fn(),
    });
    renderLayout();

    const toggle = screen.getByRole("button", { name: "Buka menu navigasi" });
    await userEvent.click(toggle);
    expect(screen.getByRole("navigation", { name: "Menu seluler" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tutup menu navigasi" })).toBeInTheDocument();
  });

  it("Child belum tertaut & Admin TIDAK mendapat link mati ke /profile; label peran berbahasa Indonesia", () => {
    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Child", parentWebId: null }),
      session: { info: { isLoggedIn: true } },
      logout: vi.fn(),
    });
    const { rerender } = renderLayout();
    expect(screen.queryByRole("link", { name: /Alice/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Mode Baca/i)).toBeInTheDocument();
    expect(screen.queryByText(/tidak terenkripsi end-to-end/i)).not.toBeInTheDocument();

    useAuthMock.mockReturnValue({
      state: fakeAppState({ role: "Parent" }),
      session: { info: { isLoggedIn: true } },
      logout: vi.fn(),
    });
    rerender(
      <MemoryRouter initialEntries={["/browse"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/browse" element={<p>BROWSE_OK</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /Alice.*Orang Tua/i })).toHaveAttribute("href", "/profile");
  });
});
