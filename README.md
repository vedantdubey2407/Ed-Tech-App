# EduVerse

**Learn what sticks.** EduVerse is a course platform (lectures, quizzes, assignments, discussion) built around learning evidence. Every quiz answer feeds three real algorithms:

| What | Method | Where |
| --- | --- | --- |
| Missed questions come back before you forget them | **SM-2 spaced repetition** (Wozniak, 1990) | `src/lib/learning/sm2.js` |
| Topic mastery with honest uncertainty | **Recency-weighted Wilson score interval** (90%), classified on the lower bound | `src/lib/learning/mastery.js` |
| Instructors see which questions are broken | **Classical item analysis**: difficulty *p*, corrected point-biserial discrimination with Fisher-z 90% interval, distractor analysis, KR-20 reliability | `src/lib/learning/itemAnalysis.js` |
| Which learners are slipping, and why | **Transparent rule-based early warning** (not a trained model: there is no labelled outcome data to train or validate one) | `src/lib/learning/risk.js` |
| What to do next | **Explainable priority ranking**: every recommendation carries its reason | `src/lib/learning/recommendations.js` |

Nothing is hard-coded or invented: each number on screen is computed from stored activity, and the UI says when there is not enough data (for example, fewer than 3 answers on a topic, or fewer than 5 learners on a quiz).

## Quick start

```bash
cd front-end
npm install

npm run dev:demo   # full app on a built-in sample dataset, no Firebase needed
npm run dev        # against the Firebase project (see "Firebase setup")
```

In demo mode the login page has one-click **Student** and **Instructor** accounts. A banner makes clear that course content is real but the learners and their activity are simulated. **Reset demo data** restores the original state.

```bash
npm run test       # 51 unit + integration tests (Vitest)
npm run lint
npm run build      # Firebase build;  npm run build:demo for the demo build
npm run check      # lint + test + build
```

## Features

**Learners**
- Dashboard with ranked, explained next steps (urgent deadlines, due reviews, weakest topic, next lecture), streak, score trend and deadlines
- Catalogue with search and category filters; enrolment
- Lecture player that saves your position, resumes where you stopped, and marks a lecture complete at 90% watched
- Quizzes: one question at a time, answer order shuffled per attempt, keyboard shortcuts (1–6, Enter), explanation after every answer, topic breakdown and full answer review
- Review: an SM-2 session with Hard / Good / Easy ratings and a preview of the next interval
- Progress: topic mastery with confidence bars, score history chart, badges, review-deck stats, submissions
- Assignments: drag-and-drop upload with progress, late detection, resubmission, scores and feedback
- Threaded course discussion (instructor replies are marked) and reviews with a rating distribution

**Instructors**
- Overview: learners, high-risk flags with reasons, grading queue, unanswered questions, quiz items to check
- Course manager: learner table with risk status and "why", quizzes, lectures (upload or link) and assignments (due date and points)
- Quiz builder: topics, 2–6 options, explanations, reordering and duplication, full validation; edit existing quizzes
- Item analysis per quiz, with plain-language flags (miskeyed, ambiguous, too hard or too easy, unused distractors)
- Grading: numeric scores out of max points, written feedback, score distribution, list of learners who haven't submitted

## Architecture

```
front-end/src
├── lib/learning/        pure, tested algorithms (no React, no Firebase)
├── lib/*.js             loaders that combine data + algorithms for pages
├── api/
│   ├── services.js      every domain operation and its validation, written once
│   ├── backends/firebase.js   Firestore / Auth / Storage adapter
│   ├── backends/demo.js       in-browser store with the same interface (demo + tests)
│   └── backends/demoSeed.js   real course content + simulated cohort (2PL IRT model)
├── contexts/ hooks/     auth/profile, toasts, async + live data hooks
├── components/          design system (ui/), learning visualisations, layout
└── pages/               routed pages (react-router), lazy-loaded
```

The backend is chosen at build time (`VITE_DATA_MODE`), and the unused one is removed from the bundle.

## Firebase setup

