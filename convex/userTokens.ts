import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { auth } from "./auth";

// Store OAuth token for a provider
export const storeToken = mutation({
  args: {
    provider: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
  },
  handler: async (ctx, { provider, accessToken, refreshToken, expiresAt }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if token exists for this user/provider
    const existing = await ctx.db
      .query("userTokens")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", userId).eq("provider", provider)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        accessToken,
        refreshToken,
        expiresAt,
      });
      return existing._id;
    }

    return ctx.db.insert("userTokens", {
      userId,
      provider,
      accessToken,
      refreshToken,
      expiresAt,
    });
  },
});

// Get token for a provider
export const getToken = query({
  args: { provider: v.string() },
  handler: async (ctx, { provider }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) return null;

    const token = await ctx.db
      .query("userTokens")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", userId).eq("provider", provider)
      )
      .first();

    if (token) return token;

    if (provider === "github") {
      const user = await ctx.db.get(userId);
      if (!user?.githubAccessToken) return null;
      return {
        accessToken: user.githubAccessToken,
        refreshToken: user.githubRefreshToken,
        expiresAt: user.githubTokenExpiresAt,
      };
    }

    return null;
  },
});

// Delete token for a provider
export const deleteToken = mutation({
  args: { provider: v.string() },
  handler: async (ctx, { provider }) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("userTokens")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", userId).eq("provider", provider)
      )
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});
