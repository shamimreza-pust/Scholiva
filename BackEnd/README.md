# Scholiva API

Express 5 + Mongoose REST API for users, classrooms, quizzes, submissions, reports and the academic social feed.

## Setup

```bash
npm install
cp .env.example .env      # fill in the real values
npm run dev               # node --watch server.js
npm start                 # production
```

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `PORT` | no | Defaults to `5000` |
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | At least 32 random characters; the server refuses to start otherwise |
| `CORS_ORIGINS` | no | Comma-separated allowed origins. Defaults to `https://scholiva.netlify.app` plus `http://localhost:5173` outside production |
| `TRUST_PROXY` | no | Proxy hops in front of the API (default `1` for Vercel/Netlify). Set to `false` when exposed directly so clients cannot spoof `X-Forwarded-For` |
| `REDIS_URL` | no | Shared Redis store for rate-limit counters across instances |
| `API_RATE_LIMIT_MAX` | no | Requests per 15 minutes per IP (default `600`) |
| `AUTH_RATE_LIMIT_MAX` | no | Failed auth requests per 15 minutes per IP (default `20`) |
| `WRITE_RATE_LIMIT_MAX` | no | Write requests per 5 minutes per user (default `60`) |
| `CLOUDINARY_*` | no | Needed only for profile picture uploads |
| `TEACHER_INVITE_CODE` | no | Set to allow teacher signups with a matching invite code |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start with file watching (`node --watch`) |
| `npm start` | Start the server |
| `npm test` | Run unit tests with the Node test runner |
| `npm run lint` | Run ESLint |

## API overview

| Resource | Endpoints |
|---|---|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Quizzes | `GET/POST /api/quizzes`, `GET/PUT/DELETE /api/quizzes/:id`, `GET /api/quizzes/:id/leaderboard` |
| Submissions | `POST /api/submissions/:quizId`, `GET /api/submissions/:quizId/results`, `PUT /api/submissions/:id/grade` |
| Classrooms | `GET/POST /api/classrooms`, `GET/PUT/DELETE /api/classrooms/:id`, join requests and approvals |
| Posts | `GET/POST /api/posts`, `GET/PUT/DELETE /api/posts/:id`, `PUT /api/posts/:id/interact`, `PUT /api/posts/:id/share`, `PUT /api/posts/:id/bookmark`, `GET /api/posts/bookmarks`, `GET /api/posts/trending`, `POST /api/posts/:id/comment`, `DELETE /api/posts/:id/comment/:commentId` |
| Feed views | `GET /api/posts?view=following\|all`, `?hashtag=...`, `?author=...` |
| People | `POST /api/users/:id/follow`, `POST /api/users/:id/connect`, `POST /api/users/:id/block`, `GET /api/users/:id/followers`, `GET /api/users/:id/following`, `GET /api/users/suggestions`, `GET /api/users/:id/posts` |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`, `DELETE /api/notifications/:id` |
| Messaging | `GET/POST /api/messages`, `GET/POST /api/messages/:conversationId/messages`, `PUT /api/messages/:conversationId/read`, `DELETE /api/messages/:conversationId` |
| Reports | `POST /api/reports` |

Both teachers and students can publish posts. Visibility (`public`, `protected` for connections/following, `private` for classrooms) is enforced on every read and write.

## Question upload structure

`POST /api/quizzes` and `PUT /api/quizzes/:id` accept questions in this shape:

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

- `options` is required for MCQ items (at least 2) and `answer` must match one of them.
- `explanation` is optional, stored per question, and shown to students in the review after submission. Like `answer`, it is stripped from every pre-submission payload.
- `type` (`"mcq"` / `"short"`) is inferred when omitted: options present means MCQ, otherwise short answer.

## Design notes

- Signup creates a `student`; teacher accounts require the server-side `TEACHER_INVITE_CODE`, compared in constant time.
- Quiz visibility (`public` / `protected` / `private`) is enforced both when listing and when fetching a quiz by ID.
- Answer keys, explanations, peer scores and attempt metadata are stripped from every student-facing quiz payload.
- Attempts are recorded server-side when a quiz is opened, and submission time is validated against `quiz.duration`.
- Short-answer questions are stored with `needsGrading: true` and never auto-scored.
- Security middleware: Helmet, HPP, Mongo sanitization, strict CORS, body limits (64 KB globally, 600 KB for quizzes), rate limits and a centralized error handler.
- Image uploads are validated by magic bytes before being sent to Cloudinary.
- Emails are only returned to their owner (or to teachers for their own classroom requests).
- Deleting a conversation is a soft delete per user and resurfaced when a new message arrives.
- Deployed to Vercel as a serverless function via `vercel.json`.
