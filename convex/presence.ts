import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { auth } from "./auth";

const PRESENCE_TIMEOUT_MS = 60_000; // 60 seconds

// Update presence (heartbeat)
export const heartbeat = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Verify document exists and user has access
    const doc = await ctx.db.get(documentId);
    if (!doc) throw new Error("Document not found");

    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) {
      throw new Error("Not authorized");
    }

    const now = Date.now();

    // Check if presence record exists
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user_document", (q) =>
        q.eq("userId", userId).eq("documentId", documentId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { lastSeen: now });
    } else {
      await ctx.db.insert("presence", {
        documentId,
        userId,
        lastSeen: now,
      });
    }

    // Clean up stale presence records for this document
    const staleThreshold = now - PRESENCE_TIMEOUT_MS;
    const staleRecords = await ctx.db
      .query("presence")
      .withIndex("by_document", (q) => q.eq("documentId", documentId))
      .filter((q) => q.lt(q.field("lastSeen"), staleThreshold))
      .collect();

    for (const record of staleRecords) {
      await ctx.db.delete(record._id);
    }
  },
});

// Leave document (cleanup presence)
export const leave = mutation({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return;

    const existing = await ctx.db
      .query("presence")
      .withIndex("by_user_document", (q) =>
        q.eq("userId", userId).eq("documentId", documentId)
      )
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

// Get viewers of a document
export const getViewers = query({
  args: { documentId: v.id("documents") },
  handler: async (ctx, { documentId }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return [];

    // Verify document exists and user has access
    const doc = await ctx.db.get(documentId);
    if (!doc) return [];

    const repo = await ctx.db.get(doc.repoId);
    if (!repo || repo.ownerId !== userId) return [];

    const now = Date.now();
    const threshold = now - PRESENCE_TIMEOUT_MS;

    const presenceRecords = await ctx.db
      .query("presence")
      .withIndex("by_document", (q) => q.eq("documentId", documentId))
      .filter((q) => q.gt(q.field("lastSeen"), threshold))
      .collect();

    // Get user details for each presence record
    const viewers = await Promise.all(
      presenceRecords.map(async (record) => {
        const user = await ctx.db.get(record.userId);
        return {
          id: record.userId,
          name: user?.name ?? "Anonymous",
          image: user?.image,
          lastSeen: record.lastSeen,
          isCurrentUser: record.userId === userId,
        };
      })
    );

    return viewers;
  },
});
