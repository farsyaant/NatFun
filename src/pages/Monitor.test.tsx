import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/family", () => ({ listMyChildren: vi.fn() }));
vi.mock("@/lib/monitoring", () => ({
  listChildActivity: vi.fn(),
  listChildChats: vi.fn(),
}));
vi.mock("@/lib/profile", () => ({
  fetchProfile: vi.fn(async (webId: string) => ({ webId, name: null, storage: null })),
  fetchProfileCached: vi.fn(async (webId: string) => ({ webId, name: null, storage: null })),
  displayName: vi.fn((p) => p?.name ?? p?.webId ?? "?"),
  storageRootOf: vi.fn((webId: string) => `${new URL(webId.split("#")[0]).origin}/`),
}));

import { useAuth } from "@/context/AuthContext";
import { listMyChildren } from "@/lib/family";
import { listChildActivity, listChildChats } from "@/lib/monitoring";
import Monitor from "@/pages/Monitor";
import { fakeAppState } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listMyChildrenMock = listMyChildren as unknown as ReturnType<typeof vi.fn>;
const activityMock = listChildActivity as unknown as ReturnType<typeof vi.fn>;
const chatsMock = listChildChats as unknown as ReturnType<typeof vi.fn>;

const CHILD1 = { childWebId: "https://charlie.example/profile/card#me", linkId: "l1" };
const CHILD2 = { childWebId: "https://dina.example/profile/card#me", linkId: "l2" };

function renderMonitor() {
  render(
    <MemoryRouter>
      <Monitor />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthMock.mockReturnValue({
    state: fakeAppState({ role: "Parent", officialRoot: "https://official.example/natfun/" }),
  });
});

describe("Monitor", () => {
  it("tanpa anak → pesan 'belum punya anak terhubung', tidak memuat detail", async () => {
    listMyChildrenMock.mockResolvedValue([]);
    renderMonitor();
    await waitFor(() =>
      expect(screen.getByText("Anda belum punya anak terhubung.")).toBeInTheDocument(),
    );
    expect(activityMock).not.toHaveBeenCalled();
  });

  it("satu anak → tab Aktivitas kosong tampil, tanpa selector", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1]);
    activityMock.mockResolvedValue({ status: "ok", data: [] });
    renderMonitor();
    await waitFor(() => expect(screen.getByText("Belum ada aktivitas.")).toBeInTheDocument());
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(activityMock).toHaveBeenCalled();
  });

  it("menampilkan aktivitas gabungan Like + Note dengan tautan ke entri", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1]);
    activityMock.mockResolvedValue({
      status: "ok",
      data: [
        {
          kind: "Like",
          targetUrl: "https://official.example/obs/1.jsonld",
          published: "2026-01-01T00:00:00.000Z",
        },
        {
          kind: "Note",
          targetUrl: "https://official.example/obs/2.jsonld",
          content: "halo",
          published: "2026-01-02T00:00:00.000Z",
        },
      ],
    });
    renderMonitor();
    await waitFor(() => expect(screen.getByText("halo")).toBeInTheDocument());
    expect(screen.getByText(/Menyukai/)).toBeInTheDocument();
    expect(screen.getByText(/Mengomentari/)).toBeInTheDocument();
    // dua entri → dua tautan "entri ini" dengan accessible name sama (hati-hati duplikat)
    const links = screen.getAllByRole("link", { name: "entri ini" });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/entry/1");
    expect(links[1]).toHaveAttribute("href", "/entry/2");
  });

  it("status locked → pesan anak belum login ulang, bukan error", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1]);
    activityMock.mockResolvedValue({ status: "locked" });
    renderMonitor();
    await waitFor(() => expect(screen.getByText(/belum login ulang/i)).toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("error (anak bukan milik parent, dsb.) → role=alert", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1]);
    activityMock.mockRejectedValue(new Error("Anak ini tidak tertaut dengan Anda."));
    renderMonitor();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/tertaut/);
  });

  it("tab Chat memanggil listChildChats dan menampilkan hasilnya", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1]);
    activityMock.mockResolvedValue({ status: "ok", data: [] });
    chatsMock.mockResolvedValue({
      status: "ok",
      data: [
        {
          id: "m1",
          from: CHILD1.childWebId,
          to: "https://parent.example/profile/card#me",
          content: "halo chat",
          published: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
    renderMonitor();
    await waitFor(() => expect(screen.getByText("Belum ada aktivitas.")).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Chat" }));
    await waitFor(() => expect(screen.getByText("halo chat")).toBeInTheDocument());
    expect(chatsMock).toHaveBeenCalled();
  });

  it("dua anak → selector tampil, ganti anak memuat ulang data anak yang baru", async () => {
    listMyChildrenMock.mockResolvedValue([CHILD1, CHILD2]);
    activityMock.mockResolvedValue({ status: "ok", data: [] });
    renderMonitor();
    await waitFor(() => expect(screen.getByRole("combobox")).toBeInTheDocument());
    await waitFor(() => expect(activityMock).toHaveBeenCalledTimes(1));
    expect(activityMock.mock.calls[0]?.[3]).toBe(CHILD1.childWebId);

    await userEvent.selectOptions(screen.getByRole("combobox"), CHILD2.childWebId);
    await waitFor(() => expect(activityMock).toHaveBeenCalledTimes(2));
    expect(activityMock.mock.calls[1]?.[3]).toBe(CHILD2.childWebId);
  });
});
