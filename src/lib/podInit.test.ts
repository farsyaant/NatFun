import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("@/lib/auth", () => ({
  fetch: vi.fn(),
}));

import { fetch } from "@/lib/auth";
import { initUserPod, initOfficialPod } from "@/lib/podInit";
import { adminAgentWebId } from "@/lib/identity";

const fetchMock = fetch as unknown as Mock;

/** Kumpulkan body semua PUT *.acl yang dilakukan. */
function aclBodies(): string[] {
  return fetchMock.mock.calls
    .filter(([url, init]) => String(url).endsWith(".acl") && init?.method === "PUT")
    .map(([, init]) => String(init?.body));
}

beforeEach(() => {
  fetchMock.mockReset();
  // Semua GET/PUT dianggap sukses (fokus: isi body ACL)
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
});

describe("podInit — owner ACL", () => {
  it("initUserPod menulis acl:agent dengan WebID LENGKAP termasuk fragment #me", async () => {
    const webId = "https://alice.example/profile/card#me";
    await initUserPod(webId, "https://alice.example/");
    const bodies = aclBodies();
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.join("\n")).toContain(`acl:agent <${webId}>`);
    expect(bodies.join("\n")).not.toContain("<https://alice.example/profile/card>");
  });

  it("initOfficialPod menulis acl:agent dengan WebID Admin LENGKAP termasuk fragment #me", async () => {
    const adminWebId = "https://admin.example/profile/card#me";
    await initOfficialPod(adminWebId, "https://admin.example/");
    const bodies = aclBodies();
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.join("\n")).toContain(`acl:agent <${adminWebId}>`);
    expect(bodies.join("\n")).not.toContain("<https://admin.example/profile/card>");
  });

  it("SOC-03: container social/ ikut dibuat dan di-ACL read:auth (mutual butuh baca lintas Pod)", async () => {
    const webId = "https://alice.example/profile/card#me";
    await initUserPod(webId, "https://alice.example/");
    // container social/ dibuat (GET/PUT)
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls).toContain("https://alice.example/natfun/social/");
    // ACL social/: authenticated read + default (untuk following.jsonld)
    const socialAcl = fetchMock.mock.calls.find(
      ([u, init]) => String(u) === "https://alice.example/natfun/social/.acl" && init?.method === "PUT",
    );
    expect(socialAcl).toBeDefined();
    const body = String(socialAcl?.[1]?.body);
    expect(body).toContain("acl:agentClass acl:AuthenticatedAgent");
    expect(body).toContain("acl:mode acl:Read");
    expect(body).toContain(`acl:agent <${webId}>`);
  });
});

/** Ambil body .acl PUT untuk satu URL resource (tanpa ".acl" di argumen). */
function aclBodyFor(resourceUrl: string): string | undefined {
  const call = fetchMock.mock.calls.find(
    ([u, init]) => String(u) === `${resourceUrl}.acl` && init?.method === "PUT",
  );
  return call ? String(call[1]?.body) : undefined;
}

