"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, FileUp, Loader2, Mic, MessageSquareText, Square, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildRequestText, guessClients, parseChat, type ChatFormat } from "@/lib/core/chatimport";

const LIMIT = 6000;
const FORMAT_LABEL: Record<ChatFormat, string> = {
  whatsapp: "WhatsApp chat",
  email: "Email",
  transcript: "Call or meeting transcript",
  plain: "Single message",
};

interface SpeechResult { isFinal: boolean; 0: { transcript: string } }
interface SpeechEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser's address bar and try again.",
  "service-not-allowed": "The microphone is blocked. Allow it in your browser's address bar and try again.",
  "no-speech": "No speech was heard. Try again a little closer to the microphone.",
  "audio-capture": "No microphone was found on this device.",
  network: "Dictation needs an internet connection. Check it and try again.",
};

interface Props {
  /** Receives the text to add to the request. */
  onUse: (text: string) => void;
  /** The signed-in user's name, used to guess which chat participant is the client. */
  myName?: string;
  /** Start collapsed and keep the panel small. */
  compact?: boolean;
}

export function ImportPanel({ onUse, myName, compact }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "voice">("chat");

  return (
    <div className="rounded-xl border border-line bg-[#fffaf0]">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold">
        <MessageSquareText size={16} /> Import a chat, email or voice note
        <span className="ml-1 hidden text-xs font-normal text-muted sm:inline">WhatsApp export, email thread, call transcript, voice note</span>
        <ChevronDown size={16} className={`ml-auto transition ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <div className="border-t border-line px-3.5 pb-4 pt-3">
              <div role="tablist" aria-label="Import type" className="mb-3 inline-flex rounded-full border border-line bg-white p-1 text-sm">
                {([["chat", "Chat or email", MessageSquareText], ["voice", "Voice note", Mic]] as const).map(([id, label, Icon]) => (
                  <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${tab === id ? "bg-[var(--color-accent)] text-[#1c1b19]" : "text-muted hover:text-fg"}`}>
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
              {tab === "chat" ? <ChatImport onUse={onUse} myName={myName} compact={compact} /> : <VoiceImport onUse={onUse} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Chat and email ---------- */

function ChatImport({ onUse, myName }: Props) {
  const [raw, setRaw] = useState("");
  const [clients, setClients] = useState<string[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const chat = useMemo(() => parseChat(raw), [raw]);
  const text = useMemo(() => buildRequestText(chat, clients, LIMIT), [chat, clients]);

  // Choose the likely client again whenever new text is pasted.
  useEffect(() => { setClients(guessClients(chat, myName)); }, [chat, myName]);

  const upload = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setFileError("That file is over 2 MB. Export a shorter chat or paste the part you need.");
    if (!/\.(txt|eml|text|md)$/i.test(file.name) && !file.type.startsWith("text/")) return setFileError("Use the .txt file that WhatsApp exports, or a saved .eml email.");
    setRaw(await file.text());
  };

  const toggle = (name: string) => setClients((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));
  const hasText = raw.trim().length > 0;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">In WhatsApp, open the chat, choose Export chat, and attach the .txt file here (or paste its text). For email, paste the thread. Only the client&apos;s own words are used, and timestamps, quoted replies and signatures are dropped.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn-ghost cursor-pointer !py-1.5 text-xs">
          <FileUp size={14} /> Upload a .txt file
          <input type="file" accept=".txt,.eml,text/plain" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {hasText && <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setRaw("")}>Clear</button>}
      </div>
      {fileError && <p role="alert" className="text-sm text-[#9c2f28]">{fileError}</p>}
      <label htmlFor="import-raw" className="sr-only">Chat or email text</label>
      <textarea id="import-raw" className="field h-32 resize-y font-mono text-xs" value={raw} onChange={(e) => setRaw(e.target.value.slice(0, 400_000))} placeholder={"12/12/2026, 10:46 - Riya: Hi, mujhe ek website chahiye\n12/12/2026, 10:47 - You: Sure, what pages?"} />

      {hasText && (
        <div className="rounded-xl border border-line bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-fg/8 px-2 py-0.5 font-semibold">{FORMAT_LABEL[chat.format]}</span>
            <span className="text-muted">{chat.messages.length} message{chat.messages.length === 1 ? "" : "s"}</span>
            {chat.skipped.media > 0 && <span className="text-muted">· {chat.skipped.media} photo/file{chat.skipped.media === 1 ? "" : "s"} skipped</span>}
            {chat.skipped.voiceNotes > 0 && <span className="rounded-full bg-[#f5c518]/40 px-2 py-0.5 font-semibold text-[#6b5200]">{chat.skipped.voiceNotes} voice note{chat.skipped.voiceNotes === 1 ? "" : "s"} not included. Add them with the Voice note tab.</span>}
          </div>
          {chat.format !== "plain" && chat.participants.length > 0 && (
            <fieldset className="mt-3">
              <legend className="text-xs font-semibold">Whose messages are the client&apos;s?</legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {chat.participants.map((p) => (
                  <label key={p.name} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-sm ${clients.includes(p.name) ? "border-[#1c1b19] bg-[var(--color-accent)]/60" : "border-line bg-white"}`}>
                    <input type="checkbox" className="accent-[#1c1b19]" checked={clients.includes(p.name)} onChange={() => toggle(p.name)} />
                    {p.name} <span className="text-xs text-muted">{p.count}</span>
                  </label>
                ))}
              </div>
              {clients.length === 0 && <p className="mt-1.5 text-xs text-muted">Pick the client so your own replies are left out.</p>}
            </fieldset>
          )}
          <p className="mt-3 text-xs font-semibold">What will be used</p>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-[#f7f2e8] p-3 text-[13px] leading-relaxed">{text.text || "Nothing yet. Pick whose messages to use."}</pre>
          {text.truncated && <p className="mt-1 text-xs text-[#9c2f28]">The chat is longer than the {LIMIT.toLocaleString()} character limit, so only the first messages are used.</p>}
          <button type="button" className="btn-primary mt-3 !py-1.5 text-sm" disabled={!text.text} onClick={() => { onUse(text.text); setRaw(""); }}>Use these messages</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Voice ---------- */

function VoiceImport({ onUse }: { onUse: (text: string) => void }) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const [supported, setSupported] = useState(true);
  useEffect(() => { setSupported(!!recognitionCtor()); return () => rec.current?.abort(); }, []);

  const start = () => {
    setError(null);
    const Ctor = recognitionCtor();
    if (!Ctor) return setError("This browser cannot dictate. Use Chrome or Edge, or upload a recording instead.");
    const r = new Ctor();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = "";
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else partial += res[0].transcript;
      }
      if (finalText) setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${finalText.trim()}`.slice(0, LIMIT));
      setInterim(partial);
    };
    r.onerror = (e) => { setError(MIC_ERRORS[e.error] ?? "Dictation stopped unexpectedly. Please try again."); setListening(false); };
    r.onend = () => { setListening(false); setInterim(""); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setError("Dictation could not start. Please try again."); }
  };
  const stop = () => { rec.current?.stop(); setListening(false); };

  const transcribe = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return setError("That audio file is over 4 MB. Voice notes are usually much smaller. Try a shorter clip.");
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (res.status === 401) throw new Error("Sign in to turn voice notes into text.");
      if (!res.ok || !data.text) throw new Error(data.error ?? "The audio could not be transcribed. Please try again.");
      setText((t) => `${t}${t ? "\n" : ""}${data.text}`.slice(0, LIMIT));
    } catch (e) {
      setError((e as Error).message || "The audio could not be transcribed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Speak, or upload a voice note (opus, ogg, mp3, m4a, wav). Hindi, English and Hinglish are written the way you would type them in a chat. Check the text before you use it, because speech recognition can mishear names and numbers.</p>
      <div className="flex flex-wrap items-center gap-2">
        {listening ? (
          <button type="button" className="btn-primary !py-1.5 text-sm" onClick={stop}><Square size={14} /> Stop</button>
        ) : (
          <button type="button" className="btn-primary !py-1.5 text-sm" onClick={start} disabled={busy}><Mic size={14} /> Dictate with microphone</button>
        )}
        <label className={`btn-ghost cursor-pointer !py-1.5 text-sm ${busy || listening ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {busy ? "Transcribing…" : "Upload a voice note"}
          <input type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac,.flac" className="sr-only" onChange={(e) => { void transcribe(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {listening && <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9c2f28]"><span className="h-2 w-2 animate-pulse rounded-full bg-miss" /> Listening</span>}
      </div>
      {!supported && <p className="text-xs text-muted">This browser cannot dictate, but uploading a recording still works.</p>}
      {error && <p role="alert" className="text-sm text-[#9c2f28]">{error}</p>}
      <label htmlFor="voice-text" className="sr-only">Transcript</label>
      <textarea id="voice-text" className="field h-28 resize-y text-[15px]" value={text + (interim ? `${text ? " " : ""}${interim}` : "")} readOnly={listening} onChange={(e) => setText(e.target.value.slice(0, LIMIT))} placeholder="What you say or upload appears here, and you can edit it." />
      <button type="button" className="btn-primary !py-1.5 text-sm" disabled={!text.trim() || listening} onClick={() => { onUse(text.trim()); setText(""); }}>Use this text</button>
    </div>
  );
}
