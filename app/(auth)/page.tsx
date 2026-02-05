"use client";

// Force dynamic rendering - this page uses Convex hooks
export const dynamic = "force-dynamic";

import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { RepoConnectDialog } from "@/components/RepoConnectDialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { GitBranch, LogOut, FolderGit2 } from "lucide-react";

interface Repo {
  _id: Id<"repos">;
  name: string;
  branch: string;
  status: "syncing" | "synced" | "error";
}

export default function DashboardPage() {
  const repos = useQuery(api.repos.list) as Repo[] | undefined;
  const { signOut } = useAuthActions();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Lotion</h1>
          <div className="flex items-center gap-4">
            <RepoConnectDialog />
            <Button variant="ghost" size="icon" onClick={() => signOut()}>
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <h2 className="text-xl font-semibold mb-6">Your Repositories</h2>

        {repos === undefined ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-60" />
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : repos.length === 0 ? (
          <Card className="max-w-md mx-auto">
            <CardHeader className="text-center">
              <FolderGit2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <CardTitle>No repositories yet</CardTitle>
              <CardDescription>
                Connect a GitHub repository to start editing markdown files
                collaboratively.
              </CardDescription>
              <div className="mt-4">
                <RepoConnectDialog />
              </div>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {repos.map((repo) => (
              <Link key={repo._id} href={`/${repo._id}`}>
                <Card className="hover:bg-accent transition-colors cursor-pointer">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FolderGit2 className="h-5 w-5" />
                      {repo.name}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-2">
                      <GitBranch className="h-3 w-3" />
                      {repo.branch}
                      <span className="text-xs">
                        {repo.status === "synced" && "· In sync"}
                        {repo.status === "syncing" && "· Syncing..."}
                        {repo.status === "error" && "· Error"}
                      </span>
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
