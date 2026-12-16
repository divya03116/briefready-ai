/**
 * Demonstration data. Each demo visit gets its own namespace (`ns`): its users, projects, files and invitations
 * carry that id, no query ever returns them to anyone else, and real accounts never see them.
 * The content is rebuilt deterministically from the namespace, so it survives a server restart.
 */
import { buildReview } from "@/lib/core/pipeline";
import { rankQuestions } from "@/lib/core/brief";
import { buildQuote } from "@/lib/core/pricing";
import { compareToBrief, draftSummary, totalsFor } from "@/lib/core/scope";
import type { ProjectType, Review } from "@/lib/core/types";
import { uid } from "@/lib/core/types";
import { reviewToDoc } from "@/lib/portal/briefDoc";
import type { ChangeRequestDoc, ProjectDoc, QuestionDoc, Role } from "@/lib/portal/types";
import { SAMPLES } from "@/lib/samples";
import { randomToken } from "./token";
import { getStore } from "./store";
import type { UserDoc } from "./auth";

const DAY = 864e5;
const H = 36e5;
export const DEMO_TTL = 2 * DAY;

/** A sample change request, so the scope check and approval flow can be tried straight away. */
function demoChange(approved: Review, now: number, clientName: string): ChangeRequestDoc {
  const message = "Can we also add push notifications for order updates? And we now want a loyalty points screen. Please keep it simple.";
  const review = buildReview(message, "mobile_app", undefined, undefined, new Date(now));
  const cmp = compareToBrief(approved.points, review.points);
  const rate = 1500;
  return {
    id: "demo_cr_1",
    number: 1,
    message,
    baseVersion: 1,
    items: cmp.items,
    rate,
    ...totalsFor(cmp.items, rate),
    summary: draftSummary({ items: cmp.items, rate, baseVersion: 1, client: clientName.split(" ")[0] }),
    status: "sent",
    createdAt: now - 3 * H,
    sentAt: now - 2 * H,
  };
}

export const demoIds = (ns: string) => ({ client: `demo_c_${ns}`, freelancer: `demo_f_${ns}` });

export async function createDemoSession(role: Role): Promise<UserDoc> {
  await pruneDemo().catch(() => {});
  const ns = `${Date.now().toString(36)}${randomToken(4).replace(/[^a-z0-9]/gi, "").toLowerCase()}`;
  await ensureDemo(ns);
  const ids = demoIds(ns);
  return (await getStore().get<UserDoc>("users", role === "client" ? ids.client : ids.freelancer))!;
}

/** Delete demo data older than the TTL. The namespace starts with its creation time. */
async function pruneDemo() {
  const store = getStore();
  const old = (ns?: string) => !!ns && Date.now() - parseInt(ns.slice(0, 8), 36) > DEMO_TTL;
  for (const u of await store.list<UserDoc>("users")) if (u.demo && old(u.ns)) await store.del("users", u.id);
  for (const p of await store.list<ProjectDoc>("projects")) if (p.ns && old(p.ns)) await store.del("projects", p.id);
}

function sample(id: string) {
  const s = SAMPLES.find((x) => x.id === id)!;
  return { text: s.text, type: s.type as ProjectType };
}

function analysed(id: string): Review {
  const s = sample(id);
  return buildReview(s.text, s.type);
}

/** Questions drawn from the real analysis, linked to the requirement they are about. */
function questionsFrom(review: Review, count: number, ago: number): QuestionDoc[] {
  return rankQuestions(review.points, review.projectType, count, count).map((q, i) => {
    const point = review.points.find((p) => p.question === q.text);
    return { id: `demoq_${i}_${q.id.slice(-4)}`, text: q.text, requirement: point?.title, status: "draft", createdAt: Date.now() - ago - i * 1000 };
  });
}

