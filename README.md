<div align="center">

<img src="src/app/icon.svg" width="60" alt="Ackbit logo" />

# Ackbit

**See the datasheet line behind every value. Then download the C driver.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-ackbit.vercel.app-3ddc91?style=flat-square)](https://ackbit.vercel.app)
&nbsp;
[![CI](https://img.shields.io/github/actions/workflow/status/PiyushPapaya/Ackbit/ci.yml?branch=master&style=flat-square&label=CI)](https://github.com/PiyushPapaya/Ackbit/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript)
![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-38bdf8?style=flat-square&logo=tailwindcss)
![License](https://img.shields.io/badge/license-MIT-8b97a3?style=flat-square)

[**Live demo →**](https://ackbit.vercel.app)

</div>

<br/>

<img src="docs/media/hero-desktop.png" alt="Ackbit landing page" width="100%" />

<br/>

<details>
<summary><b>See the full landing page</b></summary>
<br/>
<img src="docs/media/landing-full.png" alt="Full Ackbit landing page, scrolled top to bottom" width="100%" />
</details>

<br/>

Ackbit reads the datasheet of an I²C or SPI chip with an LLM and proposes a **register map**. You
check it register by register, next to the datasheet. Then Ackbit generates a C header and a driver
with typed getters and setters. If you approve every proposed init step, the driver also gets an
`init()` function. The C comes from **fixed templates**, not from the model. The model can still
misread a value, and then the code is wrong too. That is why you check the map first.

It is made for sensors and other peripheral chips with clear register tables. It is not made for MCU
reference manuals.

---

## What it does

- **Evidence for each value.** The model has to quote the datasheet for each address, reset value and
  field. Ackbit [searches the PDF text](src/lib/evidence/match.ts) for the quote and shows "found in
  datasheet", "not found" or "edited by you". "Found" for a field means that its name is in the quote.
  It does not prove the bit position, so compare that yourself.
- **Checks without a model.** A [validator](src/lib/validate/validateMap.ts) finds overlapping fields,
  duplicate addresses, values that do not fit and impossible init steps. Errors block the code.
- **One fact, three places.** Select a bit field, and the same yellow marks the field, its passage in the
  datasheet and its lines in the generated C.
- **Review by keyboard.** `N` next, `P` previous, `A` approve, `E` edit, arrow keys for bit fields, `/` search,
  `Ctrl+Z` undo, `Ctrl+K` for every command, `?` for this list. Errors come first, then values without evidence.
- **Same map, same code.** All C is built by pure [template functions](src/lib/generate/) in your browser.
- **Compiled in tests.** Generated C is built with `-std=c99 -Wall -Wextra -Werror` and run against
  a mock bus, for 8-, 16-, 24- and 32-bit registers in both byte orders.
- **Your work stays in the browser.** It is saved after each edit. The download contains the map as
  JSON, which you can open again later. "Save map as JSON" in the command menu does this at any time.

---

## Screenshots

| Review | Generated files |
|---|---|
| <img src="docs/media/cockpit-verify.png" alt="Register list, bit-field diagram and datasheet quote" /> | <img src="docs/media/cockpit-code.png" alt="Generated C header" /> |

| Extraction | Mobile |
|---|---|
| <img src="docs/media/extract-progress.png" alt="Progress of an extraction" /> | <img src="docs/media/hero-mobile.png" alt="Review on a phone" width="280" /> |

> The screenshots show the prepared [TI TMP117](https://www.ti.com/product/TMP117) example. The extraction
> was recorded with simulated server events.

---

## How it works

1. The browser sends the PDF to `/api/extract`, which passes it to the model and streams the progress.
2. The reply is checked against a [Zod schema](src/lib/schema/registerMap.ts).
3. The browser opens the same PDF with pdf.js and looks for each quote.
4. You correct and approve the registers.
5. The browser generates the C files.

---

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zod, pdf.js, Shiki, Vitest.

---

## Getting started

```bash
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev                        # http://localhost:3000
```

**Environment variables** (`.env.local`):

- **At least one provider key** (used server-side for extraction):
  - `GEMINI_API_KEY`: Google Gemini (`gemini-2.5-flash`), the **free** path.
  - `ANTHROPIC_API_KEY`: Anthropic (`claude-sonnet-4-6`).
  - `OPENAI_API_KEY`: OpenAI (`gpt-4o`), **paid**.

Uploads and extracted maps are not stored on the server. Requests without an own key are limited to
5 per hour and IP address. That counter lives in memory, so set a Vercel Firewall rule as well.

### Providers

Pick the provider below the upload field. Key resolution per request is:
**your BYOK key** (if supplied) → the server's `.env` default → a friendly typed error. Your own
key goes in the field next to the provider; BYOK keys are **never stored or
logged** and are sent only to the provider you chose for that one request.

Each provider's env var accepts a **comma-separated list of keys** (e.g. `key1,key2,key3`). The
app round-robins across the pool on every request and automatically rotates to the next key and
retries once if the active key comes back rate-limited (HTTP 429).

| Provider  | Model               | Notes                                   |
|-----------|---------------------|-----------------------------------------|
| Gemini    | `gemini-2.5-flash`  | Free tier, native PDF. The demo path.   |
| Anthropic | `claude-sonnet-4-6` | Native PDF reading.                     |
| OpenAI    | `gpt-4o`            | Paid; base64 PDF file part.             |

---

## Scripts

```bash
npm run dev      # dev server (Turbopack)
npm run build    # production build
npm run test     # vitest suite, compile tests need gcc or CC="..."
npm run lint     # eslint
npm run benchmark  # real extractions, costs money, see bench/README.md
```

---

## Project structure

```
src/
├─ app/
│  ├─ api/extract/      # SSE streaming extraction route
│  ├─ opengraph-image   # branded social card
│  └─ page.tsx          # client state machine (stage, map, files)
├─ components/          # Landing, Extraction, Review and its panes
└─ lib/
   ├─ schema/           # the register map
   ├─ extract/          # PDF → validated map (with one retry)
   ├─ evidence/         # finds quotes in the PDF
   ├─ validate/         # rules that check a map without a model
   ├─ review/           # edits, undo, order, autosave
   ├─ generate/         # map → C header and driver
   ├─ benchmark/        # scores an extraction against a checked map
   ├─ examples/         # maps transcribed from the datasheets
   └─ llm/              # Anthropic, OpenAI and Gemini behind one interface
bench/                  # runs the benchmark
hardware/tmp117/        # board test for the TMP117 driver
```

---

## Benchmark

One run on 2026-12-31 with `claude-sonnet-4-6`, the Anthropic model Ackbit uses. 10 chips from 6 manufacturers.
A value inside a missing register or field counts as wrong.

| Chip | Registers found | Register resets | Fields found | Field access | Field resets | Time |
|---|---|---|---|---|---|---|
| TMP117 | 10/10 | 10/10 | 19/19 | 19/19 | 19/19 | 72 s |
| BME280 | 14/56 | 14/56 | 11/11 | 11/11 | 11/11 | 79 s |
| LIS3DH | 42/42 | 42/42 | 117/117 | 98/117 | 76/117 | 169 s |
| INA219 | 6/6 | 6/6 | 6/11 | 5/11 | 4/11 | 84 s |
| MCP23017 | 21/21 | 21/21 | 27/27 | 25/27 | 25/27 | 98 s |
| ADS1115 | 4/4 | 4/4 | 12/12 | 12/12 | 12/12 | 48 s |
| MCP9808 | 8/8 | 8/8 | 25/25 | 25/25 | 25/25 | 67 s |
| STTS22H | 7/7 | 7/7 | 15/15 | 15/15 | 10/15 | 62 s |
| VEML7700 | 8/8 | 7/8 | 11/11 | 9/11 | 7/11 | 46 s |
| PCA9685 | 75/76 | 73/76 | 119/119 | 119/119 | 119/119 | 216 s |
| **All** | **195/238** | **192/238** | **362/367** | **338/367** | **308/367** | |

What went wrong:

- **BME280:** all 42 calibration registers are missing. They are only mentioned in a note.
- **INA219:** numbered bits such as `BADC4` to `BADC1` became single fields instead of one 4-bit field.
- **Unknown resets:** where the datasheet gives no reset value, the model often wrote 0 for the fields.
- **Clear on read:** some registers were called cleared by reading although the reference map says read-only.
- No register address was invented.

Limits: the reference maps were transcribed with the help of an AI model and not yet compared with the datasheets by
a person. The run went through Claude Code, not the API, so the result can differ slightly. Gemini and OpenAI have
not been measured. Raw numbers are in [`bench/results.json`](bench/results.json).

---

## Not done yet

- The reference maps have not been compared with the datasheets by a person.
- The generated TMP117 driver compiles for an Arduino Uno but has not been tested on a board.
- PDFs above about 4 MB fail on Vercel, which limits the size of a request.
- No CMSIS-SVD export. SVD describes memory-mapped registers with byte offsets. On chips like the
  TMP117 each address holds 16 bits, so the registers would overlap.

---

## License

[MIT](LICENSE) © Piyush Nagpal

<div align="center">
<sub>Built with Next.js · <a href="https://ackbit.vercel.app">ackbit.vercel.app</a></sub>
</div>
