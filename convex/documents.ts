import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { auth } from "./auth";

// List all documents in a repo
export const list = query({
  args: { repoId: v.id("repos") },
  handler: async (ctx, { repoId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return [];

    // Verify user owns the repo
    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) return [];

    return ctx.db
      .query("documents")
      .withIndex("by_repo", (q) => q.eq("repoId", repoId))
      .collect();
  },
});

// Get a single document by ID
export const get = query({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return null;

    const doc = await ctx.db.get(documentId);
    if (!doc) return null;

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) return null;

    return doc;
  },
});

// Get a document by repo and path
export const getByPath = query({
  args: {
    repoId: v.id("repos"),
    path: v.string(),
  },
  handler: async (ctx, { repoId, path }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return null;

    // Verify user owns the repo
    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) return null;

    return ctx.db
      .query("documents")
      .withIndex("by_repo_path", (q) => q.eq("repoId", repoId).eq("path", path))
      .first();
  },
});

// Get document by sync ID
export const getBySyncId = query({
  args: { syncId: v.string() },
  handler: async (ctx, { syncId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return null;

    const doc = await ctx.db
      .query("documents")
      .withIndex("by_sync_id", (q) => q.eq("syncId", syncId))
      .first();

    if (!doc) return null;

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) return null;

    return doc;
  },
});

// Create a new document (called during git pull)
export const create = mutation({
  args: {
    repoId: v.id("repos"),
    path: v.string(),
    frontmatter: v.optional(v.string()),
    syncId: v.string(),
    initialContent: v.optional(v.string()), // Markdown body for lazy sync init
  },
  handler: async (ctx, { repoId, path, frontmatter, syncId, initialContent }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Verify user owns the repo
    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Repo not found");
    }

    // Check if document already exists
    const existing = await ctx.db
      .query("documents")
      .withIndex("by_repo_path", (q) => q.eq("repoId", repoId).eq("path", path))
      .first();

    if (existing) {
      // Update existing document
      await ctx.db.patch(existing._id, {
        frontmatter,
        syncId,
        isDirty: false,
        initialContent,
      });
      return existing._id;
    }

    return ctx.db.insert("documents", {
      repoId,
      path,
      frontmatter,
      syncId,
      isDirty: false,
      initialContent,
    });
  },
});

// Clear initial content after sync initialization
export const clearInitialContent = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Document not found");

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Not authorized");
    }

    await ctx.db.patch(documentId, { initialContent: undefined });
  },
});

// Update document frontmatter
export const updateFrontmatter = mutation({
  args: {
    documentId: v.id("documents"),
    frontmatter: v.optional(v.string()),
  },
  handler: async (ctx, { documentId, frontmatter }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Document not found");

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Not authorized");
    }

    await ctx.db.patch(documentId, { frontmatter, isDirty: true });
  },
});

// Mark document as dirty (has local changes)
export const markDirty = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Document not found");

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Not authorized");
    }

    await ctx.db.patch(documentId, { isDirty: true });
  },
});

// Mark documents as clean (after push)
export const markClean = mutation({
  args: { documentIds: v.array(v.id("documents")) },
  handler: async (ctx, { documentIds }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    for (const documentId of documentIds) {
      const doc = await ctx.db.get(documentId);
      if (!doc) continue;

      // Verify user owns the repo
      const repo = await ctx.db.get(doc.repoId);
      if (!repo || repo.ownerId !== userId) continue;

      await ctx.db.patch(documentId, { isDirty: false });
    }
  },
});

// Mark documents as clean and update their initial content (after push)
export const markCleanWithContent = mutation({
  args: {
    updates: v.array(
      v.object({
        documentId: v.id("documents"),
        initialContent: v.string(),
      })
    ),
  },
  handler: async (ctx, { updates }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    for (const update of updates) {
      const doc = await ctx.db.get(update.documentId);
      if (!doc) continue;

      const repo = await ctx.db.get(doc.repoId);
      if (!repo || repo.ownerId !== userId) continue;

      await ctx.db.patch(update.documentId, {
        isDirty: false,
        initialContent: update.initialContent,
      });
    }
  },
});

// Get count of dirty documents in a repo
export const getDirtyCount = query({
  args: { repoId: v.id("repos") },
  handler: async (ctx, { repoId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return 0;

    // Verify user owns the repo
    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) return 0;

    const dirtyDocs = await ctx.db
      .query("documents")
      .withIndex("by_repo", (q) => q.eq("repoId", repoId))
      .filter((q) => q.eq(q.field("isDirty"), true))
      .collect();

    return dirtyDocs.length;
  },
});

// Delete a document
export const remove = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Document not found");

    // Verify user owns the repo
    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Not authorized");
    }

    // Delete presence records
    const presenceRecords = await ctx.db
      .query("presence")
      .withIndex("by_document", (q) => q.eq("documentId", documentId))
      .collect();
    for (const presence of presenceRecords) {
      await ctx.db.delete(presence._id);
    }

    await ctx.db.delete(documentId);
  },
});
