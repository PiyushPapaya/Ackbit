import { describe, it, expect } from "vitest";
import { EXAMPLES } from "@/lib/examples";
import { validateMap } from "@/lib/validate/validateMap";

describe("examples", () => {
  it.each(EXAMPLES.map((m) => [m.device.name, m] as const))("%s passes validation without a finding", (_n, map) => {
    expect(validateMap(map)).toEqual([]);
  });
});
