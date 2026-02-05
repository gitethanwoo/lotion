"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { FileTree } from "./FileTree";
import { SyncStatus } from "./SyncStatus";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import { ChevronLeft, GitBranch } from "lucide-react";

interface SidebarProps {
  repoId: Id<"repos">;
}

export function Sidebar({ repoId }: SidebarProps) {
  const repo = useQuery(api.repos.get, { repoId });
  const documents = useQuery(api.documents.list, { repoId });

  if (repo === undefined || documents === undefined) {
    return <SidebarSkeleton />;
  }

  if (repo === null) {
    return (
      <div className="w-64 border-r p-4 text-sm text-muted-foreground">
        Repository not found
      </div>
    );
  }

  return (
    <div className="w-64 border-r flex flex-col bg-background">
      <div className="p-4 space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          All Repositories
        </Link>
        <h2 className="font-semibold truncate">{repo.name}</h2>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <GitBranch className="h-3 w-3" />
          {repo.branch}
        </div>
      </div>

      <Separator />

      <div className="p-4">
        <SyncStatus repoId={repoId} />
      </div>

      <Separator />

      <ScrollArea className="flex-1">
        <FileTree documents={documents} repoId={repoId} />
      </ScrollArea>
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <div className="w-64 border-r p-4 space-y-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-4 w-20" />
      <Separator className="my-4" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}
