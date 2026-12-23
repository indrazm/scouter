import { expect, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { ScouterApp } from "../src/app/app";
import { detectedLanguageFor, languageFor } from "../src/reader/code-view";
import { genericHighlights, genericProfileFor, shebangFiletype } from "../src/reader/generic-highlight";
import { theme } from "../src/ui/theme";
import { channels, createRepository, markedWords, waitForFrame, waitForText, withDirectory } from "./fixtures";

function tokens(content: string, filetype: string): [text: string, group: string][] {
  return genericHighlights(content, filetype).map(([start, end, group]) => [content.slice(start, end), group]);
}

function hasSpanColor(setup: Awaited<ReturnType<typeof createTestRenderer>>, word: string, hex: string): boolean {
  const wanted = channels(hex).join();
  return setup
    .captureSpans()
    .lines.flatMap((line) => line.spans)
    .some(
      (candidate) => candidate.text.includes(word) && Array.from(candidate.fg.buffer).slice(0, 3).join() === wanted,
    );
}

test("detects fallback code, config, markup, and extensionless shebang files without widening languageFor", () => {
  expect(shebangFiletype("/repo/script", "#!/usr/bin/env -S ruby -w\nputs 1\n")).toBe("ruby");
  expect(shebangFiletype("/repo/tool", "#!/usr/bin/python3.12\nprint(1)\n")).toBe("python");
  expect(shebangFiletype("/repo/notes.txt", "#!/usr/bin/env ruby\nputs 1\n")).toBeUndefined();
  expect(languageFor("/repo/app.rb")).toBeUndefined();
  expect(languageFor("/repo/.env.ts")).toBe("typescript");
  expect(languageFor("/repo/.env.json")).toBe("json");
  expect(detectedLanguageFor("/repo/.env.ts")).toBe("typescript");
  expect(detectedLanguageFor("/repo/.env.json")).toBe("json");
  expect(detectedLanguageFor("/repo/app.rb")).toBe("ruby");
  expect(detectedLanguageFor("/repo/.env")).toBe("dotenv");
  expect(detectedLanguageFor("/repo/.env.local")).toBe("dotenv");
  expect(detectedLanguageFor("/repo/.env.production")).toBe("dotenv");
  expect(detectedLanguageFor("/repo/icon.svg")).toBe("svg");
  expect(detectedLanguageFor("/repo/schema.graphql")).toBe("graphql");
  expect(detectedLanguageFor("/repo/query.gql")).toBe("graphql");
  expect(detectedLanguageFor("/repo/CMakeLists.txt")).toBe("cmake");
  expect(detectedLanguageFor("/repo/Justfile")).toBe("make");
  expect(detectedLanguageFor("/repo/script", "#!/usr/bin/env ruby\n")).toBe("ruby");
  expect(detectedLanguageFor("/repo/script", "#!/usr/bin/env python3\n")).toBe("python");
  expect(detectedLanguageFor("/repo/changes.patch")).toBeUndefined();
  expect(detectedLanguageFor("/repo/notes.txt")).toBeUndefined();
  expect(genericProfileFor("graphql")).toBe("code");
  expect(genericProfileFor("diff")).toBeUndefined();
  expect(genericProfileFor("scouter-plain")).toBeUndefined();
});

test("code profile highlights structure without bleeding quotes, URLs, apostrophes, or C++ directives", () => {
  const ruby = [
    "# greet user",
    "def greet(name)",
    "  MAX_COUNT = 0xff + 1.5e2 + 1..3",
    '  msg = "don\'t say \\"hi\\""',
    "  return true if name",
    "end",
  ].join("\n");
  expect(tokens(ruby, "ruby")).toEqual([
    ["# greet user", "comment"],
    ["def", "keyword"],
    ["greet", "function"],
    ["MAX_COUNT", "constant"],
    ["0xff", "number"],
    ["1.5e2", "number"],
    ["1", "number"],
    ["3", "number"],
    ['"don\'t say \\"hi\\""', "string"],
    ["return", "keyword"],
    ["true", "boolean"],
    ["if", "keyword"],
    ["end", "keyword"],
  ]);

  const cpp = [
    '#include "header.h"',
    "const char* url = https://example.com; // trailing",
    "int v2 = don't + didn't;",
  ].join("\n");
  expect(tokens(cpp, "cpp")).toEqual([
    ["include", "keyword"],
    ['"header.h"', "string"],
    ["const", "keyword"],
    ["// trailing", "comment"],
  ]);

  const sql = "-- load users\nSELECT id FROM users WHERE active = TRUE AND path = 'C:\\dir\\' AND note = 'it''s';";
  expect(tokens(sql, "sql")).toEqual([
    ["-- load users", "comment"],
    ["SELECT", "keyword"],
    ["FROM", "keyword"],
    ["WHERE", "keyword"],
    ["TRUE", "boolean"],
    ["AND", "keyword"],
    ["'C:\\dir\\'", "string"],
    ["AND", "keyword"],
    ["'it'", "string"],
    ["'s'", "string"],
  ]);

  const unclosed = 'line = "unterminated\nok = true\n';
  expect(tokens(unclosed, "ruby")).toEqual([["true", "boolean"]]);

  const emoji = '// 🚀 ok\nreturn "hi"';
  expect(tokens(emoji, "cpp")).toEqual([
    ["// 🚀 ok", "comment"],
    ["return", "keyword"],
    ['"hi"', "string"],
  ]);

  expect(tokens("# schema\ntype Query { user(id: ID): User }\n", "graphql")).toEqual([
    ["# schema", "comment"],
    ["type", "keyword"],
    ["user", "function"],
    ["ID", "constant"],
  ]);
});

test("config and markup profiles handle env, ini, xml/svg, entities, and bare comparisons", () => {
  const env = [
    "# app settings",
    'export API_KEY="secret" # token',
    "PORT=8080",
    "DEBUG=true",
    "COLOR=#fff",
    "URL=https://example.com/a#b",
    "[server]",
  ].join("\n");
  expect(tokens(env, "dotenv")).toEqual([
    ["# app settings", "comment"],
    ["export", "keyword"],
    ["API_KEY", "property"],
    ['"secret"', "string"],
    ["# token", "comment"],
    ["PORT", "property"],
    ["8080", "number"],
    ["DEBUG", "property"],
    ["true", "boolean"],
    ["COLOR", "property"],
    ["URL", "property"],
  ]);
  expect(tokens("[server]\nhost = localhost\nenabled = yes\nitems = 1,2,true;\n", "ini")).toEqual([
    ["[server]", "label"],
    ["host", "property"],
    ["enabled", "property"],
    ["yes", "boolean"],
    ["items", "property"],
    ["1", "number"],
    ["2", "number"],
    ["true", "boolean"],
  ]);

  const svg = [
    '<?xml version="1.0"?>',
    "<!-- icon -->",
    '<svg viewBox="0 0 24 24">',
    "  a < b &amp; c",
    "  <unclosed",
    '  <path d="M0 0"/>',
    "</svg>",
  ].join("\n");
  expect(tokens(svg, "svg")).toEqual([
    ['<?xml version="1.0"?>', "label"],
    ["<!-- icon -->", "comment"],
    ["svg", "tag"],
    ["viewBox", "attribute"],
    ['"0 0 24 24"', "string"],
    ["&amp;", "escape"],
    ["unclosed", "tag"],
    ["path", "tag"],
    ["d", "attribute"],
    ['"M0 0"', "string"],
    ["svg", "tag"],
  ]);
});

test("caps emitted highlights and handles repeated unclosed constructs linearly", () => {
  const dense = "return ".repeat(40_000);
  expect(genericHighlights(dense, "ruby").length).toBe(30_000);
  expect(tokens(`"${'\\"'.repeat(1_000)}\nok = true`, "ruby")).toEqual([["true", "boolean"]]);
  expect(tokens(`KEY="${'\\"'.repeat(1_000)}`, "dotenv")).toEqual([["KEY", "property"]]);
  expect(tokens("[\n".repeat(1_000), "ini")).toEqual([]);
  expect(genericHighlights("<!\n".repeat(1_000), "xml").length).toBe(1_000);
});

test("highlights fallback files in the reader, shows detected language, and keeps search marks on top", () =>
  withDirectory(async (directory) => {
    await writeFile(join(directory, "app.rb"), "def greet\n  return true\nend\n");
    await writeFile(join(directory, ".env"), 'export API_KEY="secret"\nPORT=8080\n');
    await writeFile(join(directory, "icon.svg"), '<svg viewBox="0 0 1 1"></svg>\n');
    await writeFile(join(directory, "runner"), "#!/usr/bin/env ruby\nreturn false\n");
    await writeFile(join(directory, "notes.txt"), "return plain words\n");

    await using setup = await createTestRenderer({ width: 120, height: 14 });
    await using app = new ScouterApp(setup.renderer);

    await app.open(join(directory, "app.rb"));
    await waitForText(setup, "ruby");
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.syntax.keyword), "ruby keyword colour");
    expect(hasSpanColor(setup, "greet", theme.text)).toBe(true);

    setup.mockInput.pressKey("/");
    await setup.mockInput.typeText("return");
    await waitForFrame(setup, () => markedWords(setup).length === 1, "search match on top of ruby keyword");
    setup.mockInput.pressEnter();
    await setup.renderOnce();
    setup.mockInput.pressKey("/");
    setup.mockInput.pressEscape();
    await waitForFrame(setup, () => markedWords(setup).length === 0, "search mark cleared");
    expect(hasSpanColor(setup, "return", theme.syntax.keyword)).toBe(true);

    await app.open(join(directory, ".env"));
    await waitForText(setup, "dotenv");
    await waitForFrame(setup, () => hasSpanColor(setup, "API_KEY", theme.syntax.function), "dotenv key colour");
    expect(hasSpanColor(setup, '"secret"', theme.syntax.string)).toBe(true);
    expect(hasSpanColor(setup, "8080", theme.syntax.constant)).toBe(true);

    await app.open(join(directory, "icon.svg"));
    await waitForText(setup, "svg");
    await waitForFrame(setup, () => hasSpanColor(setup, "svg", theme.syntax.keyword), "svg tag colour");
    expect(hasSpanColor(setup, "viewBox", theme.syntax.function)).toBe(true);

    await app.open(join(directory, "runner"));
    await waitForText(setup, "ruby");
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.syntax.keyword), "shebang ruby keyword colour");

    await app.open(join(directory, "notes.txt"));
    await waitForText(setup, "plain text");
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.text), "plain text stays uncoloured");
    expect(hasSpanColor(setup, "return", theme.syntax.keyword)).toBe(false);
  }));

