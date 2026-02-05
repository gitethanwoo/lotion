import { components } from "./_generated/api";
import { ProsemirrorSync } from "@convex-dev/prosemirror-sync";
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";

const prosemirrorSync = new ProsemirrorSync(components.prosemirrorSync);

export const {
  getSnapshot,
  submitSnapshot,
  latestVersion,
  getSteps,
  submitSteps,
} = prosemirrorSync.syncApi({});

// Initialize a sync document with content (called from API routes)
// This requires authentication to prevent unauthorized document creation
export const initializeDocument = mutation({
  args: {
    syncId: v.string(),
    content: v.string(), // ProseMirror JSON string
  },
  handler: async (ctx, { syncId, content }) => {
    // Verify the user is authenticated
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    // Check if document already exists
    const existing = await ctx.runQuery(components.prosemirrorSync.lib.latestVersion, {
      id: syncId,
    });

    // Only initialize if document doesn't exist
    if (existing === null) {
      await ctx.runMutation(components.prosemirrorSync.lib.submitSnapshot, {
        id: syncId,
        version: 0,
        content,
      });
    }
  },
});
