/**
 * Chat and email imports.
 * Turns an exported WhatsApp chat, an email thread or a call transcript into
 * the plain text of what the client wrote, so it can go through the normal
 * analysis. Nothing is invented: the output is the client's own messages with
 * the noise (timestamps, media placeholders, quoted replies, signatures) removed.
 */

export type ChatFormat = "whatsapp" | "email" | "transcript" | "plain";

export interface ChatMessage {
  sender: string;
  text: string;
  at?: string;
}

export interface Participant {
  name: string;
  count: number;
}

export interface ParsedChat {
  format: ChatFormat;
  messages: ChatMessage[];
  participants: Participant[];
  skipped: { media: number; voiceNotes: number; system: number; quoted: number };
}

const INVISIBLE = /[‎‏‪-‮⁦-⁩﻿]/g;
const clean = (s: string) => s.replace(INVISIBLE, "").replace(/[  ]/g, " ").replace(/\r\n?/g, "\n");

// ---------- WhatsApp ----------
const WA_ANDROID = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?)\s+[-–—]\s+(.*)$/;
const WA_IOS = /^\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?)\]\s+(.*)$/;

const MEDIA = /^(?:<media omitted>|(?:image|video|audio|sticker|gif|document|contact card|voice message|video note) omitted|<attached: [^>]+>|[\w-]+\.(?:jpe?g|png|webp|gif|mp4|mov|pdf|docx?|xlsx?|pptx?|vcf)\s*\(file attached\))$/i;
const VOICE = /^(?:audio omitted|voice message omitted|<attached: [^>]*\.(?:opus|ogg|m4a|mp3|aac|wav)>|[\w-]*(?:PTT|AUD)[\w-]*\.(?:opus|ogg|m4a|mp3|aac|wav)\s*\(file attached\)|[\w-]+\.(?:opus|ogg|m4a|mp3|aac|wav)\s*\(file attached\))$/i;
const DELETED = /^(?:this message was deleted|you deleted this message|null|\.\.\.)$/i;

function splitSender(rest: string): { sender: string; text: string } | null {
  const i = rest.indexOf(": ");
  if (i < 1 || i > 40) return null;
  return { sender: rest.slice(0, i).trim(), text: rest.slice(i + 2) };
}

function parseWhatsApp(raw: string): ParsedChat | null {
  const lines = clean(raw).split("\n");
  const messages: ChatMessage[] = [];
  const skipped = { media: 0, voiceNotes: 0, system: 0, quoted: 0 };
  let hits = 0;
  let current: ChatMessage | null = null;
  for (const line of lines) {
    const m = WA_ANDROID.exec(line) ?? WA_IOS.exec(line);
    if (m) {
      hits++;
      const parts = splitSender(m[3]);
      if (!parts) {
        skipped.system++;
        current = null;
        continue;
      }
      current = { sender: parts.sender, text: parts.text, at: `${m[1]} ${m[2]}` };
      messages.push(current);
    } else if (current) {
      current.text += `\n${line}`;
    }
  }
  if (hits < 2) return null;

  const kept: ChatMessage[] = [];
  for (const msg of messages) {
    const t = msg.text.trim();
    if (VOICE.test(t)) skipped.voiceNotes++, skipped.media++;
    else if (MEDIA.test(t)) skipped.media++;
    else if (DELETED.test(t)) skipped.system++;
    else if (t) kept.push({ ...msg, text: t });
  }
  return { format: "whatsapp", messages: kept, participants: tally(kept), skipped };
}

// ---------- Email ----------
const HEADER = /^(from|to|cc|bcc|subject|date|sent|reply-to):/i;
const SIGN_OFF = /^(?:regards|kind regards|warm regards|best regards|best|thanks|thank you|thanks and regards|cheers|sincerely|many thanks|with thanks)[,!.]?\s*$/i;

function senderOf(from: string): string {
  const named = /^\s*"?([^"<]+?)"?\s*<[^>]+>/.exec(from);
  if (named) return named[1].trim();
  return from.replace(/<[^>]*>/g, "").trim() || "Sender";
}

function stripEmailBody(body: string, skipped: ParsedChat["skipped"]): string {
  const kept: string[] = [];
  for (const line of body.split("\n")) {
    if (/^\s*>/.test(line)) {
      skipped.quoted++;
      continue;
    }
    if (/^(?:on .{5,120}wrote:|-{2,}\s*original message\s*-{2,}|-{2,}\s*forwarded message\s*-{2,}|_{5,})\s*$/i.test(line.trim()) || /^on .{5,120}$/i.test(line.trim()) && /wrote:\s*$/i.test(line)) break;
    if (/^(?:from|sent|to|subject):\s/i.test(line) && kept.length > 0 && /^\s*$/.test(kept[kept.length - 1])) break;
    if (/^--\s*$/.test(line)) break;
    if (/^sent from my (?:iphone|ipad|android|mobile|phone|samsung)/i.test(line.trim()) || /^get outlook for/i.test(line.trim())) break;
    kept.push(line);
  }
  // Drop a trailing sign-off ("Thanks, Priya") but keep the content above it.
  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();
  const idx = kept.findIndex((l) => SIGN_OFF.test(l.trim()));
  if (idx > 0 && kept.length - idx <= 4) kept.length = idx;
  return kept.join("\n").trim();
}

