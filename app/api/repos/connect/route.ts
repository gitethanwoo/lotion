import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api, internal } from "@/convex/_generated/api";
import {
  cloneRepo,
  findMarkdownFiles,
  readFile,
  cleanupTempDir,
  getHeadSha,
} from "@/lib/git";
import { splitFrontmatter, normalizePath } from "@/lib/markdown";
import { markdownToProseMirrorJSON } from "@/lib/prosemirror";
import { randomUUID } from "crypto";

function getConvexClient(authToken: string) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }
  const client = new ConvexHttpClient(url);
  client.setAuth(authToken);
  return client;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  const authToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : null;

  if (!authToken) {
    return NextResponse.json({ error: "Missing auth token" }, { status: 401 });
  }

  try {
    const { remoteUrl, branch = "main", token: githubToken } = await request.json();

    if (!remoteUrl || !githubToken) {
      return NextResponse.json(
        { error: "Missing remoteUrl or token" },
        { status: 400 }
      );
    }

    // Extract repo name from URL
    const urlParts = remoteUrl.replace(/\.git$/, "").split("/");
    const repoName = urlParts[urlParts.length - 1];

    // Clone the repository
    const { localPath, headSha } = await cloneRepo(remoteUrl, githubToken, branch);
    const convex = getConvexClient(authToken);

    try {
      // Create repo in Convex
      const repoId = await convex.mutation(api.repos.create, {
        remoteUrl,
        branch,
        name: repoName,
      });

      // Find all markdown files
      const markdownFiles = await findMarkdownFiles(localPath);

      // Process each markdown file
      for (const filePath of markdownFiles) {
        const content = await readFile(localPath, filePath);
        const { frontmatter, body } = splitFrontmatter(content);

        // Generate a sync ID for this document
        const syncId = randomUUID();

        // Create document in Convex with initial markdown content
        // The editor will convert this to ProseMirror JSON and initialize the sync
        await convex.mutation(api.documents.create, {
          repoId,
          path: normalizePath(filePath),
          frontmatter: frontmatter || undefined,
          syncId,
          initialContent: body,
        });
      }

      // Update repo status
      await convex.mutation(api.repos.updateStatus, {
        repoId,
        status: "synced",
        lastPulledSha: headSha,
      });

      return NextResponse.json({
        success: true,
        repoId,
        filesCount: markdownFiles.length,
      });
    } finally {
      // Clean up temporary directory
      await cleanupTempDir(localPath);
    }
  } catch (error) {
    console.error("Error connecting repo:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