test("highlights fallback files inside the diff view", () =>
  withDirectory(async (directory) => {
    await createRepository(directory, {
      "app.rb": "def greet\n  return false\nend\n",
      ".env": "PORT=3000\n",
      "icon.svg": '<svg viewBox="0 0 1 1"></svg>\n',
    });
    await writeFile(join(directory, "app.rb"), "def greet\n  return true\nend\n");
    await writeFile(join(directory, ".env"), 'PORT=8080\nKEY="abc"\n');
    await writeFile(join(directory, "icon.svg"), '<svg viewBox="0 0 2 2"></svg>\n');

    await using setup = await createTestRenderer({ width: 120, height: 28 });
    await using app = new ScouterApp(setup.renderer);
    await app.open(directory);
    await setup.renderOnce();
    setup.mockInput.pressKey("d");
    await waitForText(setup, "app.rb");
    await waitForText(setup, '"abc"');
    await waitForFrame(
      setup,
      () =>
        hasSpanColor(setup, "return", theme.syntax.keyword) &&
        hasSpanColor(setup, '"abc"', theme.syntax.string) &&
        hasSpanColor(setup, "viewBox", theme.syntax.function),
      "fallback highlights in diff view",
    );
  }));

test("highlights extensionless shebang diffs including line-1 replacements without a trailing newline", () =>
  withDirectory(async (directory) => {
    await createRepository(directory, { script: "plain" });
    await writeFile(join(directory, "script"), "#!/usr/bin/env ruby\nreturn true\n");
    await writeFile(join(directory, "fresh"), "#!/usr/bin/env ruby\nreturn false\n");

    await using setup = await createTestRenderer({ width: 120, height: 24 });
    await using app = new ScouterApp(setup.renderer);
    await app.open(directory);
    await setup.renderOnce();
    setup.mockInput.pressKey("d");
    await waitForText(setup, "script");
    await waitForText(setup, "fresh");
    await waitForFrame(
      setup,
      () => hasSpanColor(setup, "true", theme.syntax.constant) && hasSpanColor(setup, "false", theme.syntax.constant),
      "shebang diff highlighting",
    );
  }));

