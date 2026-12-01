import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePaths } from "@/test/helpers";

vi.mock("@/lib/auth", () => ({ fetch: vi.fn() }));
vi.mock("@/lib/social", () => ({
  areMutual: vi.fn(),
  checkSocialEligibility: vi.fn(),
}));

import { fetch } from "@/lib/auth";
import { areMutual, checkSocialEligibility } from "@/lib/social";
import { sendMessage, readInbox, readSent, deleteMessage } from "@/lib/messages";

const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
const areMutualMock = areMutual as unknown as ReturnType<typeof vi.fn>;
const eligibilityMock = checkSocialEligibility as unknown as ReturnType<typeof vi.fn>;

const ALICE = "https://alice.example/profile/card#me";
const BOB = "https://bob.example/profile/card#me";
const BOB_STORAGE = "https://bob.example/";
const OFFICIAL = "https://official.example/natfun/";
const ALICE_PATHS = fakePaths("alice.example");

const PARENT_ACTOR = { role: "Parent" as const, parentWebId: null };
const LINKED_CHILD_ACTOR = { role: "Child" as const, parentWebId: "https://parent.example/profile/card#me" };
const UNLINKED_CHILD_ACTOR = { role: "Child" as const, parentWebId: null };
const ADMIN_ACTOR = { role: "Admin" as const, parentWebId: null };

beforeEach(() => {
  vi.clearAllMocks();
  eligibilityMock.mockResolvedValue({ eligible: true });
  areMutualMock.mockResolvedValue(true);
  fetchMock.mockResolvedValue(new Response(null, { status: 201, headers: { Location: "m1.jsonld" } }));
});

