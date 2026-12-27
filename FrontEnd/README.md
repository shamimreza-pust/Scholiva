# Scholiva Frontend

React 19 + Vite 8 + Tailwind CSS 4 client for the Scholiva academic learning platform.

## Setup

```bash
npm install
cp .env.example .env      # optional: point at a local backend
npm run dev
```

`VITE_API_URL` defaults to `https://scholiva.vercel.app/api`. Set it to `http://localhost:5000/api` for local development.

`VITE_CLARITY_ID` is optional. Session analytics (Microsoft Clarity) is opt-in: nothing loads until a visitor accepts the consent banner and an id is configured.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the build |
| `npm run lint` | ESLint (React, React Hooks, Fast Refresh rules) |

## Features

- **Feed:** For you / Following / Saved tabs, hashtags, trending topics, media embeds, likes, dislikes, comments, shares, bookmarks, post reporting, editing and deletion.
- **People:** follow/unfollow, follower/following lists, suggestions, rich profiles, block and report actions.
- **Notifications:** in-app activity feed with unread badge, filters, mark-as-read and cleanup.
- **Messages:** 1:1 conversations with unread counts, polling, a people picker and per-user conversation removal.
- **Classrooms and quizzes:** classroom admissions, public/connections/classroom visibility, timed attempts, review with explanations and teacher leaderboards.
- **Privacy:** analytics consent banner, `/privacy` page, masked quiz/messages/auth/settings screens.
- Both roles can create posts; teachers additionally get classroom-only visibility.

## Bulk question import

On the Create/Edit Quiz page, **Bulk Import** accepts pasted JSON or an uploaded `.json` file:

```json
[
  {
    "question": "Which is the most common cause of postpartum hemorrhage?",
    "options": ["Uterine atony", "Retained placenta", "Genital tract trauma", "Coagulation disorder"],
    "answer": "Uterine atony",
    "explanation": "Uterine atony is the most common cause of postpartum hemorrhage..."
  }
]
```

- `explanation` is optional and appears in the post-submission review.
- `answer` may be the option text, its letter (`A`–`D`) or its 1-based index; it is normalized to the option text.
- Items without `options` are imported as short-answer questions; `{ "questions": [...] }` is also accepted.
- Import errors name the offending item (e.g. `Question 3: "answer" must match one of the options`).

## Notes

- Routes are lazy-loaded; the PDF export libraries are imported on demand.
- Auth state lives in `localStorage`; `src/utils/auth.js` validates JWT expiry.
- `src/utils/api.js` attaches `x-auth-token` and clears the session on `401`.
- User-supplied links pass through `src/utils/safeUrl.js` so only `http(s)` URLs are rendered as anchors.
- Deployed to Netlify with SPA fallback and security headers (CSP, HSTS, frame, referrer and permissions policies) in `netlify.toml`.
