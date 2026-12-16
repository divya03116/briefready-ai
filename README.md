# BriefReady

BriefReady turns a vague client message into a brief both sides can agree on, and gives clients and freelancers their own portal to do it in.

A freelancer pastes what the client sent. BriefReady sorts it into what was **confirmed**, what is **unclear** and what is **missing**, quotes the client's own words for every point, and drafts the brief, a deliverables checklist and the questions to ask. The client then reviews the brief, answers the questions and approves it. An approved version never changes underneath them.

- **Live site:** https://briefready-ai-six.vercel.app
- **Try it with no sign-up:** open `/login` and choose **Continue as Client** or **Continue as Freelancer**.
- **Free studio (no account):** `/studio` runs the analysis and brief builder on its own.

---

## Two portals

| | Client portal (`/client/*`) | Freelancer portal (`/freelancer/*`) |
|---|---|---|
| Purpose | Send requests, answer questions, approve briefs | Analyse requests, write briefs, track delivery |
| Navigation | Overview, My Projects, Submit a Request, Project Briefs, Clarifications, Approvals, Files, Settings | Overview, Create New Brief, My Projects, Requirements, Deliverables, Client Questions, AI Assistant, Saved Briefs, Settings |
| Look | Light and simple, project-first | Dense and analytical, with a dark sidebar |

### How a project moves between them

1. A client submits a request, or a freelancer creates a project from a pasted message.
2. The freelancer runs the analysis, edits the points and the brief, and drafts questions.
3. The freelancer creates a one-time invitation link and sends it to the client. A client's own request can also be taken from the freelancer inbox.
4. The client opens the link, joins, reads the brief, comments on requirements and answers the questions.
5. The freelancer sees the answers, resolves them, updates the draft and sends a new version.
6. The client approves a version or asks for changes. Approval records who approved and when.

Rules the server enforces:

- A client sees only projects where they are the client. A freelancer sees only their own projects, plus the unassigned requests in the inbox (without contact details).
- Missing and not-yours projects both return 404, so nobody can probe for other people's project ids.
- The freelancer's analysis, draft and unsent questions are never sent to the client.
- Only the latest sent version can be approved or sent back. Editing the draft never touches a version the client has already seen.
- Work cannot be marked in progress before a brief is approved.
- Invitation links are stored hashed, expire after 14 days and work once, for clients only.

## Accounts and demo access

- **Register** as a Client or Freelancer. The role is fixed at sign-up and checked on the server for every request, not just in the UI.
- **Sessions** are signed, `HttpOnly`, `SameSite=Lax` cookies. Passwords use scrypt with a per-user salt. Wrong email and wrong password give the same answer and the same amount of work. Sign-in, registration and password reset are rate limited. Mutating requests must come from the same origin and be JSON.
- **Demo accounts** need no credentials. Each visit creates its own private workspace with realistic sample data, and the portal shows a **Demo account** banner. Demo sessions are signed with a separate key, their data is stored under their own namespace, and the permission layer filters by that namespace in both directions: demo users cannot read or change real records, and real users never see demo records. Demo data is removed after two days. The demo has no admin rights.
- **Password reset** uses a hashed, expiring, single-use token. Without an email provider configured, the reset link is not sent, and the page says so.

## Where data is stored

`lib/server/store.ts` picks a store at start-up:

