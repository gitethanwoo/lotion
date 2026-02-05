"use client";

// Force dynamic rendering - this page uses Convex hooks
export const dynamic = "force-dynamic";

import { use, useState, useCallback, useRef } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Editor } from "@/components/Editor";
import { PresenceAvatars } from "@/components/PresenceAvatars";
import { PublishButton } from "@/components/PublishButton";
import { ChangesPanel } from "@/components/ChangesPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Editor as TiptapEditor } from "@tiptap/core";
import { FileText, RotateCcw, Diff } from "lucide-react";

export default function DocumentPage({
  params,
}: {
  params: Promise<{ repoId: string; path?: string[] }>;
}) {
  const { repoId, path } = use(params);
  const documentPath = path ? "/" + path.join("/") : null;

  // Get first document if no path specified
  const documents = useQuery(api.documents.list, {
    repoId: repoId as Id<"repos">,
  });

  const document = useQuery(
    api.documents.getByPath,
    documentPath
      ? { repoId: repoId as Id<"repos">, path: documentPath }
      : "skip"
  );

  // Get GitHub token for git operations
  const githubToken = useQuery(api.userTokens.getToken, { provider: "github" }) as { accessToken: string } | null | undefined;
  const token = githubToken?.accessToken || "";

  const [editorInstance, setEditorInstance] = useState<TiptapEditor | null>(null);

  // Store markdown content for each document
  const contentRef = useRef<Map<string, { markdown: string; frontmatter: string | null }>>(new Map());

  const handleContentChange = useCallback(
    (docId: Id<"documents">, frontmatter: string | null) =>
      (markdown: string) => {
        contentRef.current.set(docId, { markdown, frontmatter });
      },
    []
  );

  const getDocumentContent = useCallback(
    (docId: Id<"documents">) => {
      return contentRef.current.get(docId) || null;
    },
    []
  );

  // If no path specified, redirect to first document or show empty state
  if (!documentPath) {
    if (documents === undefined) {
      return <LoadingSkeleton />;
    }

    if (documents.length === 0) {
      return <EmptyState />;
    }

    // Show first document
    const firstDoc = documents[0] as typeof documents[0] & { initialContent?: string };
    return (
      <div className="h-full flex flex-col">
      <DocumentHeader
        repoId={repoId as Id<"repos">}
        document={firstDoc}
        getDocumentContent={getDocumentContent}
        token={token}
        editor={editorInstance}
      />
        <div className="flex-1 overflow-hidden">
          <Editor
            syncId={firstDoc.syncId}
            documentId={firstDoc._id}
            initialMarkdown={firstDoc.initialContent}
            onContentChange={handleContentChange(firstDoc._id, firstDoc.frontmatter ?? null)}
            onEditorReady={setEditorInstance}
          />
        </div>
      </div>
    );
  }

  if (document === undefined) {
    return <LoadingSkeleton />;
  }

  if (document === null) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold">Document not found</h2>
          <p className="text-muted-foreground mt-2">
            The file "{documentPath}" doesn't exist in this repository.
          </p>
        </div>
      </div>
    );
  }

  const typedDocument = document as typeof document & { initialContent?: string };

  return (
    <div className="h-full flex flex-col">
      <DocumentHeader
        repoId={repoId as Id<"repos">}
        document={typedDocument}
        getDocumentContent={getDocumentContent}
        token={token}
        editor={editorInstance}
      />
      <div className="flex-1 overflow-hidden">
        <Editor
          syncId={typedDocument.syncId}
          documentId={typedDocument._id}
          initialMarkdown={typedDocument.initialContent}
          onContentChange={handleContentChange(typedDocument._id, typedDocument.frontmatter ?? null)}
          onEditorReady={setEditorInstance}
        />
      </div>
    </div>
  );
}

function DocumentHeader({
  repoId,
  document,
  getDocumentContent,
  token,
  editor,
}: {
  repoId: Id<"repos">;
  document: { _id: Id<"documents">; path: string; initialContent?: string };
  getDocumentContent: (docId: Id<"documents">) => { markdown: string; frontmatter: string | null } | null;
  token: string;
  editor: TiptapEditor | null;
}) {
  const fileName = document.path.split("/").pop()?.replace(/\.md$/, "") || "Untitled";
  const markClean = useMutation(api.documents.markClean);
  const [showChanges, setShowChanges] = useState(false);

  const resetContent = () => {
    if (!editor || document.initialContent === undefined) return;
    editor.chain().focus().setContent(document.initialContent).run();
    void markClean({ documentIds: [document._id] });
  };

  return (
    <div>
      <header className="flex items-center justify-between px-4 py-2 border-b bg-background">
        <div className="flex items-center gap-4">
          <h1 className="font-medium">{fileName}</h1>
          <span className="text-sm text-muted-foreground">{document.path}</span>
        </div>
        <div className="flex items-center gap-4">
          <PresenceAvatars documentId={document._id} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowChanges((current) => !current)}
            disabled={!editor || document.initialContent === undefined}
          >
            <Diff className="h-4 w-4 mr-2" />
            {showChanges ? "Hide changes" : "View changes"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={resetContent}
            disabled={!editor || document.initialContent === undefined}
            title="Reset to last synced content"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset to Git
          </Button>
          <PublishButton
            repoId={repoId}
            getDocumentContent={getDocumentContent}
            token={token}
          />
        </div>
      </header>
      <ChangesPanel
        open={showChanges}
        editor={editor}
        baseline={document.initialContent}
      />
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center justify-between px-4 py-2 border-b">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-8 w-24" />
      </header>
      <div className="flex-1 p-4 space-y-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center">
        <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold">No documents</h2>
        <p className="text-muted-foreground mt-2">
          This repository doesn't contain any markdown files yet.
        </p>
      </div>
    </div>
  );
}
