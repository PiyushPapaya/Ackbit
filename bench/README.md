# Benchmark

Compares extractions with the maps in `src/lib/examples`. It calls the providers' APIs and **costs money**.

1. Download the datasheets from the manufacturers and name them `tmp117.pdf`, `bme280.pdf`, `lis3dh.pdf`,
   `ina219.pdf` and `mcp23017.pdf`. Do not commit them.
2. Set the API key of each provider you test (`ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`).
3. Choose the models and run it:

```bash
BENCH_PDFS=/path/to/pdfs BENCH_MODELS="provider:model,provider:model" npm run benchmark
```

The results go to `bench/results.json`: right and total per value type, invented entries, seconds and tokens.
Multiply the tokens by the provider's current price to get the cost. Failed extractions stay in the file.

The maps must be compared with the datasheets by a person before any number is published. That has not
happened yet, and the target is 10 chips from 5 manufacturers; there are 5 chips from 4 so far.