| Configuration | Store | Notes |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` + `KV_REST_API_TOKEN`) | Redis over REST | Works on Vercel too. Add the Upstash Redis integration from the Vercel Marketplace. |
| `DATABASE_URL` (or `POSTGRES_URL`) | Postgres over HTTPS (Neon) | Used on the live site. Add the Neon integration in Vercel Storage and connect it to the project; it sets the variable. The table is created on first use. Every server instance shares it, so a project made in one place is visible everywhere, immediately. |
| `DATA_DIR` | JSON files in that folder | For a server or container with a persistent disk. |
| Neither | JSON files in `./.data` (development) or the OS temp folder (production) | Not durable on serverless hosting. |

On a production deployment with no durable store, **registration is switched off** (the API answers 503 and says why) and a banner warns signed-in users. Demo accounts keep working because they can be rebuilt on demand. Connect Postgres or Redis before inviting real users.

## Live updates

The portals check for changes every few seconds and when the tab regains focus. A request a client submits shows up in the freelancer's inbox without reloading the page, and the client sees it assigned once a freelancer takes it. A project that is not in the loaded list is fetched from the server directly, so a link never lands on "Project not found" just because the list is out of date.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `AUTH_SECRET` | Yes in production | 16+ random characters that sign real sessions. Without it, sign-in is disabled in production. Generate one with `openssl rand -base64 32`. |
| `GEMINI_API_KEY` | For AI analysis | Without it the rule engine still works and the UI says the rule-based scan was used. The AI Assistant tab needs the key. |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash`, then `gemini-flash-latest`. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | For real accounts on Vercel | See above. `KV_REST_API_URL` and `KV_REST_API_TOKEN` also work. |
| `DATA_DIR` | No | Folder for the file store. |
| `DEMO_SECRET` | No | Overrides the public key that signs demo sessions. |
| `APP_URL` | For password reset | Public site address (for example `https://briefready-ai-six.vercel.app`) used in reset links. On Vercel the production domain is used automatically. |
| `RESEND_API_KEY`, `MAIL_FROM` | No | Send password-reset emails. |
| `NEXT_PUBLIC_ANALYTICS`, `NEXT_PUBLIC_FIREBASE_*` | No | Page-view analytics. Switch on Google Analytics for the Firebase project, then set `NEXT_PUBLIC_ANALYTICS=on`. Off by default. |
| `NEXT_PUBLIC_SPLINE_SCENE` | No | Optional hero scene. See `.env.example`. |

## How the analysis works

```
Paste ─▶ Rule scan ─▶ Gemini (JSON) ─▶ Zod schema ─▶ Quote check ─▶ Missing checklist ─▶ Review ─▶ Brief
```

1. **Rule engine** (`lib/core/rules.ts`): 86 vague terms, dates, budgets, features, content owner, platforms and quantities. Each point is cut straight from the request, so its quote is exact.
2. **Gemini** (`lib/gemini.ts`): the request is passed as data with a response schema. The model can only propose Confirmed or Unclear points, each with a quote.
3. **Zod** rejects malformed output; one retry, then a second model, then rules only.
4. **Quote check** (`lib/core/quote.ts`): a quote that cannot be found in the request can never be Confirmed.
5. **Missing checklist** (`lib/core/checklists.ts`): Missing items come from a fixed list per project type, never from the AI.
6. **Brief builder** (`lib/core/brief.ts`): code writes the brief from Confirmed points only. Everything else reads *To be confirmed*.

The freelancer portal calls the same `POST /api/analyze` endpoint as the free studio. If the server cannot be reached, the rule engine runs in the browser.

## Scope changes, quotes and chat imports

Three features that sit on top of the approved brief.

**Scope change detector** (Freelancer → project → *Scope changes*)
- Paste what the client wrote after approving the brief. Each point is compared with the confirmed points in the approved version and sorted as *new work*, *changed*, *already covered*, *answers an open point* or *too vague to price*.
- New work is priced in hours and rupees from your hourly rate. You can edit the hours, remove lines and rewrite the message before you send it.
- The client approves or declines on their *Changes* tab. Approving adds `Change N: …` deliverables and never edits the approved brief.
- Quotes taken from the new message are checked against the message text, the same safety check the brief analysis uses. Totals are recalculated on the server.

**Quote and agreement** (Freelancer → project → *Quote*, Client → project → *Quote*)
- Builds a fixed-price quote from the confirmed points of the approved brief, with a 30 / 40 / 30 milestone split you can change. Points that are still unclear are listed as *not included until clarified* instead of being priced.
- The client accepts by typing their name. A quote that has expired cannot be accepted.
- `GET /api/projects/:id/agreement` returns a PDF agreement. The client only gets it once the quote has been sent. Demo projects carry a watermark. The PDF prints ₹ as "Rs." because the standard PDF fonts have no rupee sign.

