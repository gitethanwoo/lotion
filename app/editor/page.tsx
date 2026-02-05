"use client";

import { useEffect, useState } from "react";
import { EditorContent, type Editor } from "@tiptap/react";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { Image } from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Markdown } from "tiptap-markdown";
import { ChangesPanel } from "@/components/ChangesPanel";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Minus,
  Link as LinkIcon,
  Image as ImageIcon,
  Table as TableIcon,
  Undo,
  Redo,
  Diff,
} from "lucide-react";

const SAMPLE_MARKDOWN = `# GPS & Location Tracking

- Status: Completed
- Owner: Claude
- Started: 2026-01-07
- Completed: 2026-01-07

## Objective

Implement GPS tracking for mileage calculation and detention tracking.

## Stories

- [x] **M1**: Driver prompted to grant location permission on first trip
- [x] **M2**: Driver can see practical miles (optimal route)
- [ ] **M3**: Driver can see driven miles (GPS-tracked)

## Plan

1. Install and configure \`expo-location\`
2. Create \`src/services/location.ts\` service
3. Update Convex schema

> Tip: Use task lists and headings to validate formatting.`;

const editorExtensions = [
  StarterKit.configure({
    heading: {
      levels: [1, 2, 3],
    },
    link: {
      openOnClick: false,
      HTMLAttributes: {
        class: "text-primary underline",
      },
    },
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
  }),
  Image,
  Table.configure({
    resizable: true,
  }),
  TableRow,
  TableHeader,
  TableCell,
  Markdown.configure({
    html: false,
    transformPastedText: true,
    transformCopiedText: true,
  }),
];

export default function EditorPlaygroundPage() {
  const [markdownInput, setMarkdownInput] = useState(SAMPLE_MARKDOWN);
  const [markdownOutput, setMarkdownOutput] = useState("");
  const [baseline, setBaseline] = useState(SAMPLE_MARKDOWN);
  const [showChanges, setShowChanges] = useState(false);

  const editor = useEditor({
    extensions: editorExtensions,
    content: SAMPLE_MARKDOWN,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "ProseMirror min-h-full w-full p-6",
        "data-testid": "tiptap-content",
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      const storage = editor.storage as {
        markdown?: { getMarkdown: () => string };
      };
      setMarkdownOutput(storage.markdown?.getMarkdown() ?? "");
    };
    update();
    editor.on("update", update);
    return () => {
      editor.off("update", update);
    };
  }, [editor]);

  const renderMarkdown = () => {
    setBaseline(markdownInput);
    editor?.commands.setContent(markdownInput);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b px-6 py-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">Markdown Playground</h1>
          <p className="text-sm text-muted-foreground">
            Non-auth editor at <span className="font-mono">/editor</span> for
            Playwright + markdown sanity checks.
          </p>
        </div>
      </header>
      <div className="flex flex-col gap-6 p-6 lg:flex-row">
        <section className="w-full space-y-3 lg:w-96">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Markdown Input</h2>
            <span className="text-xs text-muted-foreground">
              data-testid=&quot;markdown-input&quot;
            </span>
          </div>
          <textarea
            data-testid="markdown-input"
            className="min-h-[320px] w-full rounded-md border bg-background p-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            value={markdownInput}
            onChange={(event) => setMarkdownInput(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              data-testid="render-markdown"
              onClick={renderMarkdown}
              disabled={!editor}
            >
              Render markdown
            </Button>
            <Button
              variant="ghost"
              onClick={() => setMarkdownInput(SAMPLE_MARKDOWN)}
            >
              Reset sample
            </Button>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Markdown Output
              </h3>
              <span className="text-xs text-muted-foreground">
                data-testid=&quot;markdown-output&quot;
              </span>
            </div>
            <pre
              data-testid="markdown-output"
              className="max-h-[260px] overflow-auto rounded-md border bg-muted/40 p-3 text-xs"
            >
              {markdownOutput}
            </pre>
          </div>
        </section>
        <section className="flex min-h-[480px] w-full flex-1 flex-col overflow-hidden rounded-md border bg-background">
          <div className="flex items-center justify-between border-b px-3 py-2 text-sm">
            <span className="font-medium">Editor</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowChanges((current) => !current)}
              disabled={!editor}
            >
              <Diff className="h-4 w-4 mr-2" />
              {showChanges ? "Hide changes" : "View changes"}
            </Button>
          </div>
          <ChangesPanel
            open={showChanges}
            editor={editor}
            baseline={baseline}
            title="Markdown changes"
            leftLabel="Baseline"
            rightLabel="Current"
          />
          <EditorPlaygroundToolbar editor={editor} />
          <EditorContent
            editor={editor}
            className="flex-1 overflow-auto"
            data-testid="editor-surface"
          />
        </section>
      </div>
    </div>
  );
}

function EditorPlaygroundToolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null;

  const addLink = () => {
    const url = window.prompt("Enter URL:");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  const addImage = () => {
    const url = window.prompt("Enter image URL:");
    if (url) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  };

  const addTable = () => {
    editor
      .chain()
      .focus()
      .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
      .run();
  };

  return (
    <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 p-2">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        title="Undo"
      >
        <Undo className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        title="Redo"
      >
        <Redo className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <Button
        variant={editor.isActive("heading", { level: 1 }) ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        title="Heading 1"
      >
        <Heading1 className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("heading", { level: 2 }) ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        title="Heading 2"
      >
        <Heading2 className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("heading", { level: 3 }) ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        title="Heading 3"
      >
        <Heading3 className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <Button
        variant={editor.isActive("bold") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleBold().run()}
        title="Bold"
      >
        <Bold className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("italic") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        title="Italic"
      >
        <Italic className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("strike") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        title="Strikethrough"
      >
        <Strikethrough className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("code") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleCode().run()}
        title="Inline Code"
      >
        <Code className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <Button
        variant={editor.isActive("bulletList") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        title="Bullet List"
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("orderedList") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        title="Numbered List"
      >
        <ListOrdered className="h-4 w-4" />
      </Button>
      <Button
        variant={editor.isActive("taskList") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        title="Task List"
      >
        <CheckSquare className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <Button
        variant={editor.isActive("blockquote") ? "secondary" : "ghost"}
        size="icon"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        title="Quote"
      >
        <Quote className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        title="Horizontal Rule"
      >
        <Minus className="h-4 w-4" />
      </Button>

      <Separator orientation="vertical" className="mx-1 h-6" />

      <Button
        variant={editor.isActive("link") ? "secondary" : "ghost"}
        size="icon"
        onClick={addLink}
        title="Add Link"
      >
        <LinkIcon className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={addImage} title="Add Image">
        <ImageIcon className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={addTable} title="Insert Table">
        <TableIcon className="h-4 w-4" />
      </Button>
    </div>
  );
}
