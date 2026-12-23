import {
  CodeRenderable,
  LineNumberRenderable,
  MarkdownRenderable,
  SyntaxStyle,
  TextBufferRenderable,
  TreeSitterClient,
  pathToFiletype,
  type CliRenderer,
  type Renderable,
  type ScrollBoxRenderable,
  type SimpleHighlight,
} from "@opentui/core";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Document } from "../core/types";
import { extraFiletypeFor, genericHighlights, genericProfileFor, shebangFiletype } from "./generic-highlight";
import { extraLanguages, registerGrammars } from "./grammars";
import { MATCH_GROUP, PLAIN_FILETYPE, markMatches, matchStyle } from "./match-style";
import { theme } from "../ui/theme";

const supportedLanguages = new Set([
  "javascript",
  "javascriptreact",
  "typescript",
  "typescriptreact",
  "markdown",
  "markdown_inline",
  "zig",
  ...extraLanguages,
]);

const EXTRA_EXTENSIONS: Record<string, string> = { nix: "nix", dockerfile: "dockerfile" };

function detectFiletype(path: string, content?: string): string | undefined {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";

  if (name.startsWith("Dockerfile.")) return "dockerfile";

  const detected = EXTRA_EXTENSIONS[extension] ?? pathToFiletype(path) ?? extraFiletypeFor(path);

  if (detected) return detected;

  return shebangFiletype(path, content);
}

export function languageFor(path: string): string | undefined {
  const detected = detectFiletype(path);
  return detected && supportedLanguages.has(detected) ? detected : undefined;
}

export function detectedLanguageFor(path: string, content?: string): string | undefined {
  const detected = detectFiletype(path, content);

  if (!detected) return undefined;

  return supportedLanguages.has(detected) || genericProfileFor(detected) ? detected : undefined;
}

class HighlightClient extends TreeSitterClient {
  override async highlightOnce(
    content: string,
    filetype: string,
  ): Promise<{ highlights?: SimpleHighlight[]; warning?: string; error?: string }> {
    if (supportedLanguages.has(filetype)) return super.highlightOnce(content, filetype);

    return { highlights: genericHighlights(content, filetype) };
  }
}

type StyleMap = Parameters<typeof SyntaxStyle.fromStyles>[0];

function syntaxStyles(): StyleMap {
  const { syntax, text } = theme;
  return {
    default: { fg: text },
    keyword: { fg: syntax.keyword, bold: true },
    string: { fg: syntax.string },
    comment: { fg: syntax.comment, italic: true },
    number: { fg: syntax.constant },
    boolean: { fg: syntax.constant },
    constant: { fg: syntax.constant },
    function: { fg: syntax.function },
    type: { fg: syntax.constant },
    constructor: { fg: syntax.constant },
    variable: { fg: text },
    property: { fg: syntax.function },
    operator: { fg: syntax.keyword },
    punctuation: { fg: syntax.punctuation },
    tag: { fg: syntax.keyword },
    attribute: { fg: syntax.function },
    escape: { fg: syntax.constant },
    label: { fg: syntax.constant },
    namespace: { fg: syntax.constant },
    "markup.heading": { fg: syntax.function, bold: true },
    ...Object.fromEntries(
      Array.from({ length: 6 }, (_, index) => [`markup.heading.${index + 1}`, { fg: syntax.function, bold: true }]),
    ),
    "markup.bold": { bold: true },
    "markup.strong": { bold: true },
    "markup.italic": { italic: true },
    "markup.raw": { fg: syntax.string },
    "markup.link": { fg: syntax.function, underline: true },
    [MATCH_GROUP]: matchStyle(),
  };
}

function applySelectionTint(node: Renderable): void {
  if (node instanceof TextBufferRenderable) {
    node.selectionBg = theme.selectionBg;
    node.selectionFg = undefined;
  }

  for (const child of node.getChildren()) applySelectionTint(child);
}

export class CodeView {
  readonly syntax: { style: SyntaxStyle; readonly client: TreeSitterClient };
  private readonly client: TreeSitterClient;
  private style: SyntaxStyle;
  private readonly code: CodeRenderable;
  private readonly lines: LineNumberRenderable;
  private readonly preview: MarkdownRenderable;
  private viewer?: ScrollBoxRenderable;
  private closing?: Promise<void>;
  private wrap = false;
  private document?: Document;
  private codeSynced = false;
  private previewSynced = false;
  private source = false;
  private needle?: string;
  private activeLine?: number;

