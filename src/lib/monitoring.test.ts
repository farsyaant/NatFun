import { describe, expect, it } from "vitest";
import { listChildActivity, listChildChats, type MonitorDeps } from "@/lib/monitoring";
import type { UserPodPaths } from "@/lib/podInit";
import type { MyChild } from "@/lib/family";
import type { DirectMessage } from "@/lib/messages";

function paths(host: string): UserPodPaths {
  const r = `https://${host}/natfun/`;
  return {
    root: r,
    observations: `${r}observations/`,
    photos: `${r}photos/`,
    interactions: `${r}interactions/`,
    activitiesLikes: `${r}activities/likes/`,
    activitiesComments: `${r}activities/comments/`,
    social: `${r}social/`,
    following: `${r}social/following.jsonld`,
    inbox: `${r}inbox/`,
    sent: `${r}messages/sent/`,
    familyAcceptances: `${r}family/acceptances/`,
    familyRequests: `${r}family/requests/`,
    ktp: `${r}ktp/`,
  };
}

const PARENT = "https://alice.example/profile/card#me";
const CHILD = "https://charlie.example/profile/card#me";
const PARENT_PATHS = paths("alice.example");
const CHILD_PATHS = paths("charlie.example");
const PARENT_ACTOR = { role: "Parent" as const, parentWebId: null };
const CHILD_ACTOR = { role: "Child" as const, parentWebId: null };
const MY_CHILDREN: MyChild[] = [{ childWebId: CHILD, linkId: "l1" }];

function deps(overrides: Partial<MonitorDeps> = {}): MonitorDeps {
  return {
    probe: async () => ({ ok: true, status: 200 }),
    listUrls: async () => [],
    readDoc: async () => null,
    readMessages: async () => [],
    listMyChildren: async () => MY_CHILDREN,
    ...overrides,
  };
}

describe("listChildActivity", () => {
  it("ditolak untuk non-Parent", async () => {
    await expect(
      listChildActivity(CHILD_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, deps()),
    ).rejects.toThrow();
  });

  it("ditolak untuk anak yang BUKAN di listMyChildren (diverifikasi di dalam fungsi)", async () => {
    const d = deps({ listMyChildren: async () => [] });
    await expect(
      listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d),
    ).rejects.toThrow(/tidak tertaut/i);
  });

  it("403 dari pod anak → {status:'locked'} (bukan error)", async () => {
    const d = deps({ probe: async () => ({ ok: false, status: 403 }) });
    const result = await listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result).toEqual({ status: "locked" });
  });

  it("401 dari pod anak juga → locked", async () => {
    const d = deps({ probe: async () => ({ ok: false, status: 401 }) });
    const result = await listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result).toEqual({ status: "locked" });
  });

  it("kegagalan jaringan lain (probe melempar) → error biasa, bukan locked", async () => {
    const d = deps({
      probe: async () => {
        throw new Error("ECONNRESET");
      },
    });
    await expect(
      listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d),
    ).rejects.toThrow(/ECONNRESET/);
  });

  it("Like dan Note digabung dengan benar, diurutkan terbaru dulu", async () => {
    const likeDoc = {
      "as:object": "https://official.example/obs/1.jsonld",
      "as:published": "2026-01-01T00:00:00.000Z",
    };
    const noteDoc = {
      "as:inReplyTo": "https://official.example/obs/2.jsonld",
      "as:content": "halo",
      "as:published": "2026-02-01T00:00:00.000Z",
    };
    const d = deps({
      listUrls: async (c) => (c === CHILD_PATHS.activitiesLikes ? ["L1"] : ["N1"]),
      readDoc: async (u) => (u === "L1" ? likeDoc : u === "N1" ? noteDoc : null),
    });
    const result = await listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("unreachable");
    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toMatchObject({ kind: "Note", content: "halo" });
    expect(result.data[1]).toMatchObject({ kind: "Like", targetUrl: "https://official.example/obs/1.jsonld" });
  });

  it("dibatasi 100 item meski ada lebih banyak", async () => {
    const urls = Array.from({ length: 150 }, (_, i) => `L${i}`);
    const d = deps({
      listUrls: async (c) => (c === CHILD_PATHS.activitiesLikes ? urls : []),
      readDoc: async (u) => ({
        "as:object": "x",
        "as:published": new Date(2026, 0, 1, 0, 0, Number(u.slice(1))).toISOString(),
      }),
    });
    const result = await listChildActivity(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("unreachable");
    expect(result.data).toHaveLength(100);
  });
});

describe("listChildChats", () => {
  it("ditolak untuk non-Parent", async () => {
    await expect(
      listChildChats(CHILD_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, deps()),
    ).rejects.toThrow();
  });

  it("ditolak untuk anak yang BUKAN di listMyChildren", async () => {
    const d = deps({ listMyChildren: async () => [] });
    await expect(
      listChildChats(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d),
    ).rejects.toThrow(/tidak tertaut/i);
  });

  it("403 pada inbox ATAU sent → locked", async () => {
    const d = deps({
      probe: async (url) => (url === CHILD_PATHS.inbox ? { ok: false, status: 403 } : { ok: true, status: 200 }),
    });
    const result = await listChildChats(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result).toEqual({ status: "locked" });
  });

  it("inbox + sent digabung lewat parser messages.ts, diurutkan terbaru dulu", async () => {
    const inbox: DirectMessage[] = [
      { id: "i1", from: CHILD, to: PARENT, content: "halo", published: "2026-01-01T00:00:00.000Z" },
    ];
    const sent: DirectMessage[] = [
      { id: "s1", from: PARENT, to: CHILD, content: "hai", published: "2026-02-01T00:00:00.000Z" },
    ];
    const d = deps({
      readMessages: async (url) =>
        url === CHILD_PATHS.inbox ? inbox : url === CHILD_PATHS.sent ? sent : [],
    });
    const result = await listChildChats(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("unreachable");
    expect(result.data.map((m) => m.id)).toEqual(["s1", "i1"]);
  });

  it("dibatasi 100 item", async () => {
    const many: DirectMessage[] = Array.from({ length: 120 }, (_, i) => ({
      id: `i${i}`,
      from: CHILD,
      to: PARENT,
      content: "x",
      published: new Date(2026, 0, 1, 0, 0, i).toISOString(),
    }));
    const d = deps({
      readMessages: async (url) => (url === CHILD_PATHS.inbox ? many : []),
    });
    const result = await listChildChats(PARENT_ACTOR, PARENT, PARENT_PATHS, CHILD, CHILD_PATHS, d);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("unreachable");
    expect(result.data).toHaveLength(100);
  });
});
