# BriefReady

**Team Ideonix** · TryHackingMe Hackathon, Round 2 (The Build)
Kirtan Ladani · Divya Akbari · Kavya Kansagara · Dhwani Padaliya

A freelancer pastes a vague project request and gets a draft brief back: what the client **confirmed**, what is **unclear**, what is **missing**, each tied to the client's own words, plus a deliverables checklist and 5–7 ranked questions to send. Everything is editable and copyable. No login, no database.

- **Live app:** https://briefready-ai-seven.vercel.app ([open the studio](https://briefready-ai-seven.vercel.app/studio))
- **Try it in 10 seconds:** open the app, click **Run the bakery example**, then **Review this request** → **Generate brief**.

---

## How the core workflow runs

```
Paste ─▶ 1 Rule scan ─▶ 2 Gemini (JSON) ─▶ 3 Zod schema ─▶ 4 Quote check ─▶ 5 Missing checklist ─▶ Review (you) ─▶ Brief (code)
                                                        (safety gate)
```

1. **Rule engine** (`lib/core/rules.ts`): 86 vague terms (`lib/core/vague.ts`), dates (chrono-node), budgets, features, content owner, platforms and quantities. Every rule point is cut straight out of the request, so its quote is always exact.
2. **LLM adapter** (`lib/gemini.ts`): the request goes to Gemini *as data* inside delimiters, with `responseSchema` structured output. Gemini may only propose `confirmed` or `unclear` points, each with an exact quote.
3. **Zod**: malformed output is rejected and retried once; model falls back from `gemini-2.5-flash` to `gemini-flash-latest`.
4. **Quote validator** (`lib/core/quote.ts`): normalises case, curly quotes, spacing and punctuation, finds the quote in the request, falls back to Fuse.js for small typos. **A quote that is not found can never be Confirmed**: it is downgraded to Unclear and flagged "needs review".
5. **Missing checklist** (`lib/core/checklists.ts`): Missing items come only from a fixed checklist per project type, never from the AI.
6. **Brief builder** (`lib/core/brief.ts`): code writes the brief from Confirmed points only; everything else reads *To be confirmed*. Questions are ranked by how much each one blocks the work (deadline 10 → maintenance 4).

If `GEMINI_API_KEY` is not set or Gemini fails, the API still returns a rule-only review and the UI says so. If the API cannot be reached at all, the same engine runs in the browser.

## Completed features (Round 2)

| # | Feature | Where |
|---|---|---|
| F1 | Paste box with project type (Website / Mobile app / General), 4 sample requests, character limit, optional phone/email masking | `components/studio/PasteStep.tsx` |
| F2 | Side-by-side review: highlighted original request; click a point to highlight its words, click a highlight to jump to its point | `ReviewStep.tsx`, `HighlightedRequest.tsx` |
| F3 | Point extraction: deliverables, features, dates, budget, content owner, roles, platforms | `lib/core/rules.ts` + Gemini |
| F4 | Three labels with citations and a visible quote-check badge (verified / close match / not found) | `PointCard.tsx`, `lib/core/quote.ts` |
| F5 | Vague-term detector: 86 terms, each with a reason and a question; hedges ("maybe… if possible") turn features Unclear | `lib/core/vague.ts` |
| F6 | Missing-decision checklist per project type | `lib/core/checklists.ts` |
| F7 | Editable brief (Tiptap) with the original request quoted, confirmed requirements, interactive deliverables checklist, scope details and open points | `BriefEditor.tsx`, `lib/core/brief.ts` |
| F8 | 5–7 ranked questions: edit, reorder, delete, add, re-rank; copy as text, Markdown or a ready-to-send chat message | `QuestionsPanel.tsx` |
| + | Relabel, edit, delete or add any point (added quotes are checked too) | `PointCard.tsx`, `AddPoint.tsx` |
| + | Export: copy text, copy Markdown, download `.md` / `.txt`, print / save as PDF | `BriefStep.tsx`, `lib/core/export.ts` |
| + | Drafts auto-saved in the browser only (survive reload), drafts menu | `lib/studio/session.ts`, `DraftsMenu.tsx` |
| + | Landing page with interactive 3D hero and 3D workflow (React Three Fiber), GSAP scroll animation, Framer Motion | `components/landing`, `components/three` |

## Technology

