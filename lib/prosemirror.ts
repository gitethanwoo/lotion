import { Schema } from "prosemirror-model";
import { schema as basicSchema } from "prosemirror-schema-basic";
import { defaultMarkdownParser, MarkdownParser } from "prosemirror-markdown";

// Create a schema that matches Tiptap StarterKit
const schema = new Schema({
  nodes: basicSchema.spec.nodes,
  marks: basicSchema.spec.marks,
});

// Use the default markdown parser
const markdownParser = defaultMarkdownParser;

/**
 * Convert markdown string to ProseMirror JSON
 */
export function markdownToProseMirrorJSON(markdown: string): string {
  try {
    const doc = markdownParser.parse(markdown);
    if (!doc) {
      return createEmptyDoc();
    }
    return JSON.stringify(doc.toJSON());
  } catch (error) {
    console.error("Error parsing markdown:", error);
    // Return empty document on error
    return createEmptyDoc();
  }
}

/**
 * Create an empty ProseMirror document JSON
 */
export function createEmptyDoc(): string {
  return JSON.stringify({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [],
      },
    ],
  });
}
