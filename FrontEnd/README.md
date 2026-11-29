# Scholiva — Frontend

React 19 + Vite 8 + Tailwind 4 client for the Scholiva quiz platform.

## Setup

```bash
npm install
cp .env.example .env      # optional: point at a local backend
npm run dev
```

`VITE_API_URL` defaults to `https://scholiva.vercel.app/api`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the build |
| `npm run lint` | ESLint (React, React Hooks, Fast Refresh rules) |

## Social features

- **Feed** — For you / Following / Saved tabs, hashtags, trending topics, image URLs, likes, dislikes, comments, shares, bookmarks, post editing and deletion.
- **People** — follow/unfollow, follower/following lists, suggested people, rich profiles with cover images, location, social links, counts and profile tabs.
- **Notifications** — in-app activity feed with unread badge, filters, mark-as-read and cleanup.
- **Messages** — 1:1 conversations with unread counts, polling and a people picker.
- Both roles can create posts; teachers additionally get classroom-only visibility.

## Notes

- Routes are lazy-loaded; the PDF libraries are imported on demand.
- Auth state lives in `localStorage`; `src/utils/auth.js` validates JWT expiry.
- `src/utils/api.js` attaches `x-auth-token` and clears the session on `401`.
- Deployed to Netlify with a SPA fallback in `netlify.toml`.
