import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("@/context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("@/lib/social", () => ({
  readFollowingList: vi.fn(),
  isMutual: vi.fn(),
  checkSocialEligibility: vi.fn(),
}));
vi.mock("@/lib/messages", () => ({
  readInbox: vi.fn(),
  readSent: vi.fn(),
  sendMessage: vi.fn(),
  deleteMessage: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ fetch: vi.fn() }));

import { useAuth } from "@/context/AuthContext";
import { fetch } from "@/lib/auth";
import { checkSocialEligibility, isMutual, readFollowingList } from "@/lib/social";
import { deleteMessage, readInbox, readSent, sendMessage } from "@/lib/messages";
import { clearProfileCache } from "@/lib/profile";
import Messages from "@/pages/Messages";
import { fakeAppState, fakePaths } from "@/test/helpers";

const useAuthMock = useAuth as unknown as ReturnType<typeof vi.fn>;
const listMock = readFollowingList as unknown as ReturnType<typeof vi.fn>;
const isMutualMock = isMutual as unknown as ReturnType<typeof vi.fn>;
const eligibilityMock = checkSocialEligibility as unknown as ReturnType<typeof vi.fn>;
const inboxMock = readInbox as unknown as ReturnType<typeof vi.fn>;
const sentMock = readSent as unknown as ReturnType<typeof vi.fn>;
const sendMock = sendMessage as unknown as ReturnType<typeof vi.fn>;
const deleteMock = deleteMessage as unknown as ReturnType<typeof vi.fn>;
const fetchMock = fetch as unknown as Mock;

const BOB = "https://bob.example/profile/card#me";
const BOB_TURTLE = `<${BOB}> <http://xmlns.com/foaf/0.1/name> "Bob" ; <http://www.w3.org/ns/pim/space#storage> <https://bob.example/> .`;
const CAROL = "https://carol.example/profile/card#me";
const CAROL_TURTLE = `<${CAROL}> <http://xmlns.com/foaf/0.1/name> "Carol" ; <http://www.w3.org/ns/pim/space#storage> <https://carol.example/> .`;

function renderMessages(initialEntry: string | { pathname: string; state?: unknown } = "/messages") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/messages" element={<Messages />} />
        <Route path="/entry/:entryId" element={<p>ENTRY_DETAIL_PAGE</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  clearProfileCache();
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string) => {
    if (url === BOB) {
      return Promise.resolve(new Response(BOB_TURTLE, { status: 200, headers: { "Content-Type": "text/turtle" } }));
    }
    if (url === CAROL) {
      return Promise.resolve(new Response(CAROL_TURTLE, { status: 200, headers: { "Content-Type": "text/turtle" } }));
    }
    return Promise.resolve(new Response("nf", { status: 404 }));
  });
  listMock.mockResolvedValue({
    "@context": "",
    "@type": "Collection",
    actor: "",
    items: [{ object: BOB, published: "" }],
  });
  inboxMock.mockResolvedValue([
    {
      id: "https://alice.example/natfun/inbox/m1.jsonld",
      source: "inbox",
      from: BOB,
      to: "https://alice.example/profile/card#me",
      content: "hai",
      published: "2026-01-01T00:00:00Z",
    },
  ]);
  sentMock.mockResolvedValue([]);
  isMutualMock.mockResolvedValue(true);
  eligibilityMock.mockResolvedValue({ eligible: true });
  sendMock.mockResolvedValue(undefined);
  deleteMock.mockResolvedValue(undefined);
  useAuthMock.mockReturnValue({
    state: fakeAppState({ podPaths: fakePaths("alice.example") }),
  });
});

describe("Messages (B7 — N+1 profil)", () => {
  it("mutual tampil dengan nama profil", async () => {
    renderMessages();
    await waitFor(() => expect(screen.getByText("Bob")).toBeInTheDocument());
  });

  it("B7: profil mutual di-cache — isMutual + nama hanya fetch profil sekali", async () => {
    renderMessages();
    await waitFor(() => expect(screen.getByText("Bob")).toBeInTheDocument());
    const profileFetches = fetchMock.mock.calls.filter(([u]) => String(u) === BOB);
    expect(profileFetches).toHaveLength(1);
  });
});