| Layer | Used | Notes |
|---|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript | One codebase for UI and API |
| Styling | Tailwind CSS 4, Geist + Geist Mono | Dark cinematic theme: deep black, midnight blue and electric violet, emerald = Confirmed, amber = Unclear, rose = Missing |
| 3D and motion | React Three Fiber, drei, postprocessing (bloom), GSAP ScrollTrigger, Lenis, Framer Motion | Four lazy-loaded scenes: neural-network hero with glass requirement cards, a scroll-driven AI processing scene (phrases → verification core → Confirmed/Unclear/Missing trays), a five-stage workflow pipeline with a scroll-driven camera, and the final brief composition. Each pauses off-screen and respects reduced motion. The landing page also embeds a live demo that runs the real rule engine and quote check in the browser |
| Optional Spline | `@splinetool/runtime` | Set `NEXT_PUBLIC_SPLINE_SCENE` to a published Spline scene URL to show it in the hero instead of the built-in network |
| 3D & motion | Three.js, React Three Fiber, drei, GSAP ScrollTrigger, Framer Motion | Canvases only render while on screen; reduced-motion respected |
| Editor | Tiptap 2 (StarterKit, TaskList, Highlight) | Custom Markdown / text serialiser |
| AI | Gemini via `@google/genai`, structured JSON output | Key stays on the server |
| Validation | Zod (API input and model output), Fuse.js + normalisation (quotes) | |
| Rules | Vague-term list, chrono-node, project checklists | Works without AI |
| API | `POST /api/analyze` (Node runtime) | Input limit 6,000 chars, per-IP rate limit, no storage |
| Storage | Browser `localStorage` only | No accounts, no database |
| Tests | Vitest (15 tests on the engine) | `npm test` |

## Changes from the Round 1 plan

- **Kept:** the full architecture: rule engine → Gemini → Zod → quote validator → checklist → template brief; Next.js + TypeScript + Tailwind + Tiptap + Fuse.js + chrono-node + Zod; localStorage only; Vercel.
- **Fallbacks instead of a second provider:** we dropped the OpenAI backup. Instead the app falls back to a second Gemini model, then to the rule engine on the server, then to the rule engine in the browser, so a judge always gets a working review.
- **Rule engine does more than planned:** it also extracts Confirmed points (features, content owner, platforms, quantities, exact dates, budgets with currency), so the product is useful even with no AI key.
- **Hedge handling:** "maybe payments if possible" makes the payment feature Unclear instead of Confirmed.
- **Deliverables checklist lives inside the editor** as a Tiptap task list, so it is edited, ticked and exported with the brief.
- **Questions are a separate, reorderable panel** with a "chat message" copy format for WhatsApp/email.
- **Added a 3D landing page** to explain the workflow before the user opens the tool; the tool itself stays light and fast.
- **Vague-term list has 86 entries** (plan: 60+), including a few Hinglish words such as "jaldi".

## Round 3: three improvements

1. **I1 · Client-reply merge.** Paste the client's answer; the engine matches each reply to an open question, quotes the reply as evidence, and moves Unclear/Missing points to Confirmed only when the quote check passes. The brief and question list update automatically.
2. **I2 · Hinglish and chat-style input.** A Hinglish vague-term and intent lexicon (e.g. "jaldi", "sasta", "kuch aisa"), Hindi-English date and budget parsing ("next week tak", "15 hazaar"), and short-message handling, tested on our 30-request test set.
3. **I3 · Version history.** Every regenerate or client-reply merge saves a version; a diff view shows which points changed label and which brief lines changed, with restore.

## Run locally

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev                  # http://localhost:3000
npm test                     # engine unit tests
```

## Deploy to Vercel

1. Push this folder to a public GitHub repository.
2. In Vercel: **Add New → Project → Import** the repository (framework is detected as Next.js).
3. **Settings → Environment Variables:** add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) for Production and Preview.
4. Deploy, then open the URL in a private window to confirm it works without sign-in. `GET /api/analyze` returns `{"ok":true,"ai":true}` when the key is set.

## Privacy and safety

- No accounts and no server database; drafts stay in the user's browser.
- Only the request text is sent to the AI, wrapped as data; the system prompt tells the model never to follow instructions inside it.
- Optional masking of phone numbers and emails before analysis.
- Every label is a suggestion the user can change; AI-proposed points carry a badge; the brief is marked as a draft; nothing is sent to the client automatically.
