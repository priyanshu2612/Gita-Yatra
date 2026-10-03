import { useEffect, useMemo, useRef, useState } from 'react';

export type PlaybackStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | 'error' | 'offline';

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  position: number;
  duration: number;
  rate: number;
  muted: boolean;
  error?: string;
}

/** What to play. Local dummy narration, a CDN URL or a downloaded file all share one interface. */
export type PlaybackSource =
  | { kind: 'narration'; durationSeconds: number }
  | { kind: 'remote'; uri: string }
  | { kind: 'local'; uri: string };

export interface PlaybackAdapter {
  load(source: PlaybackSource, startAt?: number): void;
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  setRate(rate: number): void;
  setMuted(muted: boolean): void;
  /** Connectivity hint from the app. Remote sources pause and report `offline`. */
  setNetworkAvailable(available: boolean): void;
  /** Development hook for exercising failure states. */
  simulate(kind: 'error' | 'recover'): void;
  getSnapshot(): PlaybackSnapshot;
  subscribe(listener: (s: PlaybackSnapshot) => void): () => void;
  destroy(): void;
}

/**
 * Placeholder "Preview narration" engine: a clock that advances while playing so captions,
 * transcript sync, pause/resume, completion and failure states can be exercised without media.
 * A real adapter (e.g. wrapping expo-video) implements the same interface and is dropped in
 * through `createAdapter` below; nothing in the UI depends on this class.
 */
export class NarrationAdapter implements PlaybackAdapter {
  private snap: PlaybackSnapshot = { status: 'idle', position: 0, duration: 0, rate: 1, muted: false };
  private listeners = new Set<(s: PlaybackSnapshot) => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private loadTimer: ReturnType<typeof setTimeout> | null = null;
  private source: PlaybackSource | null = null;
  private networkUp = true;

  private emit(patch: Partial<PlaybackSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l(this.snap));
  }

  private stopClock() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private startClock() {
    this.stopClock();
    this.timer = setInterval(() => {
      const next = this.snap.position + 0.25 * this.snap.rate;
      if (next >= this.snap.duration) {
        this.stopClock();
        this.emit({ position: this.snap.duration, status: 'ended' });
      } else {
        this.emit({ position: next });
      }
    }, 250);
  }

  load(source: PlaybackSource, startAt = 0) {
    this.source = source;
    this.stopClock();
    if (this.loadTimer) clearTimeout(this.loadTimer);
    const duration = source.kind === 'narration' ? source.durationSeconds : 0;
    this.emit({ status: 'loading', position: 0, duration, error: undefined });
    // Brief load delay so the loading state (poster + spinner + cancel) is real and testable.
    this.loadTimer = setTimeout(() => {
      if (source.kind !== 'narration' && !this.networkUp) {
        this.emit({ status: 'offline' });
        return;
      }
      this.emit({ status: 'ready', position: Math.min(startAt, Math.max(0, duration - 1)) });
    }, 500);
  }

  play() {
    const { status } = this.snap;
    if (status === 'loading' || status === 'error' || status === 'offline' || status === 'idle') return;
    if (status === 'ended') this.emit({ position: 0 });
    this.emit({ status: 'playing' });
    this.startClock();
  }

  pause() {
    if (this.snap.status !== 'playing') return;
    this.stopClock();
    this.emit({ status: 'paused' });
  }

  seek(seconds: number) {
    const position = Math.max(0, Math.min(this.snap.duration, seconds));
    const wasEnded = this.snap.status === 'ended';
    this.emit({ position, status: wasEnded && position < this.snap.duration ? 'paused' : this.snap.status });
  }

  setRate(rate: number) {
    this.emit({ rate });
  }

  setMuted(muted: boolean) {
    this.emit({ muted });
  }

  setNetworkAvailable(available: boolean) {
    this.networkUp = available;
    if (this.source?.kind === 'narration') return; // bundled narration never needs the network
    if (!available && (this.snap.status === 'playing' || this.snap.status === 'loading')) {
      this.stopClock();
      this.emit({ status: 'offline' }); // position is preserved
    } else if (available && this.snap.status === 'offline') {
      this.emit({ status: 'paused' });
    }
  }

  simulate(kind: 'error' | 'recover') {
    if (kind === 'error') {
      this.stopClock();
      this.emit({ status: 'error', error: 'Playback failed (simulated)' });
    } else {
      this.emit({ status: 'paused', error: undefined });
    }
  }

  getSnapshot() {
    return this.snap;
  }

  subscribe(listener: (s: PlaybackSnapshot) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy() {
    this.stopClock();
    if (this.loadTimer) clearTimeout(this.loadTimer);
    this.listeners.clear();
  }
}

export const createAdapter = (): PlaybackAdapter => new NarrationAdapter();

export function usePlayback(source: PlaybackSource, startAt: number) {
  const adapter = useMemo(createAdapter, []);
  const [snap, setSnap] = useState<PlaybackSnapshot>(adapter.getSnapshot());
  const started = useRef(false);
  const key = source.kind === 'narration' ? `n:${source.durationSeconds}` : source.uri;

  useEffect(() => {
    const unsub = adapter.subscribe(setSnap);
    return () => {
      unsub();
    };
  }, [adapter]);

  useEffect(() => {
    started.current = true;
    adapter.load(source, startAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, key]);

  useEffect(() => () => adapter.destroy(), [adapter]);

  return { adapter, snap };
}
