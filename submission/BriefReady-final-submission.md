---
title: BriefReady — Final Product Document
---

# BriefReady

**Team IDEONIX · Final round submission**

BriefReady turns a client's informal message into a checked project brief, and then carries the project through approval, change requests, a quote and an agreement. It has two separate portals: one for the freelancer who does the work and one for the client who asks for it.

| | |
|---|---|
| Live product | https://briefready-ai-six.vercel.app |
| Source code | https://github.com/divya03116/briefready-ai (branch `main`) |
| Try it without signing up | Open `/login` and choose **Continue as Client** or **Continue as Freelancer** |

---

## 1. What a judge can do in five minutes

1. Open the live link, then **Sign in → Continue as Freelancer**.
2. **Create New Brief → Import a chat, email or voice note.** Paste a WhatsApp export, pick the client's name, analyse it. Every point is shown as *Confirmed*, *Unclear* or *Missing*, with the client's own words as evidence.
3. Open the project **Sunrise ordering app → Scope changes.** Paste a new message from the client. BriefReady compares it with the approved brief and prices only the new work.
4. Open the **Quote** tab and download the PDF agreement.
5. Open a second window, choose **Continue as Client**, go to **Approvals** and approve or decline the change.

Everything in a demo account is sample data in a private space. Nothing touches real accounts.

---

## 2. Complete list of features built

### Public site
- Landing page with 3D scenes, a scroll story, a live demo that runs the real analysis engine, FAQ and a "New and upcoming features" section.
- One light design across the whole product, before and after sign-in.
- Sign in and Try a demo buttons.

### Accounts and security
- Registration where the person chooses Client or Freelancer, sign in, sign out, session that survives a refresh, and a clear message for a wrong password.
- Route guard in middleware: a signed-out visitor goes to `/login`, and each role is sent to its own portal. Opening the other role's pages redirects back.
- Every API action is checked on the server for role and ownership. The browser is never trusted.
- Password reset by email (needs an email key to send; the page says so when it is missing).
- Demo accounts for both roles. Each demo visitor gets an isolated space, so demo changes never reach real users and one visitor never sees another's changes.

### Freelancer portal
- Overview with counts and recent activity.
- **Create New Brief:** paste a client message or email, pick a sample, analyse it, edit the points and the brief, save it as a project.
- Analysis in four parts: confirmed requirements, unclear requirements, missing decisions and vague words. Each point carries the client's quotation. Gemini proposes points, and every quotation is checked against the original text. A quote that cannot be found is flagged for review instead of being trusted.
- If no Gemini key is available, a built-in rule engine does the analysis and the screen says so.
- My Projects with search and status filter, project detail with tabs: Overview, Requirements, Brief, Deliverables, Client questions, Scope changes, Quote.
- Deliverables checklist: add, edit, delete, complete, reopen, filter. Saved after every change.
- Client questions: generate, edit, send, see answers, mark resolved.
- AI Assistant, Saved Briefs, Settings.
- Invitation links so a client can join one project securely.

### Client portal
- Overview, My Projects (search, sort, filters, progress), Submit a Request (informal text is welcome), Project Briefs, Clarifications, Approvals, Files, Settings.
- Read the brief, comment on a requirement, request changes or approve a version. Approval stores the time. An approved version never changes quietly; edits become a new version.
- Answer clarification questions and see which requirement each one belongs to.

### Shared workflow
- Both portals read the same project. A request submitted by a client appears for the freelancer without a refresh (the page checks every four seconds), and the other way round.
- Version record of every brief: submitted, approved, changes requested, superseded.
- A client can see only their own projects. A freelancer sees only their own.

### New in this round
1. **Scope change detector.** Compares a new client message with the approved brief. Each point is sorted as new work, changed, already covered, answers an open point, or too vague to price. New work is priced from the freelancer's hourly rate. The client approves or declines. An approved change adds deliverables and never edits the approved brief.
2. **Quote and agreement.** A fixed-price quote with milestones built from the approved brief. Unclear points are listed as "not included until clarified". The client accepts by typing their name, and an expired quote cannot be accepted. A PDF agreement is generated on the server.
3. **Chat, email and voice imports.** WhatsApp exports (Android and iPhone), email threads and call transcripts. Only the client's words are used. Photos, files and voice notes are counted. Dictation works in Chrome and Edge. Uploading a voice note is transcribed by Gemini.
4. **Hinglish understanding.** Money ("15 hazaar tak", "dedh lakh"), dates ("kal tak", "agle hafte tak", "Diwali tak"), vague words ("jaldi", "kuch catchy sa", "aap decide kar lo") and counts ("teen banner") are understood without Gemini.

