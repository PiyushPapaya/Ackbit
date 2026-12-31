import OpenAI from "openai";
import type { LLMProvider } from "@/lib/llm/types";
import { PROVIDER_MODELS } from "@/lib/llm/types";


export class OpenAIProvider implements LLMProvider {
  name = "openai" as const;
  usage = { input: 0, output: 0 };
  private client: OpenAI;
  constructor(key: string, client?: OpenAI, private model: string = PROVIDER_MODELS.openai) {
    this.client = client ?? new OpenAI({ apiKey: key });
  }
  async extractFromPdf(pdf: Buffer, prompt: string): Promise<string> {
    const content = [
      { type: "text", text: prompt },
      { type: "file", file: { filename: "datasheet.pdf", file_data: `data:application/pdf;base64,${pdf.toString("base64")}` } },
    ];
    const res = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: 16000,
      // OpenAI's typed content parts don't yet include "file"; payload shape is
      // verified live in the smoke test (Task 17). Cast keeps it compiling.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      messages: [{ role: "user", content: content as any }],
    });
    this.usage.input += res.usage?.prompt_tokens ?? 0;
    this.usage.output += res.usage?.completion_tokens ?? 0;
    return res.choices[0]?.message?.content ?? "";
  }
  async *extractFromPdfStream(pdf: Buffer, prompt: string): AsyncIterable<string> {
    const content = [
      { type: "text", text: prompt },
      { type: "file", file: { filename: "datasheet.pdf", file_data: `data:application/pdf;base64,${pdf.toString("base64")}` } },
    ];
    const stream = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: 16000,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      messages: [{ role: "user", content: content as any }],
      stream: true,
    });
    for await (const chunk of stream) {
      const t = chunk.choices[0]?.delta?.content;
      if (t) yield t;
    }
  }
}
