import type { CliRenderer } from "@opentui/core";
import { describeError } from "./files";
import type { EditorResult } from "./types";

const FALLBACK = "vi";

function editorCommand(): string[] {
  const configured = (process.env.VISUAL || process.env.EDITOR || "").trim();

  return configured ? configured.split(/\s+/) : [FALLBACK];
}

export function isEnvFile(path: string): boolean {
  return path.slice(path.lastIndexOf("/") + 1).startsWith(".env");
}

export async function editFile(renderer: CliRenderer, path: string): Promise<EditorResult> {
  const [program, ...args] = editorCommand();

  if (!program) return { ok: false, message: "Set EDITOR to your editor." };

  try {
    await renderer.suspend();
  } catch (error) {
    return { ok: false, message: `Could not hand over the terminal: ${describeError(error)}` };
  }

  let code: number | undefined;
  try {
    const child = Bun.spawn([program, ...args, path], { stdin: "inherit", stdout: "inherit", stderr: "inherit" });
    code = await child.exited;
  } catch {
    code = undefined;
  } finally {
    await resumeQuietly(renderer);
  }

  if (code === 0) return { ok: true, message: "" };

  if (code === undefined) return { ok: false, message: `Could not start ${program}. Set EDITOR to your editor.` };

  return { ok: false, message: `${program} exited with code ${code}.` };
}

async function resumeQuietly(renderer: CliRenderer): Promise<void> {
  if (renderer.isDestroyed) return;

  try {
    await renderer.resume();
  } catch {}
}