  constructor(
    private readonly renderer: CliRenderer,
    private readonly options: { onLayout?: () => void } = {},
  ) {
    this.style = SyntaxStyle.fromStyles(syntaxStyles(), renderer.nativeScene);
    this.client = new HighlightClient({
      dataPath: join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "scouter"),
    });
    registerGrammars(this.client);
    this.syntax = { style: this.style, client: this.client };
    this.code = new CodeRenderable(renderer, {
      id: "document",
      content: "",
      syntaxStyle: this.style,
      treeSitterClient: this.client,
      fg: theme.text,
      selectionBg: theme.selectionBg,
      wrapMode: "none",
      flexShrink: 0,
      conceal: false,
      drawUnstyledText: true,
    });
    this.lines = new LineNumberRenderable(renderer, {
      id: "document-with-lines",
      target: this.code,
      minWidth: 3,
      paddingRight: 2,
      fg: theme.dim,
      bg: "transparent",
      flexShrink: 0,
      showLineNumbers: false,
      onSizeChange: () => this.options.onLayout?.(),
    });
    this.preview = new MarkdownRenderable(renderer, {
      id: "document-preview",
      content: "",
      syntaxStyle: this.style,
      treeSitterClient: this.client,
      fg: theme.text,
      width: "100%",
      flexShrink: 0,
      paddingLeft: 2,
      paddingRight: 2,
      renderBlock: (_block, context) => {
        const node = context.defaultRender();

        if (node) applySelectionTint(node);

        return node;
      },
      onSizeChange: () => this.options.onLayout?.(),
    });
    this.preview.visible = false;
  }

  restyle(): SyntaxStyle {
    const previous = this.style;
    this.style = SyntaxStyle.fromStyles(syntaxStyles(), this.renderer.nativeScene);
    this.syntax.style = this.style;
    this.code.syntaxStyle = this.style;
    this.preview.syntaxStyle = this.style;
    this.code.fg = theme.text;
    this.code.selectionBg = theme.selectionBg;
    this.preview.fg = theme.text;
    applySelectionTint(this.preview);
    this.lines.fg = theme.dim;
    this.paintActiveLine();
    return previous;
  }

  setActiveLine(line: number | undefined): void {
    if (line === this.activeLine) return;

    this.activeLine = line;
    this.paintActiveLine();
  }

  private paintActiveLine(): void {
    if (this.activeLine === undefined) {
      this.lines.clearAllLineColors();
      return;
    }

    this.lines.setLineColors(new Map([[this.activeLine, { gutter: theme.targetGutter, content: theme.targetBg }]]));
  }

  mount(viewer: ScrollBoxRenderable): void {
    this.viewer = viewer;
    viewer.add(this.lines);
    viewer.add(this.preview);
  }

  setWrap(wrap: boolean): void {
    this.wrap = wrap;
    this.code.wrapMode = wrap ? "word" : "none";
    this.code.flexShrink = wrap ? 1 : 0;
    this.lines.flexShrink = wrap ? 1 : 0;
    this.lines.width = wrap ? "100%" : "auto";
    this.fitContent();
  }

  private fitContent(): void {
    if (!this.viewer) return;

    const fill = this.wrap || this.previewing;
    this.viewer.contentOptions = fill
      ? { flexDirection: "column", width: "100%" }
      : { flexDirection: "column", width: "auto" };
    this.viewer.scrollTo({ x: 0, y: this.viewer.scrollTop });
  }

  setHighlight(query: string | undefined): void {
    if (this.needle === query) return;

    this.needle = query;

    if (!this.document) return;

    if (this.previewing) {
      this.codeSynced = false;
      return;
    }

    if (!this.codeSynced) return;

    const language = detectedLanguageFor(this.document.path, this.document.text);
    this.code.filetype =
      this.document.lineCount === 0 ? undefined : (language ?? (this.needle ? PLAIN_FILETYPE : undefined));
    this.code.onHighlight = markMatches(this.needle);
  }

  get isMarkdown(): boolean {
    return this.document !== undefined && languageFor(this.document.path) === "markdown";
  }

  get previewing(): boolean {
    return this.isMarkdown && !this.source && (this.document?.lineCount ?? 0) > 0;
  }

  toggleSource(): boolean {
    if (this.isMarkdown) this.source = !this.source;

    this.present();
    return this.previewing;
  }

  show(document: Document): string | undefined {
    const language = detectedLanguageFor(document.path, document.text);

    if (document.path !== this.document?.path) this.source = false;

    this.document = document;
    this.codeSynced = false;
    this.previewSynced = false;
    this.present();
    return language;
  }

  hide(): void {
    this.document = undefined;
    this.codeSynced = false;
    this.previewSynced = false;
    this.preview.visible = false;
    this.lines.visible = false;
  }

  private present(): void {
    const document = this.document;

    if (!document) return;

    this.preview.visible = this.previewing;
    this.lines.visible = !this.previewing;

    if (this.previewing) {
      if (!this.previewSynced) {
        this.preview.content = document.text;
        this.previewSynced = true;
      }

      this.fitContent();
      return;
    }

    if (!this.codeSynced) {
      const language = detectedLanguageFor(document.path, document.text);
      this.code.filetype =
        document.lineCount === 0 ? undefined : (language ?? (this.needle ? PLAIN_FILETYPE : undefined));
      this.code.onHighlight = markMatches(this.needle);
      this.code.content = document.lineCount === 0 ? "(empty file)" : document.text.replace(/\n$/, "");
      this.lines.showLineNumbers = document.lineCount > 0;
      this.codeSynced = true;
    }

    this.fitContent();
  }

  destroy(): Promise<void> {
    if (this.closing) return this.closing;

    this.lines.destroyRecursively();
    this.preview.destroyRecursively();
    this.style.destroy();
    this.closing = this.client.destroy();
    return this.closing;
  }
}
