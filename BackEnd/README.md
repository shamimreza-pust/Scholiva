# Scholiva — Backend

Express 5 + Mongoose API for users, classrooms, quizzes, submissions and the social feed.

## Setup

```bash
npm install
cp .env.example .env      # fill in the real values
npm run dev               # nodemon
npm start                 # production
```

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `PORT` | no | Defaults to `5000` |
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Long random string; app refuses to start without it |
| `CORS_ORIGINS` | no | Comma-separated origins; defaults to local + Netlify |
| `CLOUDINARY_*` | no | Needed only for profile picture uploads |
| `TEACHER_INVITE_CODE` | no | Set to allow teacher signups with a matching invite code |

## Design notes

- Signup creates a `student`; teacher accounts require the server-side `TEACHER_INVITE_CODE`.
- Quiz visibility (`public` / `protected` / `private`) is enforced both when listing and when fetching a quiz by ID.
- Answer keys, peer scores and attempt metadata are stripped from every student-facing quiz payload.
- Attempts are recorded server-side when a quiz is opened, and submission time is validated against `quiz.duration`.
- Short-answer questions are stored with `needsGrading: true` and never auto-scored.
- Security middleware: Helmet, HPP, Mongo sanitization, separate auth/API rate limits, centralized error handler.
- Deployed to Vercel as a serverless function via `vercel.json`.
