import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** C compiler command. Set CC to override, e.g. CC="C:/zig/zig.exe cc" on Windows. */
const [bin, ...prefix] = (process.env.CC ?? "gcc").split(" ");
/** Optional command that runs the compiled program, for cross compilers. */
const runner = process.env.CC_RUN?.split(" ") ?? [];

export const hasCompiler = spawnSync(bin, [...prefix, "--version"]).status === 0;

const FLAGS = ["-std=c99", "-Wall", "-Wextra", "-Werror"];

/** Compile the files together and run the program. Rejects on any warning or non-zero exit. */
export async function compileAndRun(files: { name: string; content: string }[]): Promise<void> {
  const dir = mkdtempSync(path.join(tmpdir(), "ackbit-cc-"));
  const run = (cmd: string, args: string[]) =>
    exec(cmd, args, { cwd: dir }).catch((e) => {
      throw new Error(`${e.message}\n${e.stdout}${e.stderr}`);
    });
  try {
    for (const f of files) writeFileSync(path.join(dir, f.name), f.content);
    const sources = files.map((f) => f.name).filter((n) => n.endsWith(".c"));
    await run(bin, [...prefix, ...FLAGS, "-o", "test.exe", ...sources]);
    const [cmd, ...args] = [...runner, path.join(dir, "test.exe")];
    await run(cmd, args);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}