describe("Messages — alur mutual, linkedChild, share & hapus", () => {
  it("mutual baru tanpa riwayat pesan tetap tampil di daftar dan bisa dikirimi pesan pertama", async () => {
    inboxMock.mockResolvedValue([]);
    sentMock.mockResolvedValue([]);
    renderMessages();

    const peerBtn = await screen.findByRole("button", { name: /Bob/ });
    await userEvent.click(peerBtn);

    await userEvent.type(screen.getByPlaceholderText(/Tulis pesan/), "Salam kenal Bob");
    await userEvent.click(screen.getByRole("button", { name: "Kirim" }));

    await waitFor(() =>
      expect(sendMock).toHaveBeenCalledWith({
        actor: { role: "Parent", parentWebId: null },
        senderWebId: "https://alice.example/profile/card#me",
        senderPaths: fakePaths("alice.example"),
        recipientWebId: BOB,
        recipientStorage: "https://bob.example/",
        officialRoot: "https://official.example/natfun/",
        content: "Salam kenal Bob",
        attachmentUrl: undefined,
      }),
    );
  });

  it("non-mutual dan peer tidak eligible (mis. Child dicabut tautannya) tersaring dari inbox/kontak", async () => {
    listMock.mockResolvedValue({
      "@context": "",
      "@type": "Collection",
      actor: "",
      items: [{ object: CAROL, published: "" }],
    });
    isMutualMock.mockResolvedValue(false);
    inboxMock.mockResolvedValue([
      {
        id: "https://alice.example/natfun/inbox/spam.jsonld",
        source: "inbox",
        from: CAROL,
        to: "https://alice.example/profile/card#me",
        content: "pesan non-mutual",
        published: "2026-01-01T00:00:00Z",
      },
    ]);
    renderMessages();
    await waitFor(() => expect(screen.getByText(/Belum ada percakapan/i)).toBeInTheDocument());
    expect(screen.queryByText("Carol")).not.toBeInTheDocument();
    expect(screen.queryByText("pesan non-mutual")).not.toBeInTheDocument();
  });

  it("linkedChild diizinkan mengirim pesan dan meneruskan actor linkedChild", async () => {
    inboxMock.mockResolvedValue([]);
    sentMock.mockResolvedValue([]);
    useAuthMock.mockReturnValue({
      state: fakeAppState({
        role: "Child",
        parentWebId: "https://parent.example/profile/card#me",
        podPaths: fakePaths("alice.example"),
      }),
    });
    renderMessages();
    await userEvent.click(await screen.findByRole("button", { name: /Bob/ }));
    await userEvent.type(screen.getByPlaceholderText(/Tulis pesan/), "Halo dari anak tertaut");
    await userEvent.click(screen.getByRole("button", { name: "Kirim" }));

    await waitFor(() =>
      expect(sendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: { role: "Child", parentWebId: "https://parent.example/profile/card#me" },
          content: "Halo dari anak tertaut",
        }),
      ),
    );
  });

  it("gagal mengirim pesan saat daftar tidak kosong tetap menampilkan error (role=alert)", async () => {
    sendMock.mockRejectedValue(new Error("Hanya pengguna yang saling mutual yang dapat saling mengirim pesan."));
    renderMessages();
    await userEvent.click(await screen.findByRole("button", { name: /Bob/ }));
    await userEvent.type(screen.getByPlaceholderText(/Tulis pesan/), "Tes gagal");
    await userEvent.click(screen.getByRole("button", { name: "Kirim" }));

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert").textContent).toMatch(/mutual/i);
  });

  it("share attachment dari EntryDetail tampil sebagai preview dan dikirim sebagai attachmentUrl, lalu link memakai SPA <Link>", async () => {
    const obsUrl = "https://official.example/natfun/official/observations/komodo.jsonld";
    renderMessages({
      pathname: "/messages",
      state: { shareUrl: obsUrl, shareLabel: "Komodo" },
    });

    expect(await screen.findByText(/Komodo/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /Bob/ }));
    await userEvent.type(screen.getByPlaceholderText(/Tulis pesan/), "Lihat ini!");

    inboxMock.mockResolvedValueOnce([
      {
        id: "https://alice.example/natfun/inbox/m2.jsonld",
        source: "inbox",
        from: BOB,
        to: "https://alice.example/profile/card#me",
        content: "Lihat ini!",
        attachment: obsUrl,
        published: "2026-01-01T00:01:00Z",
      },
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Kirim" }));
    await waitFor(() =>
      expect(sendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          content: "Lihat ini!",
          attachmentUrl: obsUrl,
        }),
      ),
    );

    const attachmentLink = await screen.findByRole("link", { name: /lihat entri/i });
    await userEvent.click(attachmentLink);
    expect(await screen.findByText("ENTRY_DETAIL_PAGE")).toBeInTheDocument();
  });

  it("FR-DM-05: pesan inbox menampilkan tombol Hapus dan memanggil deleteMessage", async () => {
    const { container } = renderMessages();
    expect(container.querySelector("[data-biome='default']")).toBeInTheDocument();
    expect(container.querySelector("[data-scene='default']")).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /Bob/ }));
    const delBtn = await screen.findByRole("button", { name: /Hapus pesan/i });
    await userEvent.click(delBtn);

    await waitFor(() =>
      expect(deleteMock).toHaveBeenCalledWith("https://alice.example/natfun/inbox/m1.jsonld"),
    );
  });
});
