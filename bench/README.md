# Benchmark

Compares extractions with the maps in `src/lib/examples`. It calls the providers' APIs and **costs money**, or uses
your Claude Code plan: one run over all chips takes about 1 million input tokens.

1. Download the datasheets from the manufacturers and name them after the maps, for example `tmp117.pdf`.
   Do not commit them.
2. Set the API key of each provider you test (`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`).
   Without a key, use the provider `claude-code`, for example `claude-code:claude-sonnet-4-6`. It needs a logged-in
   `claude` command.
3. Choose the models and run it:

```bash
BENCH_PDFS=/path/to/pdfs BENCH_MODELS="provider:model,provider:model" npm run benchmark
```

Set `BENCH_CHIPS=tmp117,ina219` to run only some chips.

The results go to `bench/results.json`: right and total per value type, invented entries, seconds and tokens.
Multiply the tokens by the provider's current price to get the cost. Failed extractions stay in the file.
The extracted maps are saved in `bench/maps`, which is not committed.

The maps cover 10 chips from 6 manufacturers. A person still has to compare them with the datasheets.
