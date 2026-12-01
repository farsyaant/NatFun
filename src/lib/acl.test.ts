import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("@/lib/auth", () => ({
  fetch: vi.fn(),
}));

import { fetch } from "@/lib/auth";
import { applyAcl } from "@/lib/acl";

const fetchMock = fetch as unknown as Mock;

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
});

function bodyOf(): string {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
  return String(call?.[1]?.body ?? "");
}

describe("applyAcl — readAgents", () => {
  it("dua WebID di readAgents menghasilkan satu blok acl:agent berisi keduanya", async () => {
    const a = "https://a.example/profile/card#me";
    const b = "https://b.example/profile/card#me";
    await applyAcl(
      "https://alice.example/natfun/inbox/",
      { append: "auth", writeOwner: true, defaultForNew: true, readAgents: [a, b] },
      "https://alice.example/profile/card#me",
    );
    const body = bodyOf();
    expect(body).toContain("<#readAgents>");
    expect(body).toContain(`acl:agent <${a}>, <${b}>`);
    expect(body).toContain("acl:mode acl:Read.");
    // default juga dipasang (defaultForNew: true)
    expect(body).toContain("<#readAgentsDefault>");
  });

  it("tanpa readAgents (atau array kosong) tidak ada blok <#readAgents>", async () => {
    await applyAcl(
      "https://alice.example/natfun/inbox/",
      { append: "auth", writeOwner: true, defaultForNew: true },
      "https://alice.example/profile/card#me",
    );
    const bodyNoField = bodyOf();
    expect(bodyNoField).not.toContain("<#readAgents>");

    fetchMock.mockClear();
    await applyAcl(
      "https://alice.example/natfun/inbox/",
      { append: "auth", writeOwner: true, defaultForNew: true, readAgents: [] },
      "https://alice.example/profile/card#me",
    );
    const bodyEmptyArray = bodyOf();
    expect(bodyEmptyArray).not.toContain("<#readAgents>");
    expect(bodyEmptyArray).toBe(bodyNoField);
  });
});
