// Runs real extractions and costs money. See bench/README.md.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { compareMaps, SCORES } from "@/lib/benchmark/compareMaps";
import { EXAMPLES } from "@/lib/examples";
import { extractRegisterMap } from "@/lib/extract/extractRegisterMap";
import { deviceSlug } from "@/lib/generate/sanitize";
import { AnthropicProvider } from "@/lib/llm/anthropic";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAIProvider } from "@/lib/llm/openai";
import { PROVIDER_ENV, type LLMProvider, type ProviderName } from "@/lib/llm/types";

const { BENCH_PDFS, BENCH_MODELS } = process.env;

function create(name: ProviderName, model: string): LLMProvider {
  const key = process.env[PROVIDER_ENV[name]];
  if (!key) throw new Error(`${PROVIDER_ENV[name]} is not set.`);
  if (name === "anthropic") return new AnthropicProvider(key, undefined, model);
  if (name === "openai") return new OpenAIProvider(key, undefined, model);
  return new GeminiProvider(key, fetch, model);
}

it("benchmark", async () => {
  if (!BENCH_PDFS || !BENCH_MODELS) throw new Error("Set BENCH_PDFS and BENCH_MODELS, see bench/README.md.");
  const results: Record<string, unknown>[] = [];
  for (const entry of BENCH_MODELS.split(",")) {
    const [name, model] = entry.trim().split(":") as [ProviderName, string];
    for (const truth of EXAMPLES) {
      const path = `${BENCH_PDFS}/${deviceSlug(truth.device.name)}.pdf`;
      if (!existsSync(path)) { console.log(`skipped, no ${path}`); continue; }
      const llm = create(name, model);
      const start = Date.now();
      // A failed extraction is a result too.
      const res = await extractRegisterMap(readFileSync(path), (p, pdf) => llm.extractFromPdf(pdf, p))
        .catch((e: Error) => ({ ok: false as const, error: e.message }));
      const row = {
        model, chip: truth.device.name, seconds: Math.round((Date.now() - start) / 1000), tokens: llm.usage,
        ...(res.ok ? { score: compareMaps(truth, res.map) } : { error: res.error }),
      };
      results.push(row);
      console.log(model, row.chip, `${row.seconds}s`, JSON.stringify(row.tokens),
        "score" in row ? SCORES.map((k) => `${k} ${row.score![k].right}/${row.score![k].total}`).join(", ") : `FAILED ${row.error}`);
      writeFileSync("bench/results.json", JSON.stringify(results, null, 2));
    }
  }
});
