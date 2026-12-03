# EduVerse

**Learn what sticks.** EduVerse is a course platform (lectures, quizzes, assignments, discussion) built around learning evidence: every quiz answer feeds real, published algorithms that tell learners what to review and tell instructors where their class is stuck.

**Live app:** https://ed-tech-app-one.vercel.app

| What | Method | Code |
| --- | --- | --- |
| Missed questions come back before you forget them | **SM-2 spaced repetition** (Wozniak, 1990) | `src/lib/learning/sm2.js` |
| Topic mastery with honest uncertainty | **Recency-weighted Wilson score interval** (90%), levels set by the lower bound | `src/lib/learning/mastery.js` |
| Instructors see which questions are broken | **Classical item analysis**: difficulty *p*, corrected point-biserial discrimination with a Fisher-z 90% interval, distractor analysis, KR-20 reliability | `src/lib/learning/itemAnalysis.js` |
| Which learners are slipping, and why | **Transparent rule-based early warning** (not a trained model: there is no labelled outcome data to train or validate one) | `src/lib/learning/risk.js` |
| What to do next | **Explainable priority ranking**: every recommendation states its reason | `src/lib/learning/recommendations.js` |

Nothing is hard-coded or invented. Every number on screen is computed from stored activity, and the UI says when there is not enough data, for example fewer than 3 answers on a topic, or fewer than 5 learners on a quiz.

## Tech stack

- **Frontend:** React 19, Vite 7, React Router 7, Tailwind CSS 4, lucide icons
- **Data and auth:** Firebase Firestore + Firebase Authentication (free Spark plan)
- **File storage:** Vercel Blob (lecture videos, assignment submissions)
- **Hosting:** Vercel, with one serverless function (`api/blob-upload.js`)
- **Tests:** Vitest + Testing Library (51 tests)

## Quick start

Requires Node 20.19 or newer.

```bash
cd front-end
npm ci

npm run dev:demo   # full app on a built-in sample dataset, no accounts needed
npm run dev        # against the Firebase project
```

In **demo mode**, the login page has one-click **Student** and **Instructor** accounts. Course content is real; the 40 learners and their activity are simulated with an item-response model, and a banner says so. **Reset demo data** restores the original state.

```bash
npm run test       # 51 unit + integration tests
npm run lint
npm run build      # production build (npm run build:demo for the demo build)
npm run check      # lint + test + build
```

Uploads go through a Vercel function, so testing them locally needs `vercel dev` instead of `npm run dev`.

## Features

**Learners**
- Dashboard with ranked, explained next steps (urgent deadlines, due reviews, weakest topic, next lecture), learning streak, score trend and deadlines
- Catalogue with search and category filters; enrolment
- Lecture player that remembers your position, resumes where you stopped, and marks a lecture complete at 90% watched
- Quizzes: one question at a time, answer order shuffled every attempt, keyboard shortcuts (1–6, Enter), an explanation after every answer, topic breakdown and full answer review
- Review: SM-2 sessions with Hard / Good / Easy ratings and a preview of the next interval
- Progress: topic mastery with confidence bars, score history chart, badges, review-deck stats, submissions
- Assignments: drag-and-drop upload with a progress bar, late detection, resubmission, scores and feedback
- Threaded course discussion (instructor replies are marked) and reviews with a rating distribution

**Instructors**
- Overview: learners, high-risk flags with reasons, grading queue, unanswered questions, quiz questions to check
- Course manager: learner table with risk status and "why", quizzes, lectures (upload or link) and assignments (due date and points)
- Quiz builder: topics, 2–6 options, explanations, reorder and duplicate, full validation; edit existing quizzes
- Item analysis per quiz, with plain-language flags (miskeyed, ambiguous, too hard or too easy, unused distractors)
- Grading: numeric scores out of max points, written feedback, score distribution, list of learners who haven't submitted

## Architecture

