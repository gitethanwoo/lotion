import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  cloneRepo,
  findMarkdownFiles,
  readFile,
  cleanupTempDir,
} from "@/lib/git";
import { splitFrontmatter, normalizePath } from "@/lib/markdown";
import { randomUUID } from "crypto";

interface Document {
  _id: Id<"documents">;
  path: string;
  syncId: string;
}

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
    const { token: githubToken } = await request.json();

    if (!githubToken) {
      return NextResponse.json({ error: "Missing token" }, { status: 400 });
    }

    // Get repo details from Convex
    const repo = await convex.query(api.repos.get, {
      repoId: repoId as Id<"repos">,
    });

    if (!repo) {
      return NextResponse.json({ error: "Repo not found" }, { status: 404 });
    }

    // Update status to syncing
    await convex.mutation(api.repos.updateStatus, {
      repoId: repoId as Id<"repos">,
      status: "syncing",
    });

    // Clone the repository
    const { localPath, headSha } = await cloneRepo(
      repo.remoteUrl,
      githubToken,
      repo.branch
    );

    try {
      // Get existing documents
      const existingDocs = (await convex.query(api.documents.list, {
        repoId: repoId as Id<"repos">,
      })) as Document[];
      const existingPaths = new Set(existingDocs.map((d: Document) => d.path));

      // Find all markdown files
      const markdownFiles = await findMarkdownFiles(localPath);
      const newPaths = new Set(markdownFiles.map(normalizePath));

      // Process each markdown file
      for (const filePath of markdownFiles) {
        const content = await readFile(localPath, filePath);
        const { frontmatter, body } = splitFrontmatter(content);
        const normalizedPath = normalizePath(filePath);

        // Check if document already exists
        const existingDoc = existingDocs.find((d: Document) => d.path === normalizedPath);

        if (existingDoc) {
          // Update existing document
          await convex.mutation(api.documents.create, {
            repoId: repoId as Id<"repos">,
            path: normalizedPath,
            frontmatter: frontmatter || undefined,
            syncId: existingDoc.syncId,
            initialContent: body,
          });
          // TODO: Update ProseMirror sync document with new content
        } else {
          // Create new document
          const syncId = randomUUID();
          await convex.mutation(api.documents.create, {
            repoId: repoId as Id<"repos">,
            path: normalizedPath,
            frontmatter: frontmatter || undefined,
            syncId,
            initialContent: body,
          });
          // TODO: Create ProseMirror sync document with initial content
        }
      }

      // Delete documents that no longer exist in the repo
      for (const doc of existingDocs) {
        if (!newPaths.has(doc.path)) {
          await convex.mutation(api.documents.remove, {
            documentId: doc._id,
          });
        }
      }

      // Update repo status
      await convex.mutation(api.repos.updateStatus, {
        repoId: repoId as Id<"repos">,
        status: "synced",
        lastPulledSha: headSha,
      });

      return NextResponse.json({
        success: true,
        headSha,
        filesCount: markdownFiles.length,
      });
    } finally {
      await cleanupTempDir(localPath);
    }
  } catch (error) {
    console.error("Error pulling repo:", error);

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
