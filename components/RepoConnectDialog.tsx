"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useAuthActions, useAuthToken } from "@convex-dev/auth/react";
import { api } from "@/convex/_generated/api";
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
import { Badge } from "@/components/ui/badge";
import { Plus, Loader2, Github } from "lucide-react";
import { toast } from "sonner";

type GitHubRepo = {
  id: number;
  full_name: string;
  html_url: string;
  default_branch: string;
  private: boolean;
  permissions?: {
    admin?: boolean;
    push?: boolean;
    pull?: boolean;
  };
};

export function RepoConnectDialog() {
  const [open, setOpen] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState("main");
  const [isConnecting, setIsConnecting] = useState(false);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);
  const router = useRouter();
  const { signIn } = useAuthActions();
  const authToken = useAuthToken();

  const existingToken = useQuery(api.userTokens.getToken, { provider: "github" }) as { accessToken: string } | null | undefined;

  const tokenToUse = existingToken?.accessToken;
  const isTokenLoading = existingToken === undefined;

  useEffect(() => {
    if (!open || !tokenToUse) return;

    setIsLoadingRepos(true);
    setReposError(null);

    fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenToUse}`,
      },
    })
      .then(async (response) => {
        if (!response.ok) {
          setReposError("Failed to load repositories. Reconnect GitHub to grant repo access.");
          return [] as GitHubRepo[];
        }
        const data = (await response.json()) as GitHubRepo[];
        return data;
      })
      .then((data) => {
        setRepos(data);
      })
      .catch(() => {
        setReposError("Failed to load repositories. Reconnect GitHub to grant repo access.");
      })
      .finally(() => {
        setIsLoadingRepos(false);
      });
  }, [open, tokenToUse]);

  const handleSelectRepo = (repo: GitHubRepo) => {
    setRepoUrl(repo.html_url);
    setBranch(repo.default_branch || "main");
  };

  const handleConnect = async () => {
    if (!repoUrl) {
      toast.error("Please enter a repository URL");
      return;
    }

    if (!tokenToUse) {
      toast.error("GitHub access token missing. Please reconnect GitHub.");
      return;
    }

    if (!authToken) {
      toast.error("Your session expired. Please sign in again.");
      return;
    }

    // Normalize URL
    let normalizedUrl = repoUrl.trim();
    if (!normalizedUrl.startsWith("https://")) {
      if (normalizedUrl.includes("github.com")) {
        normalizedUrl = `https://${normalizedUrl}`;
      } else {
        normalizedUrl = `https://github.com/${normalizedUrl}`;
      }
    }
    // Remove .git suffix for consistency
    normalizedUrl = normalizedUrl.replace(/\.git$/, "");

    setIsConnecting(true);

    try {
      const response = await fetch("/api/repos/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          remoteUrl: normalizedUrl,
          branch,
          token: tokenToUse,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error("Failed to connect repository", {
          description: result.error,
        });
        return;
      }

      toast.success("Repository connected", {
        description: `Found ${result.filesCount} markdown files`,
      });

      setOpen(false);
      setRepoUrl("");
      setBranch("main");
      setRepos([]);

      // Navigate to the new repo
      router.push(`/${result.repoId}`);
    } catch (error) {
      toast.error("Failed to connect repository", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Connect Repository
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect a GitHub Repository</DialogTitle>
          <DialogDescription>
            Enter the URL of a GitHub repository containing markdown files.
            You'll be able to edit them collaboratively and push changes back.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {isTokenLoading && (
            <div className="rounded-md border p-3 text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking GitHub access…
            </div>
          )}
          {!isTokenLoading && !tokenToUse && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p className="font-medium text-destructive">GitHub access required</p>
              <p className="text-muted-foreground mt-1">
                Reconnect GitHub to grant repository access.
              </p>
              <Button
                className="mt-3"
                variant="outline"
                onClick={() => void signIn("github")}
              >
                Reconnect GitHub
              </Button>
            </div>
          )}
          {!isTokenLoading && tokenToUse && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Select a repo</label>
              <div className="rounded-md border max-h-48 overflow-auto">
                {isLoadingRepos && (
                  <div className="p-3 text-sm text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading repositories…
                  </div>
                )}
                {!isLoadingRepos && reposError && (
                  <div className="p-3 text-sm text-destructive">{reposError}</div>
                )}
                {!isLoadingRepos && !reposError && repos.length === 0 && (
                  <div className="p-3 text-sm text-muted-foreground">
                    No repositories found.
                  </div>
                )}
                {!isLoadingRepos && !reposError && repos.length > 0 && (
                  <div className="divide-y">
                    {repos.map((repo) => (
                      <button
                        key={repo.id}
                        type="button"
                        className="w-full px-3 py-2 text-left hover:bg-accent transition-colors flex items-center justify-between"
                        onClick={() => handleSelectRepo(repo)}
                      >
                        <span className="text-sm">{repo.full_name}</span>
                        <div className="flex items-center gap-2">
                          {repo.private && <Badge variant="secondary">Private</Badge>}
                          {repo.permissions?.push === false && (
                            <Badge variant="outline">Read-only</Badge>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-medium">Repository URL</label>
            <div className="flex items-center gap-2">
              <Github className="h-5 w-5 text-muted-foreground shrink-0" />
              <Input
                placeholder="owner/repo or https://github.com/owner/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Branch</label>
            <Input
              placeholder="main"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            />
          </div>
          {tokenToUse && (
            <p className="text-sm text-muted-foreground">
              Using your GitHub OAuth token
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleConnect} disabled={isConnecting || !repoUrl || !tokenToUse}>
            {isConnecting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Connect
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
