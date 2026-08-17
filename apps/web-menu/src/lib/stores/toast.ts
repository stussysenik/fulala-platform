/**
 * Toast notification store — minimalist, QQ-style corner popups.
 *
 * One atomic array of toasts. Any mutation, anywhere, can push a toast and it
 * auto-dismisses after a few seconds. No modals, no sound, no takeover — just
 * a quiet "done" that fades before the thumb lifts.
 *
 * Three tones: 'info' (default), 'success' (green), 'error' (red).
 * A tone carries the color, nothing else — the text is the message.
 */
import { writable } from 'svelte/store';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: string;
  message: string;
  tone: ToastTone;
}

export type ToastInput = string | { message: string; tone?: ToastTone; duration?: number };

let counter = 0;

export const toasts = writable<Toast[]>([]);

const DEFAULT_DURATION = 3500; // ms

function makeId(): string {
  counter += 1;
  return `toast-${counter}-${Date.now().toString(36)}`;
}

/**
 * Push a toast. Auto-removes after `duration` ms. Returns the id so callers
 * can dismiss early if they need to.
 */
export function pushToast(input: ToastInput, duration = DEFAULT_DURATION): string {
  const t: Toast =
    typeof input === 'string'
      ? { id: makeId(), message: input, tone: 'info' }
      : { id: makeId(), message: input.message, tone: input.tone ?? 'info' };

  toasts.update((list) => [...list, t]);

  const ttl = typeof input === 'object' ? input.duration ?? duration : duration;
  if (ttl > 0) {
    setTimeout(() => {
      dismissToast(t.id);
    }, ttl);
  }

  return t.id;
}

export function dismissToast(id: string): void {
  toasts.update((list) => list.filter((t) => t.id !== id));
}

/** Convenience: success toast (green) — "saved", "published", "rotated". */
export function toastSuccess(message: string): string {
  return pushToast({ message, tone: 'success' });
}

/** Convenience: error toast (red) — "failed", "couldn't reach server". */
export function toastError(message: string): string {
  return pushToast({ message, tone: 'error' });
}