describe("podInit — readAgents parent pada inbox/sent anak (LANGKAH 3)", () => {
  const webId = "https://child.example/profile/card#me";
  const storage = "https://child.example/";
  const parentWebId = "https://parent.example/profile/card#me";

  it("dengan parentWebId: inbox & sent memuat acl:agent parent dengan mode Read saja", async () => {
    await initUserPod(webId, storage, parentWebId);

    const inboxAcl = aclBodyFor("https://child.example/natfun/inbox/");
    const sentAcl = aclBodyFor("https://child.example/natfun/messages/sent/");
    expect(inboxAcl).toBeDefined();
    expect(sentAcl).toBeDefined();

    for (const body of [inboxAcl!, sentAcl!]) {
      expect(body).toContain(`acl:agent <${parentWebId}>`);
      // Blok readAgents eksplisit hanya acl:mode Read (bukan Write/Control)
      const readAgentsBlock =
        body.split("\n\n").find((b) => b.startsWith("<#readAgents> ")) ?? "";
      expect(readAgentsBlock).toContain("acl:mode acl:Read.");
      expect(readAgentsBlock).not.toContain("acl:Write");
      expect(readAgentsBlock).not.toContain("acl:Control");
    }
  });

  it("ACL container lain (social/, observations/, dst.) TIDAK memuat WebID parent", async () => {
    await initUserPod(webId, storage, parentWebId);
    const others = [
      "https://child.example/natfun/observations/",
      "https://child.example/natfun/photos/",
      "https://child.example/natfun/interactions/",
      "https://child.example/natfun/activities/likes/",
      "https://child.example/natfun/activities/comments/",
      "https://child.example/natfun/social/",
      "https://child.example/natfun/family/acceptances/",
    ];
    for (const url of others) {
      const body = aclBodyFor(url);
      expect(body).toBeDefined();
      expect(body).not.toContain(parentWebId);
    }
  });

  // Catatan (LANGKAH 4): ACL ktp/ SELALU memuat blok <#readAgents> berisi
  // admin (lihat describe "podInit — ktp/ ..." di bawah), terlepas dari
  // parentWebId. Jadi pengecekan "tidak ada <#readAgents> sama sekali" di
  // sini dipersempit ke ACL inbox/ dan messages/sent/ saja — itulah yang
  // diatur oleh parentWebId.
  it("tanpa parentWebId (undefined): ACL inbox/sent tidak memuat WebID parent maupun <#readAgents>", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage);
    const inboxAndSent = [
      aclBodyFor("https://child.example/natfun/inbox/"),
      aclBodyFor("https://child.example/natfun/messages/sent/"),
    ].join("\n");
    expect(inboxAndSent).not.toContain(parentWebId);
    expect(inboxAndSent).not.toContain("<#readAgents>");
  });

  it("tanpa parentWebId (null): ACL inbox/sent tidak memuat WebID parent maupun <#readAgents>", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage, null);
    const inboxAndSent = [
      aclBodyFor("https://child.example/natfun/inbox/"),
      aclBodyFor("https://child.example/natfun/messages/sent/"),
    ].join("\n");
    expect(inboxAndSent).not.toContain(parentWebId);
    expect(inboxAndSent).not.toContain("<#readAgents>");
  });

  it("idempoten: dua panggilan berurutan dengan argumen sama menghasilkan body ACL identik", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage, parentWebId);
    const first = aclBodyFor("https://child.example/natfun/inbox/");

    fetchMock.mockClear();
    await initUserPod(webId, storage, parentWebId);
    const second = aclBodyFor("https://child.example/natfun/inbox/");

    expect(second).toBe(first);
  });

  it("panggilan kedua dengan parentWebId null mencabut akses parent dari inbox/sent (revoke via login)", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage, parentWebId);
    expect(aclBodyFor("https://child.example/natfun/inbox/")).toContain(parentWebId);

    fetchMock.mockClear();
    await initUserPod(webId, storage, null);
    const inboxAfterRevoke = aclBodyFor("https://child.example/natfun/inbox/");
    const sentAfterRevoke = aclBodyFor("https://child.example/natfun/messages/sent/");
    expect(inboxAfterRevoke).not.toContain(parentWebId);
    expect(sentAfterRevoke).not.toContain(parentWebId);
  });
});

describe("initOfficialPod — parents/ dan parent-requests/ (LANGKAH 3)", () => {
  const adminWebId = "https://admin.example/profile/card#me";
  const storage = "https://admin.example/";

  it("membuat container parents/ dan parent-requests/", async () => {
    fetchMock.mockClear();
    await initOfficialPod(adminWebId, storage);
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls).toContain("https://admin.example/natfun/parents/");
    expect(urls).toContain("https://admin.example/natfun/parent-requests/");
  });

  it("ACL parents/: AuthenticatedAgent Read, tanpa Append", async () => {
    fetchMock.mockClear();
    await initOfficialPod(adminWebId, storage);
    const body = aclBodyFor("https://admin.example/natfun/parents/");
    expect(body).toBeDefined();
    expect(body).toContain("acl:agentClass acl:AuthenticatedAgent");
    expect(body).toContain("acl:mode acl:Read.");
    expect(body).not.toContain("acl:mode acl:Append.");
    expect(body).toContain(`acl:agent <${adminWebId}>`);
  });

  it("ACL parent-requests/: AuthenticatedAgent Append, tanpa Read", async () => {
    fetchMock.mockClear();
    await initOfficialPod(adminWebId, storage);
    const body = aclBodyFor("https://admin.example/natfun/parent-requests/");
    expect(body).toBeDefined();
    expect(body).toContain("acl:agentClass acl:AuthenticatedAgent");
    expect(body).toContain("acl:mode acl:Append.");
    expect(body).not.toContain("acl:mode acl:Read.");
    expect(body).toContain(`acl:agent <${adminWebId}>`);
  });
});

