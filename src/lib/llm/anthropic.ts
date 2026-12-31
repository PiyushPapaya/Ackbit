import Anthropic from "@anthropic-ai/sdk";
import type { DocumentBlockParam, TextBlockParam } from "@anthropic-ai/sdk/resources/messages/messages";
import type { LLMProvider } from "@/lib/llm/types";
import { PROVIDER_MODELS } from "@/lib/llm/types";


export class AnthropicProvider implements LLMProvider {
  name = "anthropic" as const;
  usage = { input: 0, output: 0 };
  private client: Anthropic;
  constructor(key: string, client?: Anthropic, private model: string = PROVIDER_MODELS.anthropic) {
    this.client = client ?? new Anthropic({ apiKey: key });
  }
  // Long outputs must be streamed, the SDK rejects them otherwise.
  async extractFromPdf(pdf: Buffer, prompt: string): Promise<string> {
    let out = "";
    for await (const delta of this.extractFromPdfStream(pdf, prompt)) out += delta;
    return out;
  }
  async *extractFromPdfStream(pdf: Buffer, prompt: string): AsyncIterable<string> {
    const content: (DocumentBlockParam | TextBlockParam)[] = [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") } },
      { type: "text", text: prompt },
    ];
    const stream = await this.client.messages.create({
      model: this.model, max_tokens: 64000, messages: [{ role: "user", content }], stream: true,
    });
    for await (const event of stream) {
      if (event.type === "message_start") this.usage.input += event.message.usage.input_tokens;
      if (event.type === "message_delta") this.usage.output += event.usage.output_tokens;
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
  }
}