describe("sendMessage", () => {
  const baseParams = {
    actor: PARENT_ACTOR,
    senderWebId: ALICE,
    senderPaths: ALICE_PATHS,
    recipientWebId: BOB,
    recipientStorage: BOB_STORAGE,
    officialRoot: OFFICIAL,
    content: "Halo Bob!",
  };

  it("menolak pengirim unlinkedChild dan Admin tanpa menulis ke Pod", async () => {
    await expect(sendMessage({ ...baseParams, actor: UNLINKED_CHILD_ACTOR })).rejects.toThrow(/Tidak diizinkan/i);
    await expect(sendMessage({ ...baseParams, actor: ADMIN_ACTOR })).rejects.toThrow(/Tidak diizinkan/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menolak mengirim pesan ke diri sendiri", async () => {
    await expect(sendMessage({ ...baseParams, recipientWebId: ALICE })).rejects.toThrow(/diri sendiri/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menolak pesan kosong atau hanya spasi", async () => {
    await expect(sendMessage({ ...baseParams, content: "   " })).rejects.toThrow(/kosong/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menolak jika target bukan Parent / linkedChild (mis. Admin atau unlinked/revoked Child)", async () => {
    eligibilityMock.mockResolvedValue({ eligible: false, reason: "pengguna ini berperan Child yang belum tertaut dengan Parent." });
    await expect(sendMessage(baseParams)).rejects.toThrow(/belum tertaut/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("menolak jika tidak saling mutual (FR-DM-06)", async () => {
    areMutualMock.mockResolvedValue(false);
    await expect(sendMessage(baseParams)).rejects.toThrow(/mutual/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sukses untuk Parent mutual dan linkedChild mutual: menulis ke inbox penerima lalu sent pengirim", async () => {
    await sendMessage({ ...baseParams, actor: LINKED_CHILD_ACTOR, attachmentUrl: "https://official.example/natfun/official/observations/komodo.jsonld" });

    expect(eligibilityMock).toHaveBeenCalledWith(BOB, OFFICIAL);
    expect(areMutualMock).toHaveBeenCalledWith(ALICE_PATHS, ALICE, BOB);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [inboxUrl, inboxInit] = fetchMock.mock.calls[0];
    expect(inboxUrl).toBe(`${BOB_STORAGE}natfun/inbox/`);
    expect(inboxInit?.method).toBe("POST");
    const inboxBody = JSON.parse(String(inboxInit?.body));
    expect(inboxBody.attributedTo).toBe(ALICE);
    expect(inboxBody.to).toBe(BOB);
    expect(inboxBody.content).toBe("Halo Bob!");
    expect(inboxBody.attachment).toBe("https://official.example/natfun/official/observations/komodo.jsonld");

    const [sentUrl, sentInit] = fetchMock.mock.calls[1];
    expect(String(sentUrl)).toMatch(new RegExp(`^${ALICE_PATHS.sent}.+\\.jsonld$`));
    expect(sentInit?.method).toBe("PUT");
  });

  it("memotong pesan melebihi 1000 karakter (FR-DM-01)", async () => {
    const longText = "a".repeat(1200);
    await sendMessage({ ...baseParams, content: longText });
    const inboxBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(inboxBody.content).toHaveLength(1000);
  });

  it("jika POST ke inbox penerima gagal, TIDAK menulis salinan ke sent", async () => {
    fetchMock.mockResolvedValueOnce(new Response("Forbidden", { status: 403 }));
    await expect(sendMessage(baseParams)).rejects.toThrow(/403/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("readInbox & readSent", () => {
  it("membaca attachment baik berkey 'as:attachment' maupun 'attachment' serta menandai source", async () => {
    const inboxContainer = "https://alice.example/natfun/inbox/";
    const item1 = `${inboxContainer}1.jsonld`;
    const item2 = `${inboxContainer}2.jsonld`;
    const containerTurtle = `
      @prefix ldp: <http://www.w3.org/ns/ldp#>.
      <> ldp:contains <${item1}>, <${item2}>.
    `;
    fetchMock.mockImplementation((url: string) => {
      if (url === inboxContainer) {
        return Promise.resolve(new Response(containerTurtle, { status: 200, headers: { "Content-Type": "text/turtle" } }));
      }
      if (url === item1) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              attributedTo: BOB,
              to: ALICE,
              content: "dengan attachment unprefixed",
              attachment: "https://official.example/obs/1.jsonld",
              published: "2026-01-01T00:00:02.000Z",
            }),
            { status: 200 },
          ),
        );
      }
      if (url === item2) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              "as:attributedTo": BOB,
              "as:to": ALICE,
              "as:content": "dengan attachment @id",
              "as:attachment": { "@id": "https://official.example/obs/2.jsonld" },
              "as:published": "2026-01-01T00:00:01.000Z",
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    const msgs = await readInbox("https://alice.example/");
    expect(msgs).toHaveLength(2);
    // urut kronologis berdasarkan published
    expect(msgs[0]).toMatchObject({
      id: item2,
      source: "inbox",
      attachment: "https://official.example/obs/2.jsonld",
    });
    expect(msgs[1]).toMatchObject({
      id: item1,
      source: "inbox",
      attachment: "https://official.example/obs/1.jsonld",
    });
  });

  it("readSent menandai source: 'sent' dan membaca attachment", async () => {
    const sentItem = `${ALICE_PATHS.sent}s1.jsonld`;
    const containerTurtle = `@prefix ldp: <http://www.w3.org/ns/ldp#>. <> ldp:contains <${sentItem}>.`;
    fetchMock.mockImplementation((url: string) => {
      if (url === ALICE_PATHS.sent) {
        return Promise.resolve(new Response(containerTurtle, { status: 200, headers: { "Content-Type": "text/turtle" } }));
      }
      if (url === sentItem) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              attributedTo: ALICE,
              to: BOB,
              content: "cek entri ini",
              attachment: "https://official.example/obs/3.jsonld",
              published: "2026-01-01T00:00:05.000Z",
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    const sent = await readSent(ALICE_PATHS);
    expect(sent).toEqual([
      {
        id: sentItem,
        source: "sent",
        from: ALICE,
        to: BOB,
        content: "cek entri ini",
        attachment: "https://official.example/obs/3.jsonld",
        published: "2026-01-01T00:00:05.000Z",
      },
    ]);
  });
});

describe("deleteMessage", () => {
  it("memanggil DELETE pada URL pesan", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    await deleteMessage("https://alice.example/natfun/inbox/m1.jsonld");
    expect(fetchMock).toHaveBeenCalledWith("https://alice.example/natfun/inbox/m1.jsonld", { method: "DELETE" });
  });
});
