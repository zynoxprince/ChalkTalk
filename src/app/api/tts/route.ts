import { errorResponse, handle, rateLimit, tooMany } from "@/lib/server/http";
import { pcmToMp3 } from "@/lib/server/mp3";
import { verifyNarration } from "@/lib/server/sign";
import { synthesize } from "@/lib/server/tts";

export const maxDuration = 60;

interface CachedAudio {
  bytes: Uint8Array;
  contentType: string;
  headers: Record<string, string>;
  fallback: boolean;
}

const MAX_CACHE = 96;
const audioCache = new Map<string, CachedAudio>();
const inflight = new Map<string, Promise<CachedAudio>>();

function remember(key: string, entry: CachedAudio) {
  if (entry.fallback) return;
  if (audioCache.has(key)) audioCache.delete(key);
  audioCache.set(key, entry);
  if (audioCache.size > MAX_CACHE) {
    const oldest = audioCache.keys().next().value;
    if (oldest) audioCache.delete(oldest);
  }
}

async function buildAudio(text: string, wantMp3: boolean): Promise<CachedAudio> {
  const speech = await synthesize(text);
  const headers: Record<string, string> = {
    "X-Speech-Model": speech.model,
    "X-Speech-Fallback": speech.fallback ? "1" : "0",
    "X-Speech-Match": speech.match,
    "X-Speech-Attempts": String(speech.attempts),
    // Backup-voice audio is cached briefly, so the narrator takes over again once it recovers.
    "Cache-Control": speech.fallback ? "public, max-age=300, s-maxage=300" : "public, max-age=31536000, s-maxage=31536000, immutable",
  };
  if (wantMp3) {
    const mp3 = await pcmToMp3(speech.pcm, speech.sampleRate).catch((e) => {
      console.warn("[tts] mp3 encoding failed, sending pcm:", e instanceof Error ? e.message : e);
      return null;
    });
    if (mp3) return { bytes: new Uint8Array(mp3), contentType: "audio/mpeg", headers, fallback: speech.fallback };
  }
  return {
    bytes: new Uint8Array(speech.pcm),
    contentType: "application/octet-stream",
    headers: { ...headers, "X-Audio-Format": `pcm16le; rate=${speech.sampleRate}; channels=1` },
    fallback: speech.fallback,
  };
}

/**
 * Voices one signed narration segment. With `f=mp3` (what the app asks for) the
 * audio comes back as a compact MP3, about 8× smaller than raw PCM, so lines
 * download quickly on phones; otherwise as raw 16-bit mono PCM (the sample rate
 * is in X-Audio-Format). Uses in-memory LRU caching and in-flight deduplication
 * so repeated openers, retries, and replays return in 0ms.
 */
export const GET = handle(async (req) => {
  const url = new URL(req.url);
  const text = url.searchParams.get("t") ?? "";
  const sig = url.searchParams.get("s") ?? "";
  const wantMp3 = url.searchParams.get("f") === "mp3";
  if (!text || text.length > 700) return errorResponse("Invalid narration.", 400);
  if (!verifyNarration(text, sig)) return errorResponse("This narration was not signed by this server.", 403);

  const cacheKey = `${sig}:${wantMp3 ? "mp3" : "pcm"}`;
  const hit = audioCache.get(cacheKey);
  if (hit) {
    // Refresh LRU order
    audioCache.delete(cacheKey);
    audioCache.set(cacheKey, hit);
    return new Response(new Uint8Array(hit.bytes), {
      headers: { ...hit.headers, "Content-Type": hit.contentType, "X-Speech-Cache": "HIT" },
    });
  }

  const wait = rateLimit(req, "tts", 900, 60 * 60 * 1000);
  if (wait) return tooMany(wait);

  let task = inflight.get(cacheKey);
  if (!task) {
    task = buildAudio(text, wantMp3)
      .then((entry) => {
        remember(cacheKey, entry);
        return entry;
      })
      .finally(() => {
        inflight.delete(cacheKey);
      });
    inflight.set(cacheKey, task);
  }

  const entry = await task;
  return new Response(new Uint8Array(entry.bytes), {
    headers: { ...entry.headers, "Content-Type": entry.contentType, "X-Speech-Cache": "MISS" },
  });
});
