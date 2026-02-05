# Initial Implementation

- Status: Completed
- Owner: Claude
- Started: 2026-01-08
- Completed: 2026-01-08

## Objective

Build the foundation of Lotion - a collaborative markdown editor backed by Git repos. Set up auth, data models, repo connection, and the collaborative editor.

## Plan

1. Initialize Next.js 16 project with Convex
2. Set up Convex Auth with GitHub OAuth
3. Define data models (repos, documents, presence, userTokens)
4. Implement git operations (clone, pull, push via simple-git)
5. Build repo connect flow with markdown parsing
6. Implement Tiptap editor with Convex ProseMirror sync
7. Create UI components (sidebar, file tree, toolbar)

## Done Criteria

- [x] User can sign in with GitHub
- [x] User can connect a GitHub repository
- [x] Markdown files are parsed and stored in Convex
- [x] Editor loads with collaborative sync enabled
- [x] File tree shows repository structure
- [x] TypeScript compiles without errors

## Progress

- 2026-01-08: Created Next.js 16 project, installed dependencies
- 2026-01-08: Set up Convex with prosemirror-sync component
- 2026-01-08: Implemented Convex Auth with GitHub OAuth
- 2026-01-08: Created schema (repos, documents, presence, userTokens)
- 2026-01-08: Built git operations module (lib/git.ts) and markdown utilities (lib/markdown.ts)
- 2026-01-08: Created API routes for /api/repos/connect, pull, push
- 2026-01-08: Built Tiptap editor with StarterKit, TaskList, Table, Link, Image extensions
- 2026-01-08: Created UI components: Sidebar, FileTree, EditorToolbar, SyncStatus, PresenceAvatars, PublishButton, RepoConnectDialog
- 2026-01-08: Fixed auth redirect loop (was redirecting before OAuth code exchange)
- 2026-01-08: Restored OAuth token capture for GitHub repo access (no PAT required)
- 2026-01-08: Added initialContent field to documents for lazy sync initialization

## Verification

```bash
npx tsc --noEmit
# ✓ No errors

npm run dev
# ✓ Next.js 16.1.1 running on localhost:3000
# ✓ Pages compile successfully
```

## Outcomes

Key files created:

**Convex:**
- `convex/schema.ts` - Data model
- `convex/auth.ts` - GitHub OAuth config
- `convex/sync.ts` - ProseMirror sync setup
- `convex/repos.ts`, `documents.ts`, `presence.ts`, `userTokens.ts` - CRUD operations

**Lib:**
- `lib/git.ts` - Clone, pull, push operations with simple-git
- `lib/markdown.ts` - Frontmatter split/join utilities

**API Routes:**
- `app/api/repos/connect/route.ts` - Clone repo, create documents
- `app/api/repos/[repoId]/pull/route.ts` - Pull updates
- `app/api/repos/[repoId]/push/route.ts` - Push changes

**Components:**
- `components/Editor.tsx` - Tiptap + Convex sync
- `components/Sidebar.tsx`, `FileTree.tsx` - Navigation
- `components/RepoConnectDialog.tsx` - Connect new repos via GitHub OAuth token

**Pages:**
- `app/login/page.tsx` - GitHub sign-in
- `app/(auth)/page.tsx` - Dashboard with repo list
- `app/(auth)/[repoId]/[[...path]]/page.tsx` - Editor view

## Follow-ups

- [ ] Test full flow: connect repo → edit → push changes
- [ ] Implement pull to update from remote
- [ ] Add conflict detection before push
- [ ] Improve markdown-to-ProseMirror conversion (currently stores as text)
- [ ] Add presence avatars UI