1. Copy `front-end/.env.example` to `front-end/.env.local` and fill in your web-app config. Without it, the app uses the original `ed-tech-app-d4d5d` project.
2. Deploy rules and indexes (needs the Firebase CLI):
   ```bash
   cd front-end
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
   If you use a different Firebase project, change `appNamespace()` in both `storage.rules` and `firestore.rules` to your web app's `appId`.
3. Storage CORS (for video playback from other origins): `gsutil cors set cors.json gs://<bucket>`. Add your production domain to `cors.json` first.

**Data model** (under `artifacts/{appId}/`): `public/data/{courses,lectures,quizzes,assignments}`, `courses/{id}/{reviews,posts}`, and per learner `users/{uid}` with `quizResults`, `submissions`, `progress/{courseId}` (enrolment, completion, lecture positions) and `reviewCards`. Existing data from the previous version still works: older quizzes get stable question ids, older grades still display, and older posts recover their course id.

### Security
`firestore.rules` and `storage.rules` enforce: catalogue writes by the owning instructor only; learners write only their own records; attempts are immutable; instructors can change only the grading fields of a submission; roles cannot be changed after sign-up; uploads are limited by size and type.

Known limitations, to fix before real-world use:
- Anyone can sign up as an instructor, and any instructor can read all learners' results (not just their own course's). Restricting this needs an invite flow or a Cloud Function with custom claims.
- Quiz answer keys are readable by clients, and scoring and badges happen client-side. Server-side grading needs a Cloud Function.
- The rules have not been run against the Firebase emulator, because the build environment couldn't download it. Run `firebase emulators:start` and test before relying on them.

## Deploy (Vercel + Vercel Blob, recommended)

The app is hosted on Vercel. Uploaded files (lecture videos, assignment submissions) go to **Vercel Blob**, while Firestore and Firebase Auth stay on Firebase's free plan.

1. On vercel.com, choose **Add New → Project**, import the GitHub repo, and set **Root Directory** to `front-end`. The framework (Vite), build command and output folder come from `vercel.json`.
2. In the project, open **Storage → Create → Blob**, create a **public** store and connect it to the project. This sets `BLOB_READ_WRITE_TOKEN`.
3. Redeploy (Deployments → ⋯ → Redeploy) so the function picks up the token.

How uploads work: the browser asks `api/blob-upload.js` for a short-lived upload token. The function verifies the Firebase ID token using Google's public keys (no service account needed), reads the user's role, and applies `api/_lib/uploadPolicy.js`: only instructors can upload videos into their own folder (up to 200 MB), and learners can only submit into their own folder (up to 25 MB). The file then goes straight from the browser to Blob.

Notes:
- Vercel Hobby includes 1 GB of Blob storage. For long lectures, paste a direct video link instead of uploading.
- Blob URLs are public but unguessable (a random suffix is added). Anyone holding a submission's link can open it.
- Files uploaded to Firebase Storage before the move can't be served while that project's billing is disabled, so re-upload them.
- To use Firebase Storage instead (Blaze plan), set `VITE_FILE_STORAGE=firebase`.
- Local development of uploads needs `vercel dev`, because `npm run dev` does not serve `/api`.

**Firebase Hosting** still works for everything except uploads: `npm run build && firebase deploy --only hosting`.

## 3-minute demo script
1. Log in as **Student** (Riya). Show the ranked next steps: each says *why*. Point out "Needs work" topics with their confidence bands, and "Not enough data" where evidence is thin.
2. Open **Review** and answer a card. The Hard / Good / Easy buttons show the next interval (SM-2).
3. Take the **ML Fundamentals Quiz**: per-answer explanations, then the results screen shows which misses went into the review deck and which badges were earned.
4. Open a lecture, play, leave and come back: it resumes from your position.
5. Log out, then log in as **Instructor**. The overview shows the 5 high-risk learners with reasons and the quizzes with items to check.
6. Open **Cell Biology Quiz → Item analysis**. Q3 ("plant cells but not animal cells") is flagged: 61% chose *Cell wall*, which is also correct. The analysis found a genuinely ambiguous question with no human input, and it is honest that the low discrimination could be chance with 18 learners.
7. Fix it in the **Quiz builder**, or grade a submission with points and feedback.