```
front-end/
├── api/
│   ├── blob-upload.js         Vercel function: issues short-lived Blob upload tokens
│   └── _lib/                  token verification + upload policy (unit-tested)
└── src/
    ├── lib/learning/          pure, tested algorithms (no React, no Firebase)
    ├── lib/*.js               loaders that combine data + algorithms for pages
    ├── api/
    │   ├── services.js        every domain operation and its validation, written once
    │   ├── backends/firebase.js   Firestore / Auth adapter; uploads to Vercel Blob
    │   ├── backends/demo.js       in-browser store with the same interface (demo + tests)
    │   └── backends/demoSeed.js   real course content + simulated cohort
    ├── contexts/ hooks/       auth/profile, toasts, async + live data hooks
    ├── components/            design system, learning visualisations, layout
    └── pages/                 routed, lazy-loaded pages
```

The data backend is chosen at build time (`VITE_DATA_MODE`), and the unused one is left out of the bundle.

### How uploads work
1. The browser asks `/api/blob-upload` for an upload token, sending the user's Firebase ID token.
2. The function verifies that token against Google's public keys (no service account needed) and reads the user's role from Firestore.
3. `api/_lib/uploadPolicy.js` decides what is allowed: instructors may upload videos (up to 200 MB) into their own folder; learners may upload submissions (up to 25 MB) into their own folder.
4. The file goes straight from the browser to Vercel Blob; the function never handles the file itself.

## Deployment

### Vercel (hosting + file storage)
1. On vercel.com, choose **Add New → Project** and import this repo. Set **Root Directory** to `front-end`; the rest comes from `vercel.json`.
2. In the project, open **Storage → Create → Blob**, choose **public** access, and tick **"Add a read-write token env var"** so that `BLOB_READ_WRITE_TOKEN` is created.
3. Redeploy. Environment variables only apply to deployments built after they were added.

Every push to `main` redeploys automatically.

### Firebase (database rules)
Security rules and indexes live in this repo and are deployed with the Firebase CLI:

```bash
cd front-end
firebase login
firebase deploy --only firestore:rules,firestore:indexes
```

To point at a different Firebase project, copy `.env.example` to `.env.local` (and add the same `VITE_FIREBASE_*` values in Vercel), then change `appNamespace()` in `firestore.rules` and `storage.rules` to your web app's `appId`.

**Data model** (under `artifacts/{appId}/`): `public/data/{courses,lectures,quizzes,assignments}`, `courses/{id}/{reviews,posts}`, and per learner `users/{uid}` with `quizResults`, `submissions`, `progress/{courseId}` (enrolment, completion, lecture positions) and `reviewCards`. Data from the original version still works: older quizzes get stable question ids, older grades still display, and older posts recover their course id.

### Security
`firestore.rules` enforces:
- catalogue writes by the owning instructor only;
- learners write only their own records, and quiz attempts are immutable;
- instructors can change only the grading fields of a submission;
- roles cannot be changed after sign-up.

Upload permissions are enforced by the Vercel function described above.

Known limitations, to fix before wider use:
- Anyone can sign up as an instructor, and any instructor can read all learners' results (not only their own course's). Fixing this needs an invite flow or custom claims set server-side.
- Quiz answer keys are readable by the client, and scoring and badges run client-side. Server-side grading would need a function.
- Blob URLs are public but unguessable (a random suffix is added), so anyone who holds a submission's link can open it.
- The Vercel Hobby plan includes 1 GB of Blob storage. For long lectures, paste a direct video link instead of uploading.

## Demo script (3 minutes)
Run it in demo mode (`npm run dev:demo`, or a Vercel project built with `npm run build:demo`).

1. Log in as **Student**. Show the ranked next steps, each with its reason, then the "Needs work" topics with confidence bands, and "Not enough data" where evidence is thin.
2. Open **Review** and answer a card. The Hard / Good / Easy buttons show when it comes back (SM-2).
3. Take the **ML Fundamentals Quiz**: explanations after each answer, then the results show which misses joined the review deck and which badges were earned.
4. Open a lecture, play it, leave and return: it resumes where you stopped.
5. Log out, then log in as **Instructor**. The overview shows the high-risk learners with their reasons, and the quizzes with questions to check.
6. Open **Cell Biology Quiz → Item analysis**. Q3 ("plant cells but not animal cells") is flagged: most learners chose *Cell wall*, which is also a correct answer. The analysis found an ambiguous question on its own, and it is honest that the low discrimination could be chance with 18 learners.
7. Fix the question in the **Quiz builder**, or grade a submission with points and feedback.
