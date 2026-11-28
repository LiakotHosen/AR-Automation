import type { VideoLookId, VoiceSettings } from "./voicefx";

export interface ClipCaption {
  t: number;
  text: string;
}

export interface ViralClip {
  start: number;
  end: number;
  title: string;
  score: number;
  reason: string;
  captions: ClipCaption[];
}

export interface ClipFxEntry {
  look: VideoLookId;
  voice: VoiceSettings;
}

export interface ManualRangeDraft {
  id: string;
  startText: string;
  endText: string;
  title: string;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Parses MM:SS, HH:MM:SS, or raw seconds into seconds. Returns null if invalid.
 */
export function parseTimecode(raw: string): number | null {
  const clean = raw.trim();
  if (!clean) return null;
  if (/^\d+(\.\d+)?$/.test(clean)) {
    const val = Number(clean);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  const parts = clean.split(":").map((p) => p.trim());
  if (parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;

  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (secs >= 60) return null;
    return mins * 60 + secs;
  }
  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if (mins >= 60 || secs >= 60) return null;
    return hrs * 3600 + mins * 60 + secs;
  }
  return null;
}

export function buildManualClips(
  ranges: ManualRangeDraft[],
  totalDuration: number
): { clips: ViralClip[]; error?: string } {
  const result: ViralClip[] = [];

  for (let i = 0; i < ranges.length; i++) {
    const item = ranges[i];
    const s = parseTimecode(item.startText);
    const e = parseTimecode(item.endText);
    if (s === null || e === null) {
      return {
        clips: [],
        error: `Range #${i + 1}: Use MM:SS or HH:MM:SS format (e.g. 01:30 and 02:50).`,
      };
    }
    const clampedStart = Math.max(0, totalDuration > 0 ? Math.min(s, totalDuration - 1) : s);
    const clampedEnd = totalDuration > 0 ? Math.min(e, totalDuration) : e;
    if (clampedEnd <= clampedStart + 0.5) {
      return {
        clips: [],
        error: `Range #${i + 1}: End time must be greater than Start time.`,
      };
    }

    result.push({
      start: Math.round(clampedStart * 10) / 10,
      end: Math.round(clampedEnd * 10) / 10,
      title:
        item.title.trim() ||
        `Manual Clip (${formatDuration(clampedStart)} – ${formatDuration(clampedEnd)})`,
      score: 100,
      reason: "Custom manual trim range — ready for captions, effects, and VoiceFX export.",
      captions: [],
    });
  }

  return { clips: result };
}

export function isYoutubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)\//i.test(url);
}

export function extractYoutubeId(url: string): string | null {
  const match = url.match(
    /(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/
  );
  return match ? match[1] : null;
}

export function normalizeYoutubeUrl(url: string): string {
  const id = extractYoutubeId(url);
  return id ? `https://www.youtube.com/watch?v=${id}` : url;
}

/**
 * Generates evenly spaced non-overlapping segments when AI clips need padding or fallback.
 */
export function buildEvenSegments(
  duration: number,
  targetLength: number,
  count: number
): ViralClip[] {
  if (!Number.isFinite(duration) || duration < 3) return [];
  const segLen = Math.min(targetLength || 60, duration);
  const total = Math.min(count, Math.max(1, Math.floor(duration / segLen)));
  return Array.from({ length: total }, (_, idx) => ({
    start: Math.round(idx * segLen),
    end: Math.round(Math.min(duration, (idx + 1) * segLen)),
    title: `Highlight Segment ${idx + 1}`,
    score: 0,
    reason: "Auto-segmented window — preview and customize effects before exporting.",
    captions: [],
  }));
}

/**
 * Normalizes AI clip timestamps so they fit target duration without overlapping.
 */
export function normalizeClipWindows(
  clips: ViralClip[],
  targetLength: number,
  totalDuration: number
): ViralClip[] {
  const sorted = [...clips].sort((a, b) => (b.score || 0) - (a.score || 0));
  const accepted: ViralClip[] = [];

  for (const clip of sorted) {
    const rawSpan = Math.max(15, (clip.end || 0) - (clip.start || 0));
    const desiredLen = targetLength || Math.min(120, rawSpan);
    let start = Math.max(0, clip.start || 0);
    let end = start + desiredLen;

    if (totalDuration > 0 && end > totalDuration) {
      end = totalDuration;
      start = Math.max(0, end - desiredLen);
    }

    const minRequired = Math.min(desiredLen, totalDuration > 0 ? totalDuration : desiredLen) - 0.5;
    if (end - start < minRequired) continue;

    const overlaps = accepted.some((item) => start < item.end && end > item.start);
    if (!overlaps) {
      accepted.push({
        ...clip,
        start: Math.round(start * 10) / 10,
        end: Math.round(end * 10) / 10,
        captions: (clip.captions || []).filter((c) => c.t >= start && c.t <= end),
      });
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

/**
 * Merges primary AI clips with fallback non-overlapping segments up to requested count.
 */
export function mergeClipLists(
  primary: ViralClip[],
  fallback: ViralClip[],
  count: number
): ViralClip[] {
  const merged = primary.slice(0, count);
  for (const candidate of fallback) {
    if (merged.length >= count) break;
    const overlaps = merged.some(
      (item) => candidate.start < item.end && candidate.end > item.start
    );
    if (!overlaps) merged.push(candidate);
  }
  return merged.sort((a, b) => a.start - b.start);
}

/**
 * Returns the uppercase Hormozi-style caption chunk active at the given playback time.
 */
export function getActiveCaptionText(clip: ViralClip, currentTime: number): string {
  let line = "";
  for (const cap of clip.captions || []) {
    if (cap.t <= currentTime && currentTime - cap.t < 4) {
      line = cap.text;
    }
  }

  if (!line && clip.title) {
    const words = clip.title.split(/\s+/).filter(Boolean);
    const chunks = Math.ceil(words.length / 4) || 1;
    const idx = Math.min(
      chunks - 1,
      Math.max(0, Math.floor((currentTime - clip.start) / 2) % chunks)
    );
    line = words.slice(idx * 4, idx * 4 + 4).join(" ");
  }

  return line.toUpperCase();
}
