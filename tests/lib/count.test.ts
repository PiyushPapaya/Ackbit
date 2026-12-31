import { describe, it, expect, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
vi.mock("@vercel/analytics", () => ({ track }));

import { count } from "@/lib/count";
import { EXAMPLES } from "@/lib/examples";

describe("count", () => {
  it("separates examples from own chips and does not send the name", () => {
    const own = { ...EXAMPLES[0], device: { ...EXAMPLES[0].device, name: "SECRET42" } };
    count("code_downloaded", EXAMPLES[0]);
    count("code_downloaded", own);
    expect(track.mock.calls).toEqual([["code_downloaded", { example: true }], ["code_downloaded", { example: false }]]);
  });
});
