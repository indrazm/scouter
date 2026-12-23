import type { SimpleHighlight } from "@opentui/core";
import { isEnvFile } from "../core/editor";

export type GenericProfile = "code" | "config" | "markup";

const MAX_HIGHLIGHTS = 30_000;
const MAX_ENTITY_LENGTH = 12;

const EXTRA_FILETYPES: Record<string, string> = {
  awk: "awk",
  cfg: "cfg",
  cmake: "cmake",
  conf: "conf",
  cr: "crystal",
  csproj: "xml",
  env: "dotenv",
  fish: "fish",
  frag: "glsl",
  gd: "gdscript",
  gleam: "gleam",
  glsl: "glsl",
  gql: "graphql",
  graphql: "graphql",
  hcl: "hcl",
  m: "objc",
  mm: "objc",
  nim: "nim",
  odin: "odin",
  plist: "xml",
  prisma: "prisma",
  properties: "properties",
  proto: "proto",
  rss: "xml",
  sol: "solidity",
  svg: "svg",
  tf: "hcl",
  tfvars: "hcl",
  vert: "glsl",
  wgsl: "wgsl",
  xhtml: "xml",
  xsd: "xml",
  atom: "xml",
};

const EXTRA_BASENAMES: Record<string, string> = {
  ".editorconfig": "ini",
  ".gitconfig": "ini",
  ".npmrc": "ini",
  "cmakelists.txt": "cmake",
  justfile: "make",
  procfile: "conf",
};

const SHEBANG_FILETYPES: Record<string, string> = {
  awk: "awk",
  bash: "bash",
  bun: "javascript",
  dash: "bash",
  deno: "javascript",
  elixir: "elixir",
  fish: "fish",
  julia: "julia",
  ksh: "bash",
  lua: "lua",
  node: "javascript",
  nodejs: "javascript",
  perl: "perl",
  php: "php",
  pwsh: "powershell",
  python: "python",
  rscript: "r",
  ruby: "ruby",
  sh: "bash",
  swift: "swift",
  zsh: "bash",
};

const CODE_FILETYPES = new Set([
  "awk",
  "clojure",
  "cmake",
  "cpp",
  "crystal",
  "csharp",
  "dart",
  "elixir",
  "erlang",
  "fish",
  "fsharp",
  "gdscript",
  "gleam",
  "glsl",
  "graphql",
  "groovy",
  "haskell",
  "hcl",
  "julia",
  "kotlin",
  "less",
  "lua",
  "make",
  "nim",
  "objc",
  "ocaml",
  "odin",
  "perl",
  "php",
  "powershell",
  "prisma",
  "proto",
  "r",
  "ruby",
  "sass",
  "scala",
  "scss",
  "solidity",
  "sql",
  "swift",
  "wgsl",
]);

const CONFIG_FILETYPES = new Set(["cfg", "conf", "dotenv", "ini", "properties"]);

const MARKUP_FILETYPES = new Set(["astro", "handlebars", "svelte", "svg", "vue", "xml", "xsl"]);

const HASH_COMMENTS = new Set([
  "awk",
  "cmake",
  "crystal",
  "elixir",
  "fish",
  "gdscript",
  "graphql",
  "hcl",
  "julia",
  "make",
  "nim",
  "perl",
  "php",
  "powershell",
  "r",
  "ruby",
]);

const DASH_COMMENTS = new Set(["haskell", "lua", "sql"]);
const SEMICOLON_COMMENTS = new Set(["clojure"]);
const PERCENT_COMMENTS = new Set(["erlang"]);
const NO_SLASH_COMMENTS = new Set([
  "awk",
  "clojure",
  "cmake",
  "crystal",
  "elixir",
  "erlang",
  "fish",
  "gdscript",
  "graphql",
  "haskell",
  "julia",
  "lua",
  "make",
  "nim",
  "ocaml",
  "perl",
  "powershell",
  "r",
  "ruby",
  "sql",
]);
const NO_BLOCK_COMMENTS = new Set([
  "awk",
  "clojure",
  "cmake",
  "crystal",
  "elixir",
  "erlang",
  "fish",
  "gdscript",
  "graphql",
  "haskell",
  "julia",
  "lua",
  "make",
  "nim",
  "ocaml",
  "perl",
  "powershell",
  "r",
  "ruby",
]);

