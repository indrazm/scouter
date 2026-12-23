# 0045: Generic syntax highlighting without a grammar

## Context

Files without a bundled or vendored tree-sitter grammar—including Ruby, C++, SQL, PHP, `.env`, `.ini`, `.conf`, XML/SVG, and extensionless scripts with a shebang—opened as flat plain text in both the reader and the diff view. Vendoring grammars for every language would bloat the install (0014 already skipped C++ and Ruby for size), and adding a regex highlighting library would bring a new dependency (0001) and ReDoS risk on untrusted files.

## Decision

Add a small, dependency-free, single-pass linear scanner (`src/reader/generic-highlight.ts`) with three profiles—`code`, `config`, and `markup`—that emits OpenTUI `SimpleHighlight[]` ranges using the existing `SyntaxStyle` groups.

- **Gating.** Only languages recognized by OpenTUI's `pathToFiletype`, a small extension/basename list (including `.env` via `isEnvFile`, `.svg`, `.conf`, `.tf`, `CMakeLists.txt`, `Justfile`), or an extensionless file's `#!` shebang are highlighted. `.txt`, `.patch`, and unknown files stay plain text.
- **Footer.** `detectedLanguageFor` feeds the reader footer so recognized files show their detected name (such as `ruby`, `dotenv`, or `svg`). `languageFor` remains strictly for real tree-sitter grammars.
- **Integration.** `HighlightClient` subclasses `TreeSitterClient` and overrides `highlightOnce`: real grammars go to the parser worker, fallback filetypes run the scanner locally without a worker round-trip, and `PLAIN_FILETYPE` returns empty highlights immediately. This covers the reader, search preview, `DiffRenderable` (which does not expose `onHighlight`), and fenced blocks in rendered Markdown.
- **Safety and restraint.** Quotes are line-bounded so an unclosed quote never bleeds across a file, failed quote scans are memoized per line/quote character, config section and markup declaration scans avoid rescanning past the line or after a missing `>`, `//` after `:` and inline `#` without whitespace are skipped, punctuation and operators are left uncolored, and output is capped at 30,000 ranges to keep `treeSitterToTextChunks` fast on large files.

## Consequences

- Common languages without a grammar get readable highlighting in both the reader and diffs with no new dependencies and no extra install size.
- The scanner is heuristic and intentionally shallow: multi-line strings and language-specific grammar subtleties are not modeled.
- Overriding `highlightOnce` relies on non-streaming `CodeRenderable` calling that public method. If a future OpenTUI release switches to `createBuffer`, `HighlightClient` will need to follow.
- Search matches (`search.match`, specificity 2) automatically layer on top of generic groups (specificity 1), and clearing search keeps the fallback filetype active.
