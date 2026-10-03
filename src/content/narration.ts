import type { Caption, NarrationBeats, Shlok } from './types';

/**
 * Builds timed captions from narration beats. The shlok is shown as its own cue between
 * "context" and "explain". Cue length is proportional to text length so sync looks natural
 * for placeholder narration. Real captions will come from approved subtitle files.
 */
export function buildCaptions(beats: NarrationBeats, shlok: Shlok | undefined, totalSeconds: number): Caption[] {
  const parts: { text: string; kind: Caption['kind'] }[] = [
    { text: beats.coldOpen, kind: 'beat' },
    { text: beats.context, kind: 'beat' },
  ];
  if (shlok) parts.push({ text: shlok.transliteration.replace('\n', ' / '), kind: 'shlok' });
  parts.push({ text: beats.explain, kind: 'beat' }, { text: beats.apply, kind: 'beat' });
  if (beats.practice) parts.push({ text: beats.practice, kind: 'beat' });
  parts.push({ text: beats.close, kind: 'beat' });

  const weight = (t: string) => Math.max(t.length, 24);
  const sum = parts.reduce((a, p) => a + weight(p.text), 0);
  let t = 0;
  return parts.map((p) => {
    const len = (weight(p.text) / sum) * totalSeconds;
    const cue = { start: t, end: t + len, text: p.text, kind: p.kind };
    t += len;
    return cue;
  });
}

export function transcriptText(beats: NarrationBeats): string[] {
  return [beats.coldOpen, beats.context, beats.explain, beats.apply, beats.practice, beats.close].filter(
    (x): x is string => !!x,
  );
}

export const activeCaption = (captions: Caption[], position: number) =>
  captions.find((c) => position >= c.start && position < c.end) ?? captions[captions.length - 1];
