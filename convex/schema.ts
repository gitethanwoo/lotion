import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const users = defineTable({
  name: v.optional(v.string()),
  image: v.optional(v.string()),
  email: v.optional(v.string()),
  emailVerificationTime: v.optional(v.number()),
  phone: v.optional(v.string()),
  phoneVerificationTime: v.optional(v.number()),
  isAnonymous: v.optional(v.boolean()),
  githubId: v.optional(v.string()),
  githubLogin: v.optional(v.string()),
  githubAccessToken: v.optional(v.string()),
  githubRefreshToken: v.optional(v.string()),
  githubTokenExpiresAt: v.optional(v.number()),
})
  .index("email", ["email"])
  .index("phone", ["phone"]);

export default defineSchema({
  ...authTables,
  users,

  // Store the GitHub OAuth token for git operations
  userTokens: defineTable({
    userId: v.id("users"),
    provider: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
  }).index("by_user_provider", ["userId", "provider"]),

  repos: defineTable({
    remoteUrl: v.string(), // "https://github.com/user/repo"
    branch: v.string(), // "main"
    lastPulledSha: v.optional(v.string()),
    ownerId: v.id("users"),
    name: v.string(), // Repository display name
    status: v.union(
      v.literal("syncing"),
      v.literal("synced"),
      v.literal("error")
    ),
    lastError: v.optional(v.string()),
  })
    .index("by_owner", ["ownerId"])
    .index("by_remote", ["remoteUrl"]),

  documents: defineTable({
    repoId: v.id("repos"),
    path: v.string(), // "/specs/feature1.md"
    frontmatter: v.optional(v.string()), // Raw YAML, preserved verbatim
    syncId: v.string(), // ProseMirror sync document ID
    isDirty: v.boolean(), // Has local changes not pushed to git
    initialContent: v.optional(v.string()), // Markdown body from last git sync
  })
    .index("by_repo_path", ["repoId", "path"])
    .index("by_repo", ["repoId"])
    .index("by_sync_id", ["syncId"]),

  presence: defineTable({
    documentId: v.id("documents"),
    userId: v.id("users"),
    lastSeen: v.number(),
  })
    .index("by_document", ["documentId"])
    .index("by_user_document", ["userId", "documentId"]),
});
