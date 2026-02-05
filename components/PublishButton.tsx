"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { useAuthToken } from "@convex-dev/auth/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Document {
  _id: Id<"documents">;
  path: string;
  isDirty: boolean;
  frontmatter?: string;
}

interface PublishButtonProps {
  repoId: Id<"repos">;
  getDocumentContent: (
    docId: Id<"documents">
  ) => { markdown: string; frontmatter: string | null } | null;
  token: string;
}

export function PublishButton({
  repoId,
  getDocumentContent,
  token,
}: PublishButtonProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isPushing, setIsPushing] = useState(false);
  const authToken = useAuthToken();

  const repo = useQuery(api.repos.get, { repoId });
  const documents = useQuery(api.documents.list, { repoId }) as Document[] | undefined;
  const dirtyCount = useQuery(api.documents.getDirtyCount, { repoId }) as number | undefined;

  const handlePush = async () => {
    if (!repo || !documents) return;
    if (!authToken) {
      toast.error("Your session expired. Please sign in again.");
      return;
    }

    setIsPushing(true);

    try {
      // Collect dirty documents with their content
      const dirtyDocs = documents.filter((d: Document) => d.isDirty);
      const docsToSend = dirtyDocs
        .map((doc: Document) => {
          const content = getDocumentContent(doc._id);
          if (!content) return null;
          return {
            path: doc.path,
            markdown: content.markdown,
            frontmatter: content.frontmatter || doc.frontmatter,
          };
        })
        .filter((d): d is NonNullable<typeof d> => d !== null);

      if (docsToSend.length === 0) {
        toast.info("No changes to push");
        setOpen(false);
        return;
      }

      const response = await fetch(`/api/repos/${repoId}/push`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          token,
          documents: docsToSend,
          message: message || "Update from Lotion",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result.code === "REMOTE_MOVED") {
          toast.error("Remote has changed", {
            description: "Please pull the latest changes before pushing.",
          });
        } else {
          toast.error("Push failed", { description: result.error });
        }
        return;
      }

      toast.success("Changes pushed", {
        description: `${result.pushedCount} file(s) updated`,
      });
      setOpen(false);
      setMessage("");
    } catch (error) {
      toast.error("Push failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsPushing(false);
    }
  };

  const disabled = !dirtyCount || dirtyCount === 0 || repo?.status === "syncing";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled}>
          <Upload className="h-4 w-4 mr-2" />
          Publish
          {dirtyCount && dirtyCount > 0 && (
            <span className="ml-2 bg-primary/20 px-1.5 py-0.5 rounded text-xs">
              {dirtyCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish Changes</DialogTitle>
          <DialogDescription>
            Push your changes to the Git repository. This will commit and push{" "}
            {dirtyCount} modified file(s).
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Input
            placeholder="Commit message (optional)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handlePush} disabled={isPushing}>
            {isPushing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Push to Git
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