const KEYWORDS = new Set([
  "abstract",
  "alias",
  "and",
  "async",
  "await",
  "begin",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "def",
  "default",
  "defn",
  "delete",
  "do",
  "done",
  "elif",
  "else",
  "elsif",
  "end",
  "ensure",
  "enum",
  "except",
  "export",
  "extends",
  "fi",
  "final",
  "finally",
  "fn",
  "for",
  "foreach",
  "from",
  "func",
  "function",
  "if",
  "impl",
  "implements",
  "import",
  "in",
  "include",
  "interface",
  "internal",
  "let",
  "local",
  "loop",
  "match",
  "module",
  "mut",
  "my",
  "namespace",
  "new",
  "next",
  "not",
  "or",
  "override",
  "package",
  "private",
  "proc",
  "protected",
  "protocol",
  "pub",
  "public",
  "raise",
  "require",
  "rescue",
  "return",
  "self",
  "static",
  "struct",
  "sub",
  "super",
  "switch",
  "then",
  "this",
  "throw",
  "trait",
  "try",
  "type",
  "union",
  "unless",
  "until",
  "use",
  "using",
  "val",
  "var",
  "virtual",
  "when",
  "where",
  "while",
  "with",
  "yield",
]);

const SQL_KEYWORDS = new Set([
  "alter",
  "and",
  "as",
  "asc",
  "begin",
  "between",
  "by",
  "case",
  "commit",
  "constraint",
  "create",
  "default",
  "delete",
  "desc",
  "distinct",
  "drop",
  "else",
  "end",
  "exists",
  "foreign",
  "from",
  "group",
  "having",
  "in",
  "index",
  "inner",
  "insert",
  "into",
  "is",
  "join",
  "key",
  "left",
  "like",
  "limit",
  "not",
  "offset",
  "on",
  "or",
  "order",
  "outer",
  "primary",
  "references",
  "right",
  "rollback",
  "select",
  "set",
  "table",
  "then",
  "union",
  "update",
  "values",
  "view",
  "when",
  "where",
  "with",
]);

const BOOLEANS = new Set(["False", "None", "True", "false", "nil", "none", "null", "nullptr", "true", "undefined"]);
const SQL_BOOLEANS = new Set(["false", "null", "true"]);
const CONFIG_BOOLEANS = new Set(["false", "no", "null", "off", "on", "true", "yes"]);

export function extraFiletypeFor(path: string): string | undefined {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const lowerName = name.toLowerCase();

  if (isEnvFile(path)) return "dotenv";

  if (EXTRA_BASENAMES[lowerName]) return EXTRA_BASENAMES[lowerName];

  const dot = lowerName.lastIndexOf(".");
  const extension = dot >= 0 ? lowerName.slice(dot + 1) : "";
  return extension ? EXTRA_FILETYPES[extension] : undefined;
}

export function shebangFiletype(path: string, content: string | undefined): string | undefined {
  if (!content || !content.startsWith("#!")) return undefined;

  const name = path.slice(path.lastIndexOf("/") + 1);

  if (name.includes(".")) return undefined;

  const end = lineEnd(content, 2);
  const header = content.slice(2, end).trim();
  const parts = header.split(/\s+/);
  let target = parts[0] ?? "";

  if (target.endsWith("/env") || target === "env") {
    let index = 1;
    while (index < parts.length && (parts[index] ?? "").startsWith("-")) index += 1;
    target = parts[index] ?? "";
  }

  const bin = target.slice(target.lastIndexOf("/") + 1).toLowerCase();
  const normalized = bin.replace(/\d+(?:\.\d+)*$/, "");
  return SHEBANG_FILETYPES[bin] ?? SHEBANG_FILETYPES[normalized];
}

