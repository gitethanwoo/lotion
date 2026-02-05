# Lotion

> Collaborative markdown editor backed by Git repos. Humans get Notion-like UX, agents get a cloneable filesystem. Same files.

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, Tiptap, shadcn/ui, Tailwind CSS
- **Backend:** Convex (real-time database + functions)
- **Sync:** @convex-dev/prosemirror-sync (OT-based collaborative editing)
- **Auth:** Convex Auth with GitHub OAuth (repo scope, no PATs)
- **Git:** simple-git (server-side via API routes)
- **Infra:** Vercel

## Architecture

```
Git Repo (source of truth)
    ↓ pull
Convex (ProseMirror JSON + metadata)
    ↓ sync
Tiptap Editor (collaborative editing)
    ↓ push
Git Repo (commits back)
```

- **Pull:** Clone repo → read .md files → split frontmatter → store body as ProseMirror doc
- **Push:** Serialize editor → rejoin frontmatter → write .md files → git commit & push
- **Sync:** Real-time OT via Convex ProseMirror Sync component

---

## Roadmap

### Phase 1: Foundation ✓
- [x] Project setup (Next.js 16, Convex, dependencies)
- [x] Auth (Convex Auth + GitHub OAuth)
- [x] Core data models (repos, documents, presence, userTokens)

### Phase 2: Core Experience ← YOU ARE HERE
- [x] Connect repository flow (clone, parse markdown files)
- [x] Tiptap editor with Convex sync
- [x] File tree sidebar navigation
- [ ] Pull updates from remote
- [ ] Push changes to remote
- [ ] Conflict detection (remote changed since last pull)

### Phase 3: Polish
- [ ] Presence avatars (who's viewing)
- [ ] Live cursors
- [ ] Better error handling and loading states
- [ ] Mobile-responsive layout

### Phase 4: Launch
- [ ] Deploy to Vercel
- [ ] Custom domain
- [ ] Landing page
- [ ] Documentation

---

## Open Questions

- Should we support real-time bidirectional sync with Git? (Currently pull overwrites local)
- How to handle merge conflicts in the UI?
- Should we support non-GitHub remotes (GitLab, Bitbucket)?

## Links

- [Local Dev](http://localhost:3000)
- [Convex Dashboard](https://dashboard.convex.dev)
- [GitHub OAuth App](https://github.com/settings/developers)
