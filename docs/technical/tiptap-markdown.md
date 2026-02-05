# Markdown with Tiptap (tiptap-markdown)

> **Important**: We use the community `tiptap-markdown` extension. It’s lightweight and practical, but it is not part of the core Tiptap paid Markdown package and may have edge cases.

The Markdown extension provides bidirectional Markdown support for the Tiptap editor—parse Markdown strings into Tiptap’s JSON format and serialize editor content back to Markdown.

## [](#core-capabilities)Core Capabilities

-   **Markdown Parsing**: Convert Markdown strings to Tiptap JSON
-   **Markdown Serialization**: Export editor content as Markdown
-   **Custom Tokenizers**: Add support for custom Markdown syntax
-   **Extensible Architecture**: Each extension can define its own parsing and rendering logic
-   **Utilities to Simplify Custom Syntax Creation**: `createBlockMarkdownSpec`, `createInlineMarkdownSpec` and more
-   **HTML Support**: Parse HTML embedded in Markdown using Tiptap's existing HTML parsing

## [](#how-it-works)How It Works

The Markdown extension acts as a bridge between Markdown text and Tiptap's JSON document structure.

It extends the base editor functionality by overriding `setContent` and parsing the editor’s initial `content` so Markdown strings are converted into ProseMirror JSON automatically.

```
// Set initial content
const editor = new Editor({
  extensions: [StarterKit, Markdown],
  content: '# Hello World\n\nThis is **Markdown**!',
})

// Insert content
editor.commands.setContent('# Hello World\n\nThis is **Markdown**!')

// Serialize back to markdown
editor.storage.markdown.getMarkdown()
```

### [](#architecture)Architecture

```
Markdown String
      ↓
   markdown-it (render to HTML)
      ↓
   HTML
      ↓
   ProseMirror DOM Parser
      ↓
   Tiptap JSON
```

And in reverse:

```
Tiptap JSON
      ↓
   Extension Render Handlers
      ↓
   Markdown String
```

## [](#limitations)Limitations

The current implementation of the Markdown extension has some limitations:

-   **Comments are not supported yet**: Some advanced features like comments are not supported in Markdown. Be **cautious** when parsing Markdown content into a document that contains comments as they may be lost if replaced by Markdown content.
-   **Multiple child nodes in Tables**: Markdown tables are supported, but only one child node per cell is allowed as the Markdown syntax can't represent multiple child nodes.

## [](#why-markdown-it)Why markdown-it?

This extension integrates [markdown-it](https://github.com/markdown-it/markdown-it) as its parser:

-   **Fast and Lightweight**: Widely used, fast Markdown parser
-   **Extensible**: Supports plugins for non-standard Markdown syntax
-   **CommonMark Compliant**: Follows the CommonMark specification
-   **Battle-tested**: Widely used in production with active development

The parser renders Markdown to HTML first, which is then parsed into ProseMirror nodes. This keeps the integration simple and leverages existing HTML parsing rules.