export function genericProfileFor(filetype: string): GenericProfile | undefined {
  if (CODE_FILETYPES.has(filetype)) return "code";

  if (CONFIG_FILETYPES.has(filetype)) return "config";

  if (MARKUP_FILETYPES.has(filetype)) return "markup";

  return undefined;
}

export function genericHighlights(content: string, filetype: string): SimpleHighlight[] {
  const profile = genericProfileFor(filetype);

  if (!profile || !content) return [];

  if (profile === "config") return scanConfig(content, filetype);

  if (profile === "markup") return scanMarkup(content);

  return scanCode(content, filetype);
}

function pushRange(highlights: SimpleHighlight[], start: number, end: number, group: string): void {
  if (end > start && highlights.length < MAX_HIGHLIGHTS) highlights.push([start, end, group]);
}

function isSpace(code: number): boolean {
  return code === 32 || code === 9;
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function isHexDigit(code: number): boolean {
  return isDigit(code) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102);
}

function isWordStart(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

function isWordPart(code: number): boolean {
  return isWordStart(code) || isDigit(code);
}

function isAllCapsConstant(word: string): boolean {
  if (word.length < 2) return false;

  const first = word.charCodeAt(0);

  if (first < 65 || first > 90) return false;

  for (let i = 1; i < word.length; i += 1) {
    const code = word.charCodeAt(i);

    if (!(code >= 65 && code <= 90) && !isDigit(code) && code !== 95) return false;
  }
  return true;
}

function lineEnd(content: string, from: number): number {
  const nl = content.indexOf("\n", from);
  return nl >= 0 ? nl : content.length;
}

function findClosingQuote(content: string, start: number, quote: number, escapes: boolean): number {
  for (let i = start + 1; i < content.length; i += 1) {
    const code = content.charCodeAt(i);

    if (code === 10) return -1;

    if (escapes && code === 92) {
      i += 1;

      if (i < content.length && content.charCodeAt(i) === 10) return -1;

      continue;
    }

    if (code === quote) return i;
  }
  return -1;
}

function scanNumber(content: string, start: number): number {
  let i = start;
  const first = content.charCodeAt(i);

  if (first === 48 && i + 1 < content.length) {
    const prefix = content.charCodeAt(i + 1);

    if (prefix === 120 || prefix === 88) {
      i += 2;
      while (i < content.length && (isHexDigit(content.charCodeAt(i)) || content.charCodeAt(i) === 95)) i += 1;
      return i;
    }

    if (prefix === 98 || prefix === 66) {
      i += 2;
      while (
        i < content.length &&
        (content.charCodeAt(i) === 48 || content.charCodeAt(i) === 49 || content.charCodeAt(i) === 95)
      )
        i += 1;
      return i;
    }

    if (prefix === 111 || prefix === 79) {
      i += 2;
      while (
        i < content.length &&
        ((content.charCodeAt(i) >= 48 && content.charCodeAt(i) <= 55) || content.charCodeAt(i) === 95)
      )
        i += 1;
      return i;
    }
  }

  while (i < content.length && (isDigit(content.charCodeAt(i)) || content.charCodeAt(i) === 95)) i += 1;

  if (i + 1 < content.length && content.charCodeAt(i) === 46 && isDigit(content.charCodeAt(i + 1))) {
    i += 1;
    while (i < content.length && (isDigit(content.charCodeAt(i)) || content.charCodeAt(i) === 95)) i += 1;
  }

  if (i < content.length && (content.charCodeAt(i) === 101 || content.charCodeAt(i) === 69)) {
    let exp = i + 1;

    if (exp < content.length && (content.charCodeAt(exp) === 43 || content.charCodeAt(exp) === 45)) exp += 1;

    if (exp < content.length && isDigit(content.charCodeAt(exp))) {
      i = exp;
      while (i < content.length && isDigit(content.charCodeAt(i))) i += 1;
    }
  }

  return i;
}

function scanCode(content: string, filetype: string): SimpleHighlight[] {
  const highlights: SimpleHighlight[] = [];
  const allowSlash = !NO_SLASH_COMMENTS.has(filetype);
  const allowBlock = !NO_BLOCK_COMMENTS.has(filetype);
  const allowHash = HASH_COMMENTS.has(filetype);
  const allowDash = DASH_COMMENTS.has(filetype);
  const allowSemicolon = SEMICOLON_COMMENTS.has(filetype);
  const allowPercent = PERCENT_COMMENTS.has(filetype);
  const isSql = filetype === "sql";

  let i = 0;
  let failDouble = -1;
  let failSingle = -1;
  let failBacktick = -1;
  while (i < content.length && highlights.length < MAX_HIGHLIGHTS) {
    const code = content.charCodeAt(i);
    const prev = i > 0 ? content.charCodeAt(i - 1) : 10;
    const next = i + 1 < content.length ? content.charCodeAt(i + 1) : 0;
    const afterBreak = prev === 10 || isSpace(prev);

    if (allowSlash && code === 47 && next === 47 && prev !== 58) {
      const end = lineEnd(content, i + 2);
      pushRange(highlights, i, end, "comment");
      i = end;
      continue;
    }

    if (allowBlock && code === 47 && next === 42) {
      const close = content.indexOf("*/", i + 2);
      const end = close >= 0 ? close + 2 : content.length;
      pushRange(highlights, i, end, "comment");
      i = end;
      continue;
    }

    if (allowHash && code === 35 && afterBreak) {
      const end = lineEnd(content, i + 1);
      pushRange(highlights, i, end, "comment");
      i = end;
      continue;
    }

    if (allowDash && code === 45 && next === 45) {
      const third = i + 2 < content.length ? content.charCodeAt(i + 2) : 10;

      if (third === 10 || isSpace(third) || third === 45) {
        const end = lineEnd(content, i + 2);
        pushRange(highlights, i, end, "comment");
        i = end;
        continue;
      }
    }

    if (allowSemicolon && code === 59 && afterBreak) {
      const end = lineEnd(content, i + 1);
      pushRange(highlights, i, end, "comment");
      i = end;
      continue;
    }

    if (allowPercent && code === 37 && afterBreak) {
      const end = lineEnd(content, i + 1);
      pushRange(highlights, i, end, "comment");
      i = end;
      continue;
    }

    if (code === 34 || code === 96 || (code === 39 && !isWordPart(prev))) {
      const failedUntil = code === 34 ? failDouble : code === 39 ? failSingle : failBacktick;

      if (i < failedUntil) {
        i += 1;
        continue;
      }

      const close = findClosingQuote(content, i, code, !isSql || code !== 39);

      if (close >= 0) {
        pushRange(highlights, i, close + 1, "string");
        i = close + 1;
        continue;
      }

      const eol = lineEnd(content, i + 1);

      if (code === 34) failDouble = eol;
      else if (code === 39) failSingle = eol;
      else failBacktick = eol;

      i += 1;
      continue;
    }

    if (isDigit(code) && !isWordPart(prev)) {
      const end = scanNumber(content, i);
      pushRange(highlights, i, end, "number");
      i = end;
      continue;
    }

    if (isWordStart(code)) {
      let end = i + 1;
      while (end < content.length && isWordPart(content.charCodeAt(end))) end += 1;
      const word = content.slice(i, end);

      if (isSql) {
        const lower = word.toLowerCase();

        if (SQL_BOOLEANS.has(lower)) pushRange(highlights, i, end, "boolean");
        else if (SQL_KEYWORDS.has(lower)) pushRange(highlights, i, end, "keyword");
        else if (end < content.length && content.charCodeAt(end) === 40) pushRange(highlights, i, end, "function");
      } else if (KEYWORDS.has(word)) {
        pushRange(highlights, i, end, "keyword");
      } else if (BOOLEANS.has(word)) {
        pushRange(highlights, i, end, "boolean");
      } else if (end < content.length && content.charCodeAt(end) === 40) {
        pushRange(highlights, i, end, "function");
      } else if (isAllCapsConstant(word)) {
        pushRange(highlights, i, end, "constant");
      }

      i = end;
      continue;
    }

    i += 1;
  }

  return highlights;
}

function isConfigBoundary(code: number): boolean {
  return code === 0 || code === 10 || isSpace(code) || code === 44 || code === 59;
}

function isConfigKeyPart(code: number): boolean {
  return isWordPart(code) || code === 45 || code === 46;
}

function scanConfigValue(content: string, start: number, end: number, highlights: SimpleHighlight[]): void {
  let i = start;
  let failDouble = false;
  let failSingle = false;
  while (i < end && highlights.length < MAX_HIGHLIGHTS) {
    const code = content.charCodeAt(i);
    const prev = i > 0 ? content.charCodeAt(i - 1) : 10;

    if ((code === 35 || code === 59) && (prev === 10 || isSpace(prev))) {
      pushRange(highlights, i, end, "comment");
      return;
    }

    if (code === 34 || code === 39) {
      const alreadyFailed = code === 34 ? failDouble : failSingle;

      if (alreadyFailed) {
        i += 1;
        continue;
      }

      const close = findClosingQuote(content, i, code, true);

      if (close >= 0 && close < end) {
        pushRange(highlights, i, close + 1, "string");
        i = close + 1;
        continue;
      }

      if (code === 34) failDouble = true;
      else failSingle = true;

      i += 1;
      continue;
    }

    const valueBoundary = isSpace(prev) || prev === 61 || prev === 58 || prev === 44;

    if (isDigit(code) && valueBoundary) {
      const numEnd = scanNumber(content, i);
      const after = numEnd < end ? content.charCodeAt(numEnd) : 0;

      if (numEnd <= end && isConfigBoundary(after)) {
        pushRange(highlights, i, numEnd, "number");
        i = numEnd;
        continue;
      }
    }

    if (isWordStart(code) && valueBoundary) {
      let wordEnd = i + 1;
      while (wordEnd < end && isWordPart(content.charCodeAt(wordEnd))) wordEnd += 1;
      const after = wordEnd < end ? content.charCodeAt(wordEnd) : 0;
      const word = content.slice(i, wordEnd).toLowerCase();

      if (isConfigBoundary(after) && CONFIG_BOOLEANS.has(word)) pushRange(highlights, i, wordEnd, "boolean");

      i = wordEnd;
      continue;
    }

    i += 1;
  }
}

function scanConfig(content: string, filetype: string): SimpleHighlight[] {
  const highlights: SimpleHighlight[] = [];
  const allowSections = filetype === "ini" || filetype === "conf" || filetype === "cfg";
  const allowColon = filetype === "properties" || filetype === "conf" || filetype === "cfg";

  let lineStart = 0;
  while (lineStart < content.length && highlights.length < MAX_HIGHLIGHTS) {
    const end = lineEnd(content, lineStart);
    let i = lineStart;
    while (i < end && isSpace(content.charCodeAt(i))) i += 1;

    if (i < end) {
      const first = content.charCodeAt(i);

      if (first === 35 || first === 59) {
        pushRange(highlights, i, end, "comment");
      } else if (allowSections && first === 91) {
        let close = -1;
        for (let j = i + 1; j < end; j += 1) {
          if (content.charCodeAt(j) === 93) {
            close = j;
            break;
          }
        }

        if (close > i) pushRange(highlights, i, close + 1, "label");
      } else {
        let keyStart = i;

        if (content.startsWith("export ", i)) {
          pushRange(highlights, i, i + 6, "keyword");
          keyStart = i + 6;
          while (keyStart < end && isSpace(content.charCodeAt(keyStart))) keyStart += 1;
        }

        if (keyStart < end && isWordStart(content.charCodeAt(keyStart))) {
          let keyEnd = keyStart + 1;
          while (keyEnd < end && isConfigKeyPart(content.charCodeAt(keyEnd))) keyEnd += 1;
          let sep = keyEnd;
          while (sep < end && isSpace(content.charCodeAt(sep))) sep += 1;
          const sepCode = sep < end ? content.charCodeAt(sep) : 0;

          if (sepCode === 61 || (allowColon && sepCode === 58)) {
            pushRange(highlights, keyStart, keyEnd, "property");
            scanConfigValue(content, sep + 1, end, highlights);
          } else {
            scanConfigValue(content, i, end, highlights);
          }
        } else {
          scanConfigValue(content, i, end, highlights);
        }
      }
    }

    lineStart = end + 1;
  }

  return highlights;
}

function isTagNamePart(code: number): boolean {
  return isWordPart(code) || code === 45 || code === 58 || code === 46;
}

function scanEntity(content: string, start: number): number {
  const limit = Math.min(content.length, start + MAX_ENTITY_LENGTH);
  for (let i = start + 1; i < limit; i += 1) {
    const code = content.charCodeAt(i);

    if (code === 59) return i > start + 1 ? i + 1 : -1;

    if (!isWordPart(code) && code !== 35) return -1;
  }
  return -1;
}

function scanTag(content: string, start: number, highlights: SimpleHighlight[]): number {
  let i = start + 1;

  if (i < content.length && content.charCodeAt(i) === 47) i += 1;

  if (i >= content.length || !isWordStart(content.charCodeAt(i))) return start + 1;

  const nameStart = i;
  while (i < content.length && isTagNamePart(content.charCodeAt(i))) i += 1;
  pushRange(highlights, nameStart, i, "tag");

  while (i < content.length && highlights.length < MAX_HIGHLIGHTS) {
    const code = content.charCodeAt(i);

    if (code === 60) return i;

    if (code === 62) return i + 1;

    if (code === 47 && i + 1 < content.length && content.charCodeAt(i + 1) === 62) return i + 2;

    if (code === 34 || code === 39) {
      const close = findClosingQuote(content, i, code, false);

      if (close >= 0) {
        pushRange(highlights, i, close + 1, "string");
        i = close + 1;
        continue;
      }

      i += 1;
      continue;
    }

    if (isWordStart(code) || code === 58) {
      let attrEnd = i + 1;
      while (attrEnd < content.length && isTagNamePart(content.charCodeAt(attrEnd))) attrEnd += 1;
      pushRange(highlights, i, attrEnd, "attribute");
      i = attrEnd;
      continue;
    }

    i += 1;
  }

  return i;
}

function scanMarkup(content: string): SimpleHighlight[] {
  const highlights: SimpleHighlight[] = [];
  let noCloseAngle = false;
  let i = 0;
  while (i < content.length && highlights.length < MAX_HIGHLIGHTS) {
    const code = content.charCodeAt(i);

    if (code === 60) {
      if (content.startsWith("<!--", i)) {
        const close = content.indexOf("-->", i + 4);
        const end = close >= 0 ? close + 3 : content.length;
        pushRange(highlights, i, end, "comment");
        i = end;
        continue;
      }

      const next = i + 1 < content.length ? content.charCodeAt(i + 1) : 0;

      if (next === 63 || next === 33) {
        let end: number;

        if (noCloseAngle) {
          end = lineEnd(content, i + 2);
        } else {
          const close = content.indexOf(">", i + 2);

          if (close >= 0) {
            end = close + 1;
          } else {
            noCloseAngle = true;
            end = lineEnd(content, i + 2);
          }
        }

        pushRange(highlights, i, end, "label");
        i = end;
        continue;
      }

      if (next === 47 || isWordStart(next)) {
        i = scanTag(content, i, highlights);
        continue;
      }
    }

    if (code === 38) {
      const entityEnd = scanEntity(content, i);

      if (entityEnd >= 0) {
        pushRange(highlights, i, entityEnd, "escape");
        i = entityEnd;
        continue;
      }
    }

    i += 1;
  }

  return highlights;
}
