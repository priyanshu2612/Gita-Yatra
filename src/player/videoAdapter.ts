import type { VideoPlayer } from 'expo-video';
import { useEffect, useMemo, useState } from 'react';
import { useVideoPlayer } from 'expo-video';
import type { PlaybackAdapter, PlaybackSnapshot, PlaybackSource } from './adapter';

/** The clip that stands in for every shlok video until per-lesson footage exists. */
export const SHLOKA_VIDEO = require('../../assets/videos/shloka.mp4') as number;

/**
 * PlaybackAdapter over an expo-video player. The clip is the source of truth for time, so the
 * scrubber shows real seconds. `normalizedSnapshot` rescales position/duration to a lesson's nominal
 * length, which keeps saved progress and the "watched enough" rule meaningful for any clip length.
 */
export class ExpoVideoAdapter implements PlaybackAdapter {
  private snap: PlaybackSnapshot = { status: 'loading', position: 0, duration: 0, rate: 1, muted: false };
  private listeners = new Set<(s: PlaybackSnapshot) => void>();
  private pendingStartFraction = 0;
  private subs: { remove: () => void }[] = [];
  private poll: ReturnType<typeof setInterval> | null = null;

  constructor(private player: VideoPlayer) {}

  /** Attach to the player. Safe to call again after `stop` (React dev re-mounts effects). */
  start() {
    if (this.poll) return;
    const player = this.player;
    player.timeUpdateEventInterval = 0.25;
    this.subs.push(
      player.addListener('statusChange', ({ status }) => {
        if (status === 'readyToPlay') {
          const duration = player.duration || 0;
          if (this.pendingStartFraction > 0 && duration > 0) {
            player.currentTime = Math.min(duration - 0.1, this.pendingStartFraction * duration);
            this.pendingStartFraction = 0;
          }
          this.emit({ duration, position: player.currentTime, status: this.snap.status === 'loading' ? 'ready' : this.snap.status });
        } else if (status === 'error') {
          this.emit({ status: 'error', error: 'Playback failed' });
        } else if (status === 'loading' && this.snap.status !== 'playing') {
          this.emit({ status: 'loading' });
        }
      }),
      player.addListener('playingChange', ({ isPlaying }) => {
        if (isPlaying) this.emit({ status: 'playing', duration: player.duration || this.snap.duration });
        else if (this.snap.status === 'playing') this.emit({ status: 'paused' });
      }),
      player.addListener('timeUpdate', ({ currentTime }) => this.emit({ position: currentTime, duration: player.duration || this.snap.duration })),
      player.addListener('playToEnd', () => this.emit({ status: 'ended', position: player.duration || this.snap.position })),
    );
    // Events can fire before we attach (or differ by platform), so also read the player's state on a short interval.
    this.poll = setInterval(() => this.sync(), 200);
    this.sync();
  }

  private sync() {
    const p = this.player;
    const duration = p.duration || 0;
    const position = p.currentTime || 0;
    if (p.status === 'error') {
      if (this.snap.status !== 'error') this.emit({ status: 'error', error: 'Playback failed' });
      return;
    }
    let status = this.snap.status;
    if (status === 'loading' && (p.status === 'readyToPlay' || duration > 0)) {
      if (this.pendingStartFraction > 0 && duration > 0) {
        p.currentTime = Math.min(duration - 0.1, this.pendingStartFraction * duration);
        this.pendingStartFraction = 0;
      }
      status = 'ready';
    }
    if (status !== 'loading' && status !== 'error') {
      if (p.playing) status = 'playing';
      else if (status === 'playing') status = duration > 0 && position >= duration - 0.1 ? 'ended' : 'paused';
    }
    const moved = Math.abs(position - this.snap.position) >= 0.05 || duration !== this.snap.duration;
    if (status !== this.snap.status || moved) this.emit({ status, position, duration });
  }

  private emit(patch: Partial<PlaybackSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l(this.snap));
  }

  load(source: PlaybackSource, startAt = 0) {
    const nominal = source.kind === 'narration' ? source.durationSeconds : 0;
    const fraction = nominal > 0 ? Math.max(0, Math.min(0.98, startAt / nominal)) : 0;
    const duration = this.player.duration || 0;
    if (fraction > 0 && duration > 0) this.player.currentTime = fraction * duration;
    else this.pendingStartFraction = fraction;
  }

  play() {
    if (this.snap.status === 'loading' || this.snap.status === 'error') return;
    if (this.snap.status === 'ended') this.player.currentTime = 0;
    this.player.play();
  }
  pause() {
    this.player.pause();
  }
  seek(seconds: number) {
    const duration = this.player.duration || this.snap.duration;
    const position = Math.max(0, Math.min(duration, seconds));
    this.player.currentTime = position;
    this.emit({ position, status: this.snap.status === 'ended' && position < duration ? 'paused' : this.snap.status });
  }
  setRate(rate: number) {
    this.player.playbackRate = rate;
    this.emit({ rate });
  }
  setMuted(muted: boolean) {
    this.player.muted = muted;
    this.emit({ muted });
  }
  setNetworkAvailable(_available: boolean) {
    /* bundled clip: never needs the network */
  }
  simulate(kind: 'error' | 'recover') {
    if (kind === 'error') this.emit({ status: 'error', error: 'Playback failed (simulated)' });
    else this.emit({ status: 'paused', error: undefined });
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
  stop() {
    if (this.poll) clearInterval(this.poll);
    this.poll = null;
    this.subs.forEach((s) => s.remove());
    this.subs = [];
  }
  destroy() {
    this.stop();
    this.listeners.clear();
  }
}

/** Player + adapter + live snapshot for a bundled clip. */
export function useVideoPlayback(video: number, source: PlaybackSource, startAt: number) {
  const player = useVideoPlayer(video, (p) => {
    p.loop = false;
  });
  const adapter = useMemo(() => new ExpoVideoAdapter(player), [player]);
  const [snap, setSnap] = useState<PlaybackSnapshot>(adapter.getSnapshot());
  useEffect(() => {
    const unsub = adapter.subscribe(setSnap);
    adapter.start();
    adapter.load(source, startAt);
    return () => {
      unsub();
      adapter.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter]);
  return { player, adapter, snap };
}

/** Rescale a real-clip snapshot to a nominal duration so progress logic stays length-independent. */
export function normalizedSnapshot(s: PlaybackSnapshot, nominal: number): PlaybackSnapshot {
  if (!s.duration || !nominal) return { ...s, duration: nominal };
  return { ...s, position: (s.position / s.duration) * nominal, duration: nominal };
}