### Reliability work in this round
- A project that is not in the loaded list is fetched directly before the page ever says "not found".
- Data is stored in Postgres, so it is the same on every server instance.
- The whole project card is clickable, not just a small link.
- Empty states, double clicks, wrong files and missing keys all give a plain message instead of an error.

---

## 3. Technical architecture and implementation

**Stack.** Next.js 15 (App Router) and React 19, TypeScript, Tailwind CSS v4, Framer Motion, Three.js and GSAP on the landing page, zod for input checks, pdf-lib for the agreement, `@google/genai` for Gemini, Vitest and Playwright for tests. Hosted on Vercel with a Neon Postgres database.

```
Browser (React)
  ├─ Landing, /login, /register
  ├─ /client/*      Client portal
  └─ /freelancer/*  Freelancer portal (includes the analysis studio)
        │  fetch
        ▼
middleware.ts  — signed-out → /login, wrong role → its own portal
        ▼
/api/*  — every route re-checks the session, the role and ownership
  ├─ /api/analyze            rule engine + Gemini, quotes verified
  ├─ /api/projects[/id]      one action endpoint, zod-validated
  ├─ /api/projects/id/agreement   PDF (pdf-lib)
  ├─ /api/transcribe         audio → text (Gemini)
  └─ /api/auth, /api/invites, /api/demo
        ▼
lib/server/projects.ts  — all permission rules and state changes
lib/server/store.ts     — Postgres, or Redis REST, or a file when neither is set
lib/core/*              — engine used by both the server and the browser
```

**Where the logic lives**
- `lib/core/rules.ts`, `vague.ts`, `hinglish.ts` — the rule engine: requirements, money, dates, vague words, Hindi-English.
- `lib/core/quote.ts` — the safety check that makes sure every quotation really appears in the client's message.
- `lib/core/pipeline.ts` — merges Gemini points with rule points and builds the review.
- `lib/core/chatimport.ts` — parses WhatsApp, email and transcripts and picks the client's messages.
- `lib/core/scope.ts`, `estimate.ts`, `pricing.ts` — comparison with the approved brief, hours and rupees, quote and milestones.
- `lib/server/projects.ts` — the single place where permissions are decided. Actions are listed in a zod union and each one is limited to the role that may use it. Freelancer drafts are hidden from clients when a project is read. Totals are recalculated on the server, so a tampered request cannot change a price.
- `lib/server/agreement.ts` — the PDF.

**Decisions worth knowing**
- **The approved brief is immutable.** Changes become new versions or change requests, which keeps a clear record of what was agreed.
- **Gemini is optional.** The product works with the rule engine alone, and says when Gemini was not used. When it is used, nothing it returns is trusted until the quotation check passes.
- **One store interface, three backends.** Vercel instances do not share a disk, so production uses Postgres. Local development uses a file.
- **Demo isolation by namespace.** Every demo visitor gets their own namespace, and demo sessions cannot write outside it.
- **PDF text.** The standard PDF fonts have no rupee sign, so the agreement prints "Rs.".

---

## 4. Improvements completed after the previous round

**What we planned.** The repository's earlier README listed three improvements: (I1) merging a client's reply into the open questions, (I2) Hinglish and chat-style input, and (I3) version history.

**What we built, honestly.**

| Item | Status | Detail |
|---|---|---|
| I2 · Hinglish and chat-style input | **Delivered** | Hinglish money, date and vague-word finders, Hindi count words, short-message handling, chat/email/transcript import, and a 30-request test set that passes. |
| I3 · Version history | **Partly delivered** | Every brief version is saved with its status and can be opened, and the approved version is protected. There is no side-by-side comparison and no restore button. |
| I1 · Client-reply merge | **Not delivered** | Clients answer questions in their portal and the freelancer updates the brief. Answers are not matched to points and merged automatically. |

