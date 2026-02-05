import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  cloneRepo,
  writeFile,
  commitAndPush,
  cleanupTempDir,
  hasRemoteMoved,
} from "@/lib/git";
import { joinFrontmatter } from "@/lib/markdown";

function getConvexClient(authToken: string) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }
  const client = new ConvexHttpClient(url);
  client.setAuth(authToken);
  return client;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ repoId: string }> }
) {
  const { repoId } = await params;
  const authHeader = request.headers.get("Authorization");
  const authToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : null;

  if (!authToken) {
    return NextResponse.json({ error: "Missing auth token" }, { status: 401 });
  }
  const convex = getConvexClient(authToken);

  try {
    const {
      token: githubToken,
      documents,
      message = "Update from Lotion",
    } = await request.json();

    if (!githubToken) {
      return NextResponse.json({ error: "Missing token" }, { status: 400 });
    }

    if (!documents || !Array.isArray(documents)) {
      return NextResponse.json(
        { error: "Missing documents array" },
        { status: 400 }
      );
    }

    // Get repo details from Convex
    const repo = await convex.query(api.repos.get, {
      repoId: repoId as Id<"repos">,
    });

    if (!repo) {
      return NextResponse.json({ error: "Repo not found" }, { status: 404 });
    }

    // Check if remote has moved (conflict detection)
    if (repo.lastPulledSha) {
      const moved = await hasRemoteMoved(
        repo.remoteUrl,
        githubToken,
        repo.lastPulledSha,
        repo.branch
      );

      if (moved) {
        return NextResponse.json(
          {
            error: "Remote has changed. Please pull before pushing.",
            code: "REMOTE_MOVED",
          },
          { status: 409 }
        );
      }
    }

    // Update status to syncing
    await convex.mutation(api.repos.updateStatus, {
      repoId: repoId as Id<"repos">,
      status: "syncing",
    });

    // Clone the repository
    const { localPath } = await cloneRepo(repo.remoteUrl, githubToken, repo.branch);

    try {
      const changedFiles: string[] = [];

      // Write each document
      for (const doc of documents) {
        const { path, markdown, frontmatter } = doc;

        // Join frontmatter and markdown content
        const content = joinFrontmatter(frontmatter || null, markdown);

        await writeFile(localPath, path, content);
        changedFiles.push(path);
      }

      // Commit and push
      const newSha = await commitAndPush(
        localPath,
        githubToken,
        message,
        changedFiles
      );

      // Get document IDs that were pushed
      const updates: { documentId: Id<"documents">; initialContent: string }[] = [];
      for (const doc of documents) {
        const convexDoc = await convex.query(api.documents.getByPath, {
          repoId: repoId as Id<"repos">,
          path: doc.path,
        });
        if (convexDoc) {
          updates.push({
            documentId: convexDoc._id,
            initialContent: doc.markdown,
          });
        }
      }

      // Mark documents as clean
      await convex.mutation(api.documents.markCleanWithContent, { updates });

      // Update repo status
      await convex.mutation(api.repos.updateStatus, {
        repoId: repoId as Id<"repos">,
        status: "synced",
        lastPulledSha: newSha,
      });

      return NextResponse.json({
        success: true,
        newSha,
        pushedCount: changedFiles.length,
      });
    } finally {
      await cleanupTempDir(localPath);
    }
  } catch (error) {
    console.error("Error pushing repo:", error);

    // Update status to error
    await convex.mutation(api.repos.updateStatus, {
      repoId: repoId as Id<"repos">,
      status: "error",
      lastError: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
