# Scholiva

Scholiva is an academic social learning platform for teachers and students. Teachers run classrooms and assessments; students join classrooms, take quizzes, track their progress and take part in a moderated academic feed.

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Framer Motion
- **Backend:** Node.js, Express 5, MongoDB + Mongoose 9, JWT, Cloudinary
- **Deployments:** [Frontend on Netlify](https://scholiva.netlify.app) and [API on Vercel](https://scholiva.vercel.app)

## Features

| Area | What it does |
|---|---|
| Accounts | Student and teacher roles, bcrypt password hashing, JWT sessions |
| Classrooms | Teachers create classrooms (with admission questions); students apply to join and can be approved or rejected |
| Quizzes | MCQ and short-answer questions, optional explanations, public / connections / classroom visibility, timed attempts, auto-grading, manual grading for short answers and leaderboards |
| Social feed | Posts with hashtags, images and video embeds, likes, comments, shares, bookmarks, follows and connection requests |
| Messaging | 1:1 conversations with unread counts and per-user conversation removal |
| Safety | Block users, report posts/comments/users, rate limiting, input validation and payload limits |
| Privacy | Self-only email visibility, analytics consent banner, privacy policy page |

## Repository layout

```
QuizApp/
├── BackEnd/    Express API (routes, controllers, models, middleware, tests)
├── FrontEnd/   React SPA (pages, components, context, utils)
├── .github/    CI workflow
└── README.md
```

Each package has its own README with setup details:

- [`BackEnd/README.md`](BackEnd/README.md) – environment variables, API overview and design notes
- [`FrontEnd/README.md`](FrontEnd/README.md) – frontend scripts, features and deployment notes

## Quick start

Requirements: Node.js 20+, npm, and a MongoDB database (local or Atlas).

### 1. Backend

```bash
cd BackEnd
npm install
cp .env.example .env     # fill in MONGO_URI and a long random JWT_SECRET
npm run dev              # http://localhost:5000
```

### 2. Frontend

```bash
cd FrontEnd
npm install
cp .env.example .env     # set VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

### Required environment variables

Only the backend needs secrets. See `BackEnd/.env.example` for the full list.

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | At least 32 random characters; the server refuses to start otherwise |
| `CORS_ORIGINS` | recommended | Comma-separated list of allowed frontend origins |
| `TEACHER_INVITE_CODE` | no | Enables teacher signup when a matching invite code is supplied |
| `CLOUDINARY_*` | no | Profile image uploads |
| `REDIS_URL` | no | Shared rate-limit counters across serverless instances |
| `TRUST_PROXY` | no | Number of proxy hops in front of the API (`false` when directly exposed) |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Scripts

| Location | Command | Description |
|---|---|---|
| `BackEnd` | `npm run dev` | Start API with `node --watch` |
| `BackEnd` | `npm start` | Start API |
| `BackEnd` | `npm test` | Run unit tests with the Node test runner |
| `BackEnd` | `npm run lint` | Run ESLint |
| `FrontEnd` | `npm run dev` | Start Vite dev server |
| `FrontEnd` | `npm run build` | Production build to `FrontEnd/dist` |
| `FrontEnd` | `npm run lint` | Run ESLint |
| `FrontEnd` | `npm run preview` | Preview the production build |

## Security overview

- Helmet security headers, HPP and MongoDB operator-injection sanitization on the API.
- CORS restricted to configured origins; localhost is only allowed outside production.
- Rate limits per IP for general API/auth traffic and per user for writes; optional Redis store for multi-instance deployments.
- Request body limits: 64 KB globally, 600 KB for quiz imports.
- JWT pinned to `HS256` with issuer/audience checks; every authenticated request reloads the user from the database so deleted accounts and role changes take effect immediately.
- Passwords are 8–72 characters with at least one letter and one digit, hashed with bcrypt.
- Every read and write of private, protected or classroom-scoped content checks ownership or membership.
- User emails are only visible to the account owner and to teachers viewing their own classroom requests.
- Uploaded images are verified by magic bytes, not just MIME type or extension.
- Social links are validated as HTTPS links on the expected network before rendering.
- `FrontEnd/netlify.toml` sets CSP, HSTS, frame, referrer and permissions policies.

## Testing and CI

- Backend unit tests cover quiz validation, submission validation, URL/social-link sanitization, access helpers and conversation keys: `cd BackEnd && npm test`.
- GitHub Actions (`.github/workflows/ci.yml`) runs lint, tests and the frontend build on every push and pull request.

## Deployment

- **API (Vercel):** `BackEnd/vercel.json` routes `/api/*` to `server.js`. Set `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGINS`, and optionally `REDIS_URL` / Cloudinary variables in the Vercel project.
- **Frontend (Netlify):** `FrontEnd/netlify.toml` builds with `npm run build`, publishes `dist`, applies security headers and SPA redirects. Set `VITE_API_URL` if the API is not at `https://scholiva.vercel.app/api`.

## Known limitations

- Email verification and password reset are not implemented yet (they require an email provider).
- Reports are stored and listed for the team via the API, but there is no dedicated admin moderation dashboard yet.
- Analytics (Microsoft Clarity) is opt-in and disabled unless `VITE_CLARITY_ID` is configured.
- Shared rate-limit counters require a Redis instance (`REDIS_URL`); without it counters are per serverless instance.
- Integration tests against a real MongoDB instance are not included in CI; tests cover pure backend logic.

## License

[MIT](LICENSE)
