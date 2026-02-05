"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Cloud, CloudOff, RefreshCw, AlertCircle } from "lucide-react";

interface SyncStatusProps {
  repoId: Id<"repos">;
}

export function SyncStatus({ repoId }: SyncStatusProps) {
  const repo = useQuery(api.repos.get, { repoId });
  const dirtyCount = useQuery(api.documents.getDirtyCount, { repoId });

  if (!repo) return null;

  const { status, lastError } = repo;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {status === "synced" && (
          <>
            <Cloud className="h-4 w-4 text-green-500" />
            <span className="text-sm text-muted-foreground">In sync</span>
          </>
        )}
        {status === "syncing" && (
          <>
            <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />
            <span className="text-sm text-muted-foreground">Syncing...</span>
          </>
        )}
        {status === "error" && (
          <>
            <CloudOff className="h-4 w-4 text-destructive" />
            <span className="text-sm text-destructive">Sync error</span>
          </>
        )}
      </div>

      {dirtyCount !== undefined && dirtyCount > 0 && (
        <Badge variant="outline" className="text-xs">
          {dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}
        </Badge>
      )}

      {status === "error" && lastError && (
        <div className="flex items-start gap-2 text-xs text-destructive">
          <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
          <span className="line-clamp-2">{lastError}</span>
        </div>
      )}
    </div>
  );
}
