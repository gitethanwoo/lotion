"use client";

import { useEffect, useRef, useState } from "react";
import { Editor as TiptapEditor } from "@tiptap/core";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { MergeView } from "@codemirror/merge";

function setContent(view: EditorView | undefined, content: string) {
  if (!view) return;
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: content },
  });
}

export function ChangesPanel({
  open,
  editor,
  baseline,
  title = "Unsaved changes",
  leftLabel = "Git (last sync)",
  rightLabel = "Current",
}: {
  open: boolean;
  editor: TiptapEditor | null;
  baseline: string | undefined;
  title?: string;
  leftLabel?: string;
  rightLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mergeRef = useRef<MergeView | null>(null);
  const [currentMarkdown, setCurrentMarkdown] = useState("");
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      const storage = editor.storage as { markdown?: { getMarkdown: () => string } };
      const current = storage.markdown?.getMarkdown() ?? "";
      setCurrentMarkdown(current);
      if (baseline !== undefined) {
        setHasChanges(current !== baseline);
      }
    };

    update();
    editor.on("update", update);
    return () => editor.off("update", update);
  }, [editor, baseline]);

  useEffect(() => {
    if (open) return;
    mergeRef.current?.destroy();
    mergeRef.current = null;
    if (containerRef.current) {
      containerRef.current.innerHTML = "";
    }
  }, [open]);

  useEffect(() => {
    if (!open || baseline === undefined || !hasChanges || !containerRef.current) return;

    if (!mergeRef.current) {
      mergeRef.current = new MergeView({
        parent: containerRef.current,
        orientation: "a-b",
        gutter: true,
        a: {
          doc: baseline,
          extensions: [EditorState.readOnly.of(true), EditorView.lineWrapping],
        },
        b: {
          doc: currentMarkdown,
          extensions: [EditorState.readOnly.of(true), EditorView.lineWrapping],
        },
      });
    }
  }, [open, baseline, hasChanges, currentMarkdown]);

  useEffect(() => {
    if (!open || !mergeRef.current) return;
    setContent(mergeRef.current.a, baseline ?? "");
  }, [open, baseline]);

  useEffect(() => {
    if (!open || !mergeRef.current) return;
    setContent(mergeRef.current.b, currentMarkdown);
  }, [open, currentMarkdown]);

  if (!open || baseline === undefined) return null;

  return (
    <section className="border-b bg-muted/10">
      <div className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="px-4 pb-4">
        {!hasChanges ? (
          <div className="rounded-md border bg-background p-4 text-sm text-muted-foreground">
            No differences detected.
          </div>
        ) : (
          <div className="rounded-md border bg-background">
            <div className="grid gap-0 border-b md:grid-cols-2">
              <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {leftLabel}
              </div>
              <div className="border-t px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:border-l md:border-t-0">
                {rightLabel}
              </div>
            </div>
            <div ref={containerRef} className="cm-merge-container" />
          </div>
        )}
      </div>
    </section>
  );
}
