/**
 * POST /api/transcribe: turns a voice note into text with Gemini.
 * Signed-in users only, small files only, and nothing is stored.
 */
import { audioMime, transcribeWithGemini } from "@/lib/gemini";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError, json, rateLimit } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let same = false;
    try {
      same = !!host && new URL(origin).host === host;
    } catch {
      same = false;
    }
    if (!same) throw new HttpError(403, "Cross-site requests are not allowed.");
  }
  rateLimit(`transcribe:${user.id}`, 12, 10 * 60_000);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new HttpError(503, "Turning voice notes into text needs the Gemini key, and it is not set on this server. You can dictate with your microphone instead, or paste the text.");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Send the audio file as form data.");
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "Choose an audio file first.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "That audio file is over 4 MB. Voice notes are usually much smaller. Try a shorter clip.");
  const mime = audioMime(file.name, file.type);
  if (!mime) throw new HttpError(415, "That file type is not supported. Use an opus, ogg, mp3, m4a, aac, wav or flac file.");

  try {
    const { text, model } = await transcribeWithGemini(apiKey, new Uint8Array(await file.arrayBuffer()), mime, process.env.GEMINI_MODEL);
    if (!text) throw new HttpError(422, "No speech was found in that file.");
    return json({ text, model });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error("[transcribe]", err);
    throw new HttpError(502, "The audio could not be transcribed. Try an mp3 or wav file, or paste the text instead.");
  }
});
