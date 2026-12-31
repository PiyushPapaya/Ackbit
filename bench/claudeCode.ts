import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

/** Runs the same PDF and prompt through a logged-in Claude Code instead of an API key. */
export class ClaudeCodeProvider {
  usage = { input: 0, output: 0 };
  constructor(private model: string) {}

  extractFromPdf(pdf: Buffer, prompt: string): Promise<string> {
    const content = [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") } },
      { type: "text", text: prompt },
    ];
    // No tools, no thinking and no user settings, so the model sees what the API provider sends.
    const child = spawn("claude", [
      "-p", "--model", this.model, "--safe-mode", "--strict-mcp-config", "--tools", "", "--no-session-persistence",
      "--system-prompt", "Follow the user's instructions.",
      "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
    ], { cwd: tmpdir(), env: { ...process.env, MAX_THINKING_TOKENS: "0", CLAUDE_CODE_MAX_OUTPUT_TOKENS: "64000" } });

    return new Promise((resolve, reject) => {
      let out = "", err = "";
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (err += d));
      child.on("error", reject);
      child.on("close", () => {
        const events = out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
        const result = events.find((e) => e.type === "result");
        if (!result || result.is_error) return reject(new Error(result?.result ?? (err || "Claude Code gave no result.")));
        const u = result.usage;
        this.usage.input += u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens;
        this.usage.output += u.output_tokens;
        // A long answer is split over several messages, "result" holds only the last one.
        resolve(events.filter((e) => e.type === "assistant")
          .flatMap((e) => e.message.content).filter((c) => c.type === "text").map((c) => c.text).join(""));
      });
      child.stdin.end(JSON.stringify({ type: "user", message: { role: "user", content } }) + "\n");
    });
  }
}