describe("initUserPod — ktp/ (LANGKAH 4)", () => {
  const webId = "https://child.example/profile/card#me";
  const storage = "https://child.example/";

  it("container ktp/ dibuat", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage);
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls).toContain("https://child.example/natfun/ktp/");
  });

  it("ACL ktp/: acl:agent Admin berfragment penuh dengan mode Read saja, TANPA AuthenticatedAgent", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage);
    const body = aclBodyFor("https://child.example/natfun/ktp/");
    expect(body).toBeDefined();
    expect(body).not.toContain("acl:agentClass acl:AuthenticatedAgent");
    expect(body).toContain(`acl:agent <${adminAgentWebId()}>`);
    const readAgentsBlock = body!.split("\n\n").find((b) => b.startsWith("<#readAgents> ")) ?? "";
    expect(readAgentsBlock).toContain("acl:mode acl:Read.");
    expect(readAgentsBlock).not.toContain("acl:Write");
    expect(readAgentsBlock).not.toContain("acl:Control");
  });

  it("ACL ktp/ TIDAK memuat readAgents dari parentWebId (hanya admin yang berhak baca KTP)", async () => {
    fetchMock.mockClear();
    const parentWebId = "https://parent.example/profile/card#me";
    await initUserPod(webId, storage, parentWebId);
    const body = aclBodyFor("https://child.example/natfun/ktp/");
    expect(body).toBeDefined();
    expect(body).not.toContain(parentWebId);
  });
});

describe("initUserPod — family/requests/ (LANGKAH 5)", () => {
  const webId = "https://child.example/profile/card#me";
  const storage = "https://child.example/";

  it("container family/requests/ dibuat", async () => {
    fetchMock.mockClear();
    await initUserPod(webId, storage);
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls).toContain("https://child.example/natfun/family/requests/");
  });

  it("ACL family/requests/: authenticated read + owner write, TANPA readAgents parent", async () => {
    fetchMock.mockClear();
    const parentWebId = "https://parent.example/profile/card#me";
    await initUserPod(webId, storage, parentWebId);
    const body = aclBodyFor("https://child.example/natfun/family/requests/");
    expect(body).toBeDefined();
    expect(body).toContain("acl:agentClass acl:AuthenticatedAgent");
    expect(body).toContain("acl:mode acl:Read.");
    expect(body).toContain(`acl:agent <${webId}>`);
    expect(body).not.toContain(parentWebId);
    expect(body).not.toContain("<#readAgents>");
  });
});

describe("initUserPod — activities/likes/ dan activities/comments/ (LANGKAH 7)", () => {
  // Temuan A.1: kedua container ini SUDAH read:"auth" (authenticated umum),
  // bukan owner-only — parent (yang login) SUDAH bisa membacanya tanpa
  // readAgents tambahan. Keputusan A.2: TIDAK menambah izin baru di sini;
  // tes ini jadi regresi atas temuan itu, bukan atas perubahan ACL baru.
  const webId = "https://child.example/profile/card#me";
  const storage = "https://child.example/";
  const parentWebId = "https://parent.example/profile/card#me";

  it("ACL activities/likes/ & activities/comments/: authenticated read, TANPA readAgents, terlepas dari parentWebId", async () => {
    for (const pw of [parentWebId, null, undefined]) {
      fetchMock.mockClear();
      await initUserPod(webId, storage, pw);
      for (const url of [
        "https://child.example/natfun/activities/likes/",
        "https://child.example/natfun/activities/comments/",
      ]) {
        const body = aclBodyFor(url);
        expect(body).toBeDefined();
        expect(body).toContain("acl:agentClass acl:AuthenticatedAgent");
        expect(body).toContain("acl:mode acl:Read.");
        expect(body).not.toContain("<#readAgents>");
        expect(body).not.toContain(parentWebId);
      }
    }
  });
});