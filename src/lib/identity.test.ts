import { describe, expect, it, vi } from "vitest";

describe("adminAgentWebId", () => {
  it("WebID admin SUDAH punya fragment → dikembalikan apa adanya", async () => {
    vi.stubEnv("VITE_NATFUN_ADMIN_WEBID", "https://admin.example/profile/card#me");
    vi.resetModules();
    const { adminAgentWebId } = await import("@/lib/identity");
    expect(adminAgentWebId()).toBe("https://admin.example/profile/card#me");
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("WebID admin TANPA fragment (dotenv memotong di '#') → ditambahkan '#me'", async () => {
    vi.stubEnv("VITE_NATFUN_ADMIN_WEBID", "https://admin.example/profile/card");
    vi.resetModules();
    const { adminAgentWebId } = await import("@/lib/identity");
    expect(adminAgentWebId()).toBe("https://admin.example/profile/card#me");
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
