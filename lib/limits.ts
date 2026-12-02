export const FREE_MAX_BYTES = 250 * 1024 * 1024;
export const FREE_MAX_SECONDS = 300;
export const FREE_LIMIT_MESSAGE = "Keep clips under 5 minutes and 250 MB so the browser can finish the Reel.";

const ACCEPTED_EXTENSIONS = [".mp4", ".mov"];
const ACCEPTED_TYPES = new Set(["video/mp4", "video/quicktime"]);

export function isAcceptedVideo(file: File): boolean {
  const name = file.name.toLowerCase();
  if (ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))) return true;
  return ACCEPTED_TYPES.has(file.type);
}

export function exceedsFreeLimits(file: File, durationSeconds: number): boolean {
  return file.size > FREE_MAX_BYTES || durationSeconds > FREE_MAX_SECONDS;
}

/**
 * Rough on-device transcription estimate (ESTIMATE — varies by device/WebGPU).
 * Shown before captioning so users don't close the tab on big files.
 */
export function estimateTranscribeSeconds(durationSeconds: number, fileBytes: number): number {
  const sizeFactor = fileBytes > 150 * 1024 * 1024 ? 1.35 : 1;
  return Math.max(12, Math.round(durationSeconds * 0.55 * sizeFactor + 8));
}

export function formatEstimate(seconds: number): string {
  if (seconds < 90) return `~${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `~${m}m ${pad(s)}s`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}