export async function ensureDemo(ns: string): Promise<void> {
  const store = getStore();
  const ids = demoIds(ns);
  if (await store.get("users", ids.client)) return;
  const now = Date.now();

  const client: UserDoc = {
    id: ids.client,
    email: `client-${ns}@demo.briefready.invalid`,
    name: "Priya Nair",
    role: "client",
    company: "Sunrise Bakery",
    demo: true,
    ns,
    createdAt: now,
  };
  const freelancer: UserDoc = {
    id: ids.freelancer,
    email: `freelancer-${ns}@demo.briefready.invalid`,
    name: "Maya Chen",
    role: "freelancer",
    headline: "Web and mobile designer",
    demo: true,
    ns,
    createdAt: now,
  };

  const base = (over: Partial<ProjectDoc>): ProjectDoc => ({
    id: uid("prj"),
    ns,
    name: "",
    type: "website",
    description: "",
    status: "drafting",
    request: "",
    versions: [],
    questions: [],
    deliverables: [],
    comments: [],
    activity: [],
    files: [],
    createdBy: ids.freelancer,
    createdAt: now,
    updatedAt: now,
    ...over,
  });
  const act = (ago: number, who: "c" | "f", text: string) => ({
    id: uid("a"),
    at: now - ago,
    actorName: who === "c" ? client.name : freelancer.name,
    role: (who === "c" ? "client" : "freelancer") as Role,
    text,
  });
  const link = (over: Partial<ProjectDoc>) => ({
    clientId: ids.client,
    clientName: client.name,
    clientEmail: client.email,
    freelancerId: ids.freelancer,
    freelancerName: freelancer.name,
    ...over,
  });
  const deliverables = (list: [string, boolean][]) =>
    list.map(([text, done], i) => ({ id: `demod_${i}_${uid("d").slice(-4)}`, text, done, createdAt: now - 3 * DAY, doneAt: done ? now - DAY : undefined }));

  /* 1. Bakery website: waiting for the client's approval */
  const bakery = analysed("bakery");
  const bakeryTitle = "Sunrise Bakery website";
  const bakeryQs = questionsFrom(bakery, 6, 2 * DAY);
  bakeryQs[0] = { ...bakeryQs[0], status: "resolved", sentAt: now - 2 * DAY, answer: "Launch on 1 March. We open the new shop that week.", answeredAt: now - DAY - 4 * H, resolvedAt: now - DAY };
  bakeryQs[1] = { ...bakeryQs[1], status: "answered", sentAt: now - 2 * DAY, answer: "Rupees. 15,000 for the site itself, hosting is separate.", answeredAt: now - 5 * H };
  bakeryQs[2] = { ...bakeryQs[2], status: "sent", sentAt: now - DAY };
  bakeryQs[3] = { ...bakeryQs[3], status: "sent", sentAt: now - DAY };
  bakeryQs[4] = { ...bakeryQs[4], status: "sent", sentAt: now - DAY };
  const p1 = base(
    link({
      name: bakeryTitle,
      type: "website",
      description: sample("bakery").text,
      request: sample("bakery").text,
      status: "awaiting_client",
      deadline: "2027-03-01",
      budget: "₹15,000",
      review: bakery,
      draft: { title: bakeryTitle, doc: reviewToDoc(bakery, bakeryTitle), updatedAt: now - 3 * H },
      versions: [
        {
          version: 1,
          title: bakeryTitle,
          doc: reviewToDoc(bakery, bakeryTitle),
          points: bakery.points,
          request: bakery.request,
          projectType: bakery.projectType,
          status: "submitted",
          createdAt: now - 6 * H,
          submittedBy: freelancer.name,
        },
      ],
      questions: bakeryQs,
      deliverables: deliverables([
        ["Home page with menu section", true],
        ["Contact form", false],
        ["Photo gallery from client images", false],
        ["Launch on hosting provided by client", false],
      ]),
      comments: [
        { id: uid("c"), authorId: ids.client, authorName: client.name, role: "client", target: "Contact form", text: "Please add a phone number field as well.", version: 1, createdAt: now - 2 * H },
      ],
      activity: [
        act(2 * H, "c", "Commented on “Contact form”"),
        act(5 * H, "c", "Answered a question"),
        act(6 * H, "f", "Sent brief version 1 to the client for review"),
        act(DAY, "f", "Sent 3 questions to the client"),
        act(2 * DAY, "f", "Created the project and analysed the request"),
        act(2 * DAY + H, "c", "Sent the project request"),
      ],
      createdAt: now - 2 * DAY - H,
    })
  );

  /* 2. Ordering app: approved and being built */
  const app = analysed("restaurant");
  const appTitle = "Sunrise ordering app";
  const appQs = questionsFrom(app, 4, 9 * DAY).map((q, i) => ({
    ...q,
    status: "resolved" as const,
    sentAt: now - 8 * DAY,
    answer: ["Android and iOS, both at launch.", "UPI and cash on delivery.", "Before Diwali, with a soft launch a week earlier.", "Yes, we will send the menu and photos."][i] ?? "Confirmed.",
    answeredAt: now - 7 * DAY,
    resolvedAt: now - 6 * DAY,
  }));
  const p2 = base(
    link({
      name: appTitle,
      type: "mobile_app",
      description: sample("restaurant").text,
      request: sample("restaurant").text,
      status: "in_progress",
      deadline: "2027-10-20",
      budget: "₹2,00,000",
      review: app,
      draft: { title: appTitle, doc: reviewToDoc(app, appTitle), updatedAt: now - 6 * DAY },
      versions: [
        {
          version: 1,
          title: appTitle,
          doc: reviewToDoc(app, appTitle),
          points: app.points,
          request: app.request,
          projectType: app.projectType,
          status: "approved",
          createdAt: now - 6 * DAY - 2 * H,
          submittedBy: freelancer.name,
          decidedAt: now - 5 * DAY,
          decidedBy: client.name,
        },
      ],
      approvedVersion: 1,
      quote: {
        ...buildQuote({ points: app.points, projectType: "mobile_app", baseVersion: 1, rate: 1500, deadline: "2027-10-20", now: now - 5 * DAY }),
        status: "accepted",
        sentAt: now - 5 * DAY - 3 * H,
        decidedAt: now - 5 * DAY + H,
        decidedBy: client.name,
        signedName: client.name,
      },
      changeRequests: [demoChange(app, now, client.name)],
      questions: appQs,
      deliverables: deliverables([
        ["Menu browsing screens", true],
        ["Cart and checkout", true],
        ["UPI payment integration", false],
        ["Order status screen", false],
        ["Play Store and App Store submission", false],
      ]),
      activity: [act(DAY, "f", "Completed “Cart and checkout”"), act(5 * DAY, "c", "Approved brief version 1"), act(6 * DAY, "f", "Sent brief version 1 to the client for review"), act(9 * DAY, "c", "Sent the project request")],
      createdAt: now - 9 * DAY,
    })
  );

  /* 3. A fresh request from the client, not yet picked up */
  const p3 = base({
    name: "Website refresh",
    type: "general",
    description: sample("redesign").text,
    request: sample("redesign").text,
    status: "requested",
    clientId: ids.client,
    clientName: client.name,
    clientEmail: client.email,
    createdBy: ids.client,
    activity: [act(3 * H, "c", "Sent the project request")],
    createdAt: now - 3 * H,
  });

  /* 4-6. The freelancer's own drafts, with no client attached yet */
  const solo = (id: string, name: string, ago: number, qCount: number): ProjectDoc => {
    const s = sample(id);
    const review = analysed(id);
    const qs = questionsFrom(review, qCount, ago);
    return base({
      name,
      type: s.type,
      description: s.text,
      request: s.text,
      status: "drafting",
      freelancerId: ids.freelancer,
      freelancerName: freelancer.name,
      review,
      draft: { title: name, doc: reviewToDoc(review, name), updatedAt: now - ago },
      questions: qs,
      activity: [act(ago, "f", "Created the project and analysed the request")],
      createdAt: now - ago,
    });
  };
  const p4 = solo("clinic", "Dental clinic booking site", 4 * DAY, 5);
  const p5 = solo("portfolio", "Wedding photographer portfolio", 3 * DAY, 4);
  const p6 = solo("store", "Handmade candle store", 5 * DAY, 5);

  await store.put("users", client.id, client);
  await store.put("users", freelancer.id, freelancer);
  for (const p of [p1, p2, p3, p4, p5, p6]) await store.put("projects", p.id, p);
}