**What we built instead, in the same time.** The scope change detector, the quote and PDF agreement, and the chat/email/voice import, all described above. We chose these because they finish the main journey (brief → approval → change → quote → agreement) rather than adding one more step to it.

*Team leader: please check this table against what was named at the previous round before submitting, and edit it if it differs.*

---

## 5. Testing

All results below were run on the live site, https://briefready-ai-six.vercel.app, after the last deployment, except the unit tests, which run on the source code.

| Suite | What it covers | Result |
|---|---|---|
| Unit tests (`npm test`) | Analysis engine, 30 Hinglish and chat-style requests, chat parsing, scope detector, pricing, PDF, portal workflow, permissions, demo isolation | **95 / 95 pass** |
| Server checks, live | Registration, sign in, roles, invitations, brief approval, permission failures (401/403/404), demo isolation, analysis | **85 / 85 pass** |
| Feature checks, live | Change request create → send → client decision, quote build → send → accept, PDF download, a different user cannot download the PDF, demo versions, transcribe guard | **45 / 45 pass** |
| Smoke checks, live | Pages respond, analysis returns points | **20 / 20 pass** |
| Browser run, live (Playwright) | Chat import and participant picking, dictation (mocked microphone), upload message, Hinglish note, scope comparison, edit hours, send, quote, PDF download, client approves a change, mobile layout (390 px) | **16 / 16 pass** |

**Security checks included.** A client cannot reach freelancer routes. A freelancer cannot open another freelancer's project. A client cannot open another client's project. Demo accounts cannot write to real records. Every API route refuses a request from the wrong role.

**Layout.** Every portal page was checked at desktop, tablet and phone widths for sideways scrolling and console errors.

**Bugs the testing found, and fixed**
- A wrong password reloaded the page and hid the error message.
- A password-reset link was built from request headers and could point to another site. It now uses a fixed site address.
- A floating pill covered the client's Approve button.
- Two phrases from the same words (for example "8 social media posts" and "social media posts") were priced twice. They are now merged.
- Clicking a project's title did nothing. The whole card now opens the project.
- The note that a message mixes Hindi and English was calculated but never shown. It is now shown on the review.
- Firebase Analytics printed errors in the browser console. It is now off until Google Analytics is switched on for the project.

**Not tested, and why**
- **Gemini analysis and voice-note upload.** There is no Gemini key on the server yet. The product falls back to the rule engine and says so, and the upload returns a clear message. Both paths were tested; the Gemini path itself was not.
- **Real microphone dictation.** It was tested with a mocked recognizer, not a live microphone.
- **Password-reset email.** No email key is set.
- **Automated security scan (HawkScan).** No scan key was available.

---

## 6. Roadmap and future development

**Next**
- Client-reply merge: match each client answer to an open question and move points from Unclear to Confirmed only when the quote check passes. This closes the gap in section 4.
- Version comparison and restore on every brief.
- Gemini for voice notes in the live product, and Devanagari script support.

**Then**
- **Milestone payments:** each payment is released when the client approves the matching deliverable.
- **Sync deliverables** to Notion, Trello, Jira or GitHub Issues, both ways.
- **Agency workspaces:** several freelancers under one account with roles and a review step.
- **More languages** for briefs and the client portal: Hindi, Gujarati, Spanish and more.

**Later**
- **Estimates from past projects:** a suggested time and price range for a new brief.
- **Mobile app and reminders** so clients can answer and approve from a phone, with nudges for waiting questions.

---

## 7. Run it yourself

```bash
git clone https://github.com/divya03116/briefready-ai.git
cd briefready-ai
npm install
cp .env.example .env.local     # add GEMINI_API_KEY to turn on AI analysis
npm run dev                    # http://localhost:3000
npm test                       # 95 tests, no keys or database needed
```

Without any keys the site runs, the demo accounts work and the rule engine does the analysis. See the README for the production settings (`AUTH_SECRET`, a Postgres or Redis store, `GEMINI_API_KEY`).
