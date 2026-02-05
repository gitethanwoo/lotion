"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTiptapSync } from "@convex-dev/prosemirror-sync/tiptap";
import { Editor as TiptapEditor } from "@tiptap/core";
import { EditorProvider, useCurrentEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { Image } from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Markdown } from "tiptap-markdown";
import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/components/ui/skeleton";
import { EditorToolbar } from "./EditorToolbar";
import { useMutation } from "convex/react";
import { Id } from "@/convex/_generated/dataModel";
import { Loader2 } from "lucide-react";

interface EditorProps {
  syncId: string;
  documentId: Id<"documents">;
  initialMarkdown?: string; // Markdown from document.initialContent
  onContentChange?: (markdown: string) => void;
  onEditorReady?: (editor: TiptapEditor | null) => void;
}

function EditorInner({
  onContentChange,
  documentId,
  rawMarkdown,
  onEditorReady,
}: {
  onContentChange?: (markdown: string) => void;
  documentId: Id<"documents">;
  rawMarkdown: string | null;
  onEditorReady?: (editor: TiptapEditor | null) => void;
}) {
  const { editor } = useCurrentEditor();
  const markDirty = useMutation(api.documents.markDirty);
  const markClean = useMutation(api.documents.markClean);
  const hasMigrated = useRef(false);

  useEffect(() => {
    if (!editor) return;
    onEditorReady?.(editor);
    return () => {
      onEditorReady?.(null);
    };
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) return;

    const handleUpdate = () => {
      // Get markdown content using tiptap-markdown extension
      const storage = editor.storage as { markdown?: { getMarkdown: () => string } };
      const markdown = storage.markdown?.getMarkdown() ?? "";
      onContentChange?.(markdown);
      // Mark document as dirty
      markDirty({ documentId });
    };

    editor.on("update", handleUpdate);
    return () => {
      editor.off("update", handleUpdate);
    };
  }, [editor, onContentChange, documentId, markDirty]);

  useEffect(() => {
    if (!editor || !rawMarkdown || hasMigrated.current) return;
    hasMigrated.current = true;
    editor.commands.setContent(rawMarkdown);
    void markClean({ documentIds: [documentId] });
  }, [editor, rawMarkdown, markClean, documentId]);

  return null;
}

// Extensions for the editor (needed for markdown parsing)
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

export function Editor({
  syncId,
  documentId,
  initialMarkdown,
  onContentChange,
  onEditorReady,
}: EditorProps) {
  const sync = useTiptapSync(api.sync, syncId);
  const rawMarkdown = useMemo(() => {
    const content = sync.initialContent;
    if (!content || content.type !== "doc") return null;
    const nodes = Array.isArray(content.content) ? content.content : [];
    if (nodes.length === 0) return null;

    const lines: string[] = [];
    for (const node of nodes) {
      if (node?.type !== "paragraph") return null;
      const paragraphContent = Array.isArray(node.content) ? node.content : [];
      let line = "";
      for (const child of paragraphContent) {
        if (child?.type === "text") {
          if (Array.isArray(child.marks) && child.marks.length > 0) return null;
          line += child.text ?? "";
          continue;
        }
        if (child?.type === "hardBreak") {
          line += "\n";
          continue;
        }
        return null;
      }
      lines.push(line);
    }

    const text = lines.join("\n");
    if (!text) return null;
    return text;
  }, [sync.initialContent]);

  // Convert markdown to ProseMirror JSON for initialization
  const initialProseMirrorContent = useMemo(() => {
    if (!initialMarkdown) {
      return { type: "doc", content: [{ type: "paragraph" }] };
    }

    if (typeof window === "undefined") {
      return { type: "doc", content: [{ type: "paragraph" }] };
    }

    const editor = new TiptapEditor({
      extensions: editorExtensions,
      content: initialMarkdown,
      editable: false,
    });
    const json = editor.getJSON();
    editor.destroy();
    return json;
  }, [initialMarkdown]);

  // Initialize sync document if it doesn't exist and we have initial content
  useEffect(() => {
    if (sync.initialContent === null && initialMarkdown !== undefined) {
      // Create the sync document with initial content
      sync.create(initialProseMirrorContent);
    }
  }, [sync.initialContent, initialMarkdown, sync, initialProseMirrorContent]);

  if (sync.isLoading) {
    return <EditorSkeleton />;
  }

  if (sync.initialContent === null) {
    // Document doesn't exist yet - initializing
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <EditorProvider
        immediatelyRender={false}
        content={sync.initialContent}
        extensions={[
          ...editorExtensions,
          sync.extension,
        ]}
        editorContainerProps={{
          className: "flex-1 overflow-auto",
        }}
        editorProps={{
          attributes: {
            class: "ProseMirror min-h-full w-full p-6",
          },
        }}
        slotBefore={<EditorToolbar />}
      >
        <EditorInner
          onContentChange={onContentChange}
          documentId={documentId}
          rawMarkdown={rawMarkdown}
          onEditorReady={onEditorReady}
        />
      </EditorProvider>
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="flex flex-col h-full p-4 space-y-4">
      <div className="flex space-x-2">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-8 w-8" />
      </div>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