test("highlights fallback files in text search previews and rendered Markdown fences", () =>
  withDirectory(async (directory) => {
    await writeFile(join(directory, "app.rb"), "def rubyonly\n  return true\nend\n");
    await writeFile(join(directory, "notes.md"), "```ruby\ndef greet\n  return true\nend\n```\n");

    await using setup = await createTestRenderer({ width: 120, height: 18 });
    await using app = new ScouterApp(setup.renderer);
    await app.open(join(directory, "notes.md"));
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.syntax.keyword), "ruby fence in markdown");

    await app.open(directory);
    await setup.renderOnce();
    setup.mockInput.pressKey("/");
    setup.mockInput.pressTab();
    await setup.mockInput.typeText("rubyonly");
    await waitForText(setup, "preview");
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.syntax.keyword), "ruby keyword in preview");
  }));

test("refreshing an open extensionless file updates highlights and footer when a shebang is added or removed", () =>
  withDirectory(async (directory) => {
    const script = join(directory, "runner");
    await writeFile(script, "return plain\n");

    await using setup = await createTestRenderer({ width: 120, height: 14 });
    await using app = new ScouterApp(setup.renderer);
    await app.open(directory);
    await app.open(script);
    await waitForText(setup, "plain text");
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.text), "initial plain text");

    await writeFile(script, "#!/usr/bin/env ruby\nreturn true\n");
    await waitForText(setup, "ruby", 6_000);
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.syntax.keyword), "shebang added");

    await writeFile(script, "return plain again\n");
    await waitForText(setup, "plain text", 6_000);
    await waitForFrame(setup, () => hasSpanColor(setup, "return", theme.text), "shebang removed");
  }));