function parseEmail(raw: string): ParsedChat | null {
  const text = clean(raw);
  const lines = text.split("\n");
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) if (/^from:\s*\S/i.test(lines[i])) starts.push(i);
  const headerCount = lines.filter((l) => HEADER.test(l)).length;
  if (!starts.length || headerCount < 2) return null;

  const skipped = { media: 0, voiceNotes: 0, system: 0, quoted: 0 };
  const messages: ChatMessage[] = [];
  starts.forEach((start, n) => {
    const end = starts[n + 1] ?? lines.length;
    const block = lines.slice(start, end);
    let from = "";
    let at: string | undefined;
    let bodyStart = 0;
    for (let i = 0; i < block.length; i++) {
      const h = /^(from|date|sent):\s*(.*)$/i.exec(block[i]);
      if (h) {
        if (/^from$/i.test(h[1])) from = senderOf(h[2]);
        else at = h[2].trim();
      }
      if (!block[i].trim() && i > 0) {
        bodyStart = i + 1;
        break;
      }
      if (!HEADER.test(block[i]) && i > 0 && !/^\s/.test(block[i])) {
        bodyStart = i;
        break;
      }
    }
    const body = stripEmailBody(block.slice(bodyStart).join("\n"), skipped);
    if (body) messages.push({ sender: from || "Sender", text: body, at });
  });
  if (!messages.length) return null;
  return { format: "email", messages, participants: tally(messages), skipped };
}

// ---------- Call or meeting transcript ("Name: text", optionally with a time) ----------
const SPEAKER = /^(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s+)?([A-Za-z][\w .'-]{0,30}):\s+(\S.*)$/;

function parseTranscript(raw: string): ParsedChat | null {
  const lines = clean(raw).split("\n").filter((l) => l.trim());
  if (lines.length < 3) return null;
  const hits = lines.filter((l) => SPEAKER.test(l)).length;
  if (hits / lines.length < 0.6) return null;
  const messages: ChatMessage[] = [];
  for (const line of lines) {
    const m = SPEAKER.exec(line);
    if (m) messages.push({ sender: m[1].trim(), text: m[2].trim() });
    else if (messages.length) messages[messages.length - 1].text += `\n${line.trim()}`;
  }
  return { format: "transcript", messages, participants: tally(messages), skipped: { media: 0, voiceNotes: 0, system: 0, quoted: 0 } };
}

function tally(messages: ChatMessage[]): Participant[] {
  const map = new Map<string, number>();
  for (const m of messages) map.set(m.sender, (map.get(m.sender) ?? 0) + 1);
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/** Works out what kind of text this is and splits it into messages. Never throws. */
export function parseChat(raw: string): ParsedChat {
  const text = (raw ?? "").slice(0, 400_000);
  const parsed = parseWhatsApp(text) ?? parseEmail(text) ?? parseTranscript(text);
  if (parsed && parsed.messages.length) return parsed;
  const t = clean(text).trim();
  return {
    format: "plain",
    messages: t ? [{ sender: "Pasted text", text: t }] : [],
    participants: t ? [{ name: "Pasted text", count: 1 }] : [],
    skipped: { media: 0, voiceNotes: 0, system: 0, quoted: 0 },
  };
}

/** Picks the participants who are probably the client: everyone except the person using the app. */
export function guessClients(chat: ParsedChat, myName?: string): string[] {
  if (chat.format === "plain" || chat.participants.length <= 1) return chat.participants.map((p) => p.name);
  const tokens = (myName ?? "").toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
  const mine = chat.participants.filter((p) => tokens.some((t) => p.name.toLowerCase().includes(t)));
  if (!mine.length) return [];
  return chat.participants.filter((p) => !mine.includes(p)).map((p) => p.name);
}

const NOISE = /^(?:ok+a?y?|k+|hm+|hmm+|thanks?|thank you|thx|ty|yes|no|yep|nope|haan|han|ha|ji|theek hai|thik hai|acha|accha|achha|okk+|done|sure|👍|🙏|👌|🙂|😊)[\s.!]*$/i;

export interface ImportedText {
  text: string;
  used: number;
  leftOut: number;
  truncated: boolean;
}

/** The client's messages as one block of text, ready for the normal analysis. */
export function buildRequestText(chat: ParsedChat, clients: string[], maxChars = 6000): ImportedText {
  const want = new Set(clients);
  const parts: string[] = [];
  let leftOut = 0;
  let last = "";
  for (const m of chat.messages) {
    if (!want.has(m.sender)) continue;
    const t = m.text.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
    if (!t || NOISE.test(t) || t === last) {
      leftOut++;
      continue;
    }
    last = t;
    parts.push(t);
  }
  let text = "";
  let used = 0;
  let truncated = false;
  for (const p of parts) {
    const next = text ? `${text}\n${p}` : p;
    if (next.length > maxChars) {
      truncated = true;
      break;
    }
    text = next;
    used++;
  }
  return { text, used, leftOut, truncated };
}
