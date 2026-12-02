import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAuthorizeUrl, fetchIdentity, HcaError } from "@/lib/hca";

afterEach(() => vi.restoreAllMocks());

describe("Hack Club Auth client", () => {
  it("builds an authorize URL with state, nonce, PKCE and the community scopes", () => {
    const url = new URL(buildAuthorizeUrl({ state: "s", nonce: "n", challenge: "c" }));
    expect(url.origin + url.pathname).toBe("https://auth.hackclub.com/oauth/authorize");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("state")).toBe("s");
    expect(url.searchParams.get("nonce")).toBe("n");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(["openid", "profile", "email", "name", "slack_id", "verification_status"]);
  });

  it("parses the documented /me response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ identity: { id: "ident!abc", first_name: "Heidi", last_name: "H", primary_email: "h@example.com", slack_id: "U123", verification_status: "verified" }, scopes: ["slack_id"] }), { status: 200 })
    );
    const id = await fetchIdentity("tok");
    expect(id).toMatchObject({ id: "ident!abc", slackId: "U123", verificationStatus: "verified" });
  });

  it("treats a missing or blank Slack ID as unlinked", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ identity: { id: "ident!abc", slack_id: "  " } }), { status: 200 }));
    expect((await fetchIdentity("tok")).slackId).toBeNull();
  });

  it("rejects malformed responses and unknown verification statuses", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    spy.mockResolvedValueOnce(new Response(JSON.stringify({ nope: true }), { status: 200 }));
    await expect(fetchIdentity("tok")).rejects.toBeInstanceOf(HcaError);
    spy.mockResolvedValueOnce(new Response(JSON.stringify({ identity: { id: "x", verification_status: "approved!" } }), { status: 200 }));
    await expect(fetchIdentity("tok")).rejects.toBeInstanceOf(HcaError);
  });

  it("surfaces provider rejections", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 401 }));
    await expect(fetchIdentity("bad")).rejects.toMatchObject({ status: 401 });
  });
});
