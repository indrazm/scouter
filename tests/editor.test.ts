import { expect, test } from "bun:test";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ScouterApp } from "../src/app/app";
import type { EditorResult } from "../src/core/types";
import { waitForFrame, waitForText, withDirectory } from "./fixtures";

interface FakeEditor {
  readonly edits: string[];
  readonly run: (path: string) => Promise<EditorResult>;
}

function fakeEditor(
  onEdit?: (path: string) => Promise<void>,
  result: EditorResult = { ok: true, message: "" },
): FakeEditor {
  const edits: string[] = [];
  return {
    edits,
    run: async (path) => {
      await onEdit?.(path);
      edits.push(path);
      return result;
    },
  };
}

function footerRows(setup: TestRendererSetup): string[] {
  return setup
    .captureCharFrame()
    .split("\n")
    .filter((row) => row.trim())
    .slice(-2);
}

test("i hands an open .env file to the editor and shows the saved file afterwards", () =>
  withDirectory(async (directory) => {
    const path = join(directory, ".env");
    await writeFile(path, "TOKEN=old\n");
    const editor = fakeEditor((edited) => writeFile(edited, "TOKEN=new\n"));
    await using setup = await createTestRenderer({ width: 160, height: 20 });
    await using app = new ScouterApp(setup.renderer, { edit: editor.run });
    await app.open(path);
    await waitForText(setup, "1  TOKEN=old");

    expect(footerRows(setup)[1]).toContain("i edit");

    setup.mockInput.pressKey("i");
    await waitForText(setup, "1  TOKEN=new");

    expect(editor.edits).toEqual([path]);
    expect(await readFile(path, "utf8")).toBe("TOKEN=new\n");
  }));

test("i hands the highlighted .env file to the editor from the file list", () =>
  withDirectory(async (directory) => {
    const path = join(directory, ".env.local");
    await writeFile(path, "HOST=localhost\n");
    await writeFile(join(directory, "notes.txt"), "plain\n");
    const editor = fakeEditor((edited) => writeFile(edited, "HOST=example.com\n"));
    await using setup = await createTestRenderer({ width: 100, height: 20 });
    await using app = new ScouterApp(setup.renderer, { edit: editor.run });
    await app.open(directory);
    await setup.renderOnce();
    setup.mockInput.pressKey("j");
    await waitForText(setup, ".env.local");
    expect(setup.renderer.currentFocusedRenderable?.id).toBe("browser");

    setup.mockInput.pressKey("i");
    await waitForFrame(setup, () => editor.edits.length === 1, "the editor to write the file");
    await setup.renderOnce();

    expect(editor.edits).toEqual([path]);
    expect(await readFile(path, "utf8")).toBe("HOST=example.com\n");
    expect(await readFile(join(directory, "notes.txt"), "utf8")).toBe("plain\n");
    expect(setup.captureCharFrame()).toContain(".env.local");
  }));

test("i never hands other files to the editor", () =>
  withDirectory(async (directory) => {
    const path = join(directory, "config.yaml");
    await writeFile(path, "key: value\n");
    const editor = fakeEditor((edited) => writeFile(edited, "key: changed\n"));
    await using setup = await createTestRenderer({ width: 160, height: 20 });
    await using app = new ScouterApp(setup.renderer, { edit: editor.run });
    await app.open(path);
    await waitForText(setup, "1  key: value");
    expect(footerRows(setup)[1]).not.toContain("i edit");

    setup.mockInput.pressKey("i");
    await waitForText(setup, "other files stay read-only");

    expect(editor.edits).toEqual([]);
    expect(await readFile(path, "utf8")).toBe("key: value\n");
  }));

test("a failing editor is reported and leaves the open file as it was", () =>
  withDirectory(async (directory) => {
    const path = join(directory, ".env");
    await writeFile(path, "TOKEN=old\n");
    const editor = fakeEditor(undefined, { ok: false, message: "vi exited with code 1." });
    await using setup = await createTestRenderer({ width: 100, height: 20 });
    await using app = new ScouterApp(setup.renderer, { edit: editor.run });
    await app.open(path);
    await waitForText(setup, "1  TOKEN=old");

    setup.mockInput.pressKey("i");
    await waitForText(setup, "vi exited with code 1.");

    expect(editor.edits).toEqual([path]);
    expect(setup.captureCharFrame()).toContain("1  TOKEN=old");
    expect(await readFile(path, "utf8")).toBe("TOKEN=old\n");
  }));
