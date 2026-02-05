import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { auth } from "./auth";

// List all repos for the current user
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return [];

    return ctx.db
      .query("repos")
      .withIndex("by_owner", (q) => q.eq("ownerId", userId))
      .collect();
  },
});

// Get a single repo by ID
export const get = query({
  args: { repoId: v.id("repos") },
  handler: async (ctx, { repoId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return null;

    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) return null;

    return repo;
  },
});

// Create a new repo entry (called after git clone succeeds)
export const create = mutation({
  args: {
    remoteUrl: v.string(),
    branch: v.string(),
    name: v.string(),
  },
  handler: async (ctx, { remoteUrl, branch, name }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if repo already exists for this user
    const existing = await ctx.db
      .query("repos")
      .withIndex("by_remote", (q) => q.eq("remoteUrl", remoteUrl))
      .filter((q) => q.eq(q.field("ownerId"), userId))
      .first();

    if (existing) {
      return existing._id;
    }

    return ctx.db.insert("repos", {
      remoteUrl,
      branch,
      name,
      ownerId: userId,
      status: "syncing",
    });
  },
});

// Update repo status
export const updateStatus = mutation({
  args: {
    repoId: v.id("repos"),
    status: v.union(
      v.literal("syncing"),
      v.literal("synced"),
      v.literal("error")
    ),
    lastPulledSha: v.optional(v.string()),
    lastError: v.optional(v.string()),
  },
  handler: async (ctx, { repoId, status, lastPulledSha, lastError }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Repo not found");
    }

    await ctx.db.patch(repoId, {
      status,
      ...(lastPulledSha !== undefined && { lastPulledSha }),
      ...(lastError !== undefined && { lastError }),
    });
  },
});

// Delete a repo and all its documents
export const remove = mutation({
  args: { repoId: v.id("repos") },
  handler: async (ctx, { repoId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const repo = await ctx.db.get(repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Repo not found");
    }

    // Delete all documents in this repo
    const documents = await ctx.db
      .query("documents")
      .withIndex("by_repo", (q) => q.eq("repoId", repoId))
      .collect();

    for (const doc of documents) {
      // Delete presence records for this document
      const presenceRecords = await ctx.db
        .query("presence")
        .withIndex("by_document", (q) => q.eq("documentId", doc._id))
        .collect();
      for (const presence of presenceRecords) {
        await ctx.db.delete(presence._id);
      }
      await ctx.db.delete(doc._id);
    }

    await ctx.db.delete(repoId);
  },
});
