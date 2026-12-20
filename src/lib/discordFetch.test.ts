import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { discordFetch } from "./discordFetch";

const reply = (status: number, headers: Record<string, string> = {}) => new Response("détail", { status, headers });

describe("discordFetch", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retente après une limite de débit", async () => {
    fetchMock.mockResolvedValueOnce(reply(429, { "retry-after": "0.01" })).mockResolvedValueOnce(reply(200));
    const res = await discordFetch("https://discord.test", {}, "test");
    expect(res?.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("abandonne après trois tentatives et journalise", async () => {
    fetchMock.mockImplementation(async () => reply(429, { "retry-after": "0.01" }));
    expect(await discordFetch("https://discord.test", {}, "test")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("ne retente pas un refus définitif et ne journalise pas l'URL", async () => {
    fetchMock.mockResolvedValue(reply(404));
    expect(await discordFetch("https://discord.test/secret", {}, "test")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(console.error).mock.calls[0])).not.toContain("secret");
  });

  it("ne retente pas une coupure réseau", async () => {
    fetchMock.mockRejectedValue(new Error("réseau"));
    expect(await discordFetch("https://discord.test", {}, "test")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