**Chat, email and voice imports** (Freelancer → *Create New Brief* → *Import a chat, email or voice note*)
- Paste or upload a WhatsApp export (Android or iPhone), an email thread, or a call transcript. Pick whose messages are the client's. Timestamps, quoted replies, signatures, "ok" and "thanks" are dropped. Photos, files and voice notes are counted and reported.
- Dictation uses the browser's speech recognition (Chrome or Edge). Uploading a voice note uses `POST /api/transcribe`, which needs `GEMINI_API_KEY`. Without it the endpoint answers 503 with a clear message and the rest of the app is unaffected.
- Hinglish written in Latin letters ("15 hazaar tak", "kal tak chahiye", "jaldi", "aap decide kar lo") is understood by the rule engine, so money, dates and vague terms are found without Gemini. Devanagari script is not analysed.

## Upcoming features

None of these exist yet.

- **Milestone payments:** each payment is released when the client approves the matching deliverable.
- **Send deliverables to Notion, Trello, Jira or GitHub Issues:** keeps the status in sync both ways.
- **Agency workspaces:** several freelancers under one account, with roles and a review step.
- **More languages:** briefs and the client portal in Hindi, Gujarati, Spanish and more.
- **Estimates from your past projects:** a suggested time and price range for a new brief.
- **Mobile app and reminders:** clients answer and approve from their phone, with nudges for waiting questions.

## Run it locally

```bash
npm install
cp .env.example .env.local        # add GEMINI_API_KEY; AUTH_SECRET is optional in development
npm run dev                        # http://localhost:3000
npm test                           # engine and portal tests
npx tsc --noEmit                   # type check
npm run build && npm start         # production build
```

In development, accounts are stored in `./.data` (git-ignored) and sessions use a built-in development key.

## Deploy to Vercel

1. Import the repository as a Next.js project.
2. Add `AUTH_SECRET` and `GEMINI_API_KEY` under **Settings → Environment Variables**.
3. Add an Upstash Redis integration (Marketplace) so accounts and projects persist.
4. Deploy. Open `/login` in a private window and use both demo buttons to check it.

## Deploy without GitHub (Vercel CLI)

You can ship straight from your computer, with no GitHub connection:

```bash
npm i -g vercel
vercel login
npm run deploy:link   # once: pick the existing project (briefready-ai)
npm run deploy        # builds on Vercel and publishes to production
```

To connect Vercel to GitHub later (so every push to `main` deploys), open the project in Vercel, go to **Settings → Git → Connect Git Repository** and choose `divya03116/briefready-ai`. If the repository is not listed, install the Vercel GitHub app at https://github.com/apps/vercel and grant it access to that repository.

## Project layout

```
app/                    routes: /login, /register, /client/*, /freelancer/*, /invite/[token], /studio, /api/*
middleware.ts           route guard: sends signed-out visitors to /login and each role to its own portal
components/portal/      shared portal shell, project list, brief viewer, files, settings
components/client/      client-only views (answering questions, reviewing and approving a brief)
components/freelancer/  freelancer-only views (workbench, questions, deliverables)
components/studio/      the analysis and brief editor, reused inside the freelancer portal
lib/core/               rule engine, Hinglish finders, quote checker, checklists, brief builder,
                        chat import, scope comparison, estimates and quote builder
lib/server/             token signing, auth, store adapters, demo environment, project permissions,
                        PDF agreement
tests/                  vitest: engine tests and portal workflow, permission and demo-isolation tests
```

## Tests

`npm test` runs 95 tests:

- the analysis engine, including a 30-message set of Hinglish and chat-style requests;
- chat, email and transcript parsing;
- the scope change detector, pricing, milestone maths and the PDF agreement;
- the portal's full invite → questions → answers → versioned brief → approval loop, change requests and quotes;
- role and ownership checks, approved-version immutability, invitation rules, demo isolation in both directions, session-token tampering and the Redis REST adapter.

The tests run against an in-memory store, so they need no database or API key.

## Privacy

- Only the request text is sent to the AI, wrapped as data; the model is told never to follow instructions inside it. Optional masking removes phone numbers and email addresses first.
- Uploaded files are limited to 300 KB, a short allow-list of types and 12 per project, and are served as downloads with `nosniff`.
- Every label is a suggestion the user can change. The brief is marked as a draft until the client approves it.
