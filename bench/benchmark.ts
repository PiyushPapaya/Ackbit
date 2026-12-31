// Runs real extractions and costs money. See bench/README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { ClaudeCodeProvider } from "./claudeCode";
import { compareMaps, SCORES } from "@/lib/benchmark/compareMaps";
import { EXAMPLES } from "@/lib/examples";
import { extractRegisterMap } from "@/lib/extract/extractRegisterMap";
import { deviceSlug } from "@/lib/generate/sanitize";
import { AnthropicProvider } from "@/lib/llm/anthropic";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAIProvider } from "@/lib/llm/openai";
import { PROVIDER_ENV, type LLMProvider, type ProviderName } from "@/lib/llm/types";

const { BENCH_PDFS, BENCH_MODELS, BENCH_CHIPS } = process.env;
const PARALLEL = 5;

function create(name: ProviderName | "claude-code", model: string): Pick<LLMProvider, "usage" | "extractFromPdf"> {
  if (name === "claude-code") return new ClaudeCodeProvider(model);
  const key = process.env[PROVIDER_ENV[name]];
  if (!key) throw new Error(`${PROVIDER_ENV[name]} is not set.`);
  if (name === "anthropic") return new AnthropicProvider(key, undefined, model);
  if (name === "openai") return new OpenAIProvider(key, undefined, model);
  return new GeminiProvider(key, fetch, model);
}

it("benchmark", async () => {
  if (!BENCH_PDFS || !BENCH_MODELS) throw new Error("Set BENCH_PDFS and BENCH_MODELS, see bench/README.md.");
  mkdirSync("bench/maps", { recursive: true });
  const results: Record<string, unknown>[] = [];
  const jobs = BENCH_MODELS.split(",").flatMap((entry) => EXAMPLES.map((truth) => ({ entry, truth })))
    .filter(({ truth }) => !BENCH_CHIPS || BENCH_CHIPS.split(",").includes(deviceSlug(truth.device.name)));

  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { entry, truth } = job;
      const [name, model] = entry.trim().split(":") as [ProviderName | "claude-code", string];
      const chip = deviceSlug(truth.device.name);
      const path = `${BENCH_PDFS}/${chip}.pdf`;
      if (!existsSync(path)) { console.log(`skipped, no ${path}`); continue; }
      const llm = create(name, model);
      const start = Date.now();
      // A failed extraction is a result too.
      const res = await extractRegisterMap(readFileSync(path), (p, pdf) => llm.extractFromPdf(pdf, p))
        .catch((e: Error) => ({ ok: false as const, error: e.message }));
      if (res.ok) writeFileSync(`bench/maps/${model}-${chip}.json`, JSON.stringify(res.map, null, 2));
      const row = {
        model, chip: truth.device.name, seconds: Math.round((Date.now() - start) / 1000), tokens: llm.usage,
        ...(res.ok ? { score: compareMaps(truth, res.map) } : { error: res.error }),
      };
      results.push(row);
      console.log(model, row.chip, `${row.seconds}s`, JSON.stringify(row.tokens),
        "score" in row ? SCORES.map((k) => `${k} ${row.score![k].right}/${row.score![k].total}`).join(", ") : `FAILED ${row.error}`);
      writeFileSync("bench/results.json", JSON.stringify(results, null, 2));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, work));
});
