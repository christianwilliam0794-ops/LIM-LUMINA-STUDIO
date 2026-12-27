import { type MusicTrackId } from '../types';

export interface MusicTrackMeta {
  id: Exclude<MusicTrackId, 'custom'>;
  title: string;
  subtitle: string;
  bpm: number;
}

export const BUILTIN_TRACKS: MusicTrackMeta[] = [
  {
    id: 'senandung_pagi',
    title: 'Senandung Pagi',
    subtitle: 'Piano lembut · Monograf Klasik',
    bpm: 66,
  },
  {
    id: 'malam_hangat',
    title: 'Malam Hangat',
    subtitle: 'Akustik intim · Galeri Modern',
    bpm: 72,
  },
  {
    id: 'ruang_teduh',
    title: 'Ruang Teduh',
    subtitle: 'Harpa ambient · Botani Tenang',
    bpm: 58,
  },
  {
    id: 'senja_abadi',
    title: 'Senja Abadi',
    subtitle: 'Balada romantis · Surya Senja & Nocturne',
    bpm: 62,
  },
  {
    id: 'irama_janji',
    title: 'Irama Janji',
    subtitle: 'Waltz klasik · Atelier, Paviliun & Velin',
    bpm: 68,
  },
];

// Frequency helper (MIDI note to Hz)
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ChordStep {
  notes: number[];
  bass: number;
  melody?: number[];
}

const PROGRESSIONS: Record<Exclude<MusicTrackId, 'custom'>, ChordStep[]> = {
  // D major warm felt-piano waltz progression (D - Bm7 - Gmaj7 - A9sus4)
  senandung_pagi: [
    { bass: 50, notes: [57, 62, 66, 69], melody: [74, 73, 69] },
    { bass: 47, notes: [54, 59, 62, 66], melody: [71, 69, 66] },
    { bass: 43, notes: [55, 59, 62, 66], melody: [67, 69, 71] },
    { bass: 45, notes: [52, 57, 62, 64], melody: [69, 66, 64] },
  ],
  // F major intimate evening acoustic progression (Fmaj7 - Dm7 - Bbmaj7 - C9)
  malam_hangat: [
    { bass: 41, notes: [53, 57, 60, 64], melody: [69, 67, 64, 65] },
    { bass: 38, notes: [50, 53, 57, 60], melody: [65, 64, 60, 62] },
    { bass: 46, notes: [50, 53, 58, 62], melody: [62, 65, 69, 65] },
    { bass: 48, notes: [52, 55, 58, 62], melody: [64, 62, 60, 58] },
  ],
  // G major serene airy conservatory harp progression (Gmaj7 - Em7 - Cmaj7 - Dadd9)
  ruang_teduh: [
    { bass: 43, notes: [55, 59, 62, 66], melody: [71, 74, 69] },
    { bass: 40, notes: [52, 55, 59, 62], melody: [67, 71, 66] },
    { bass: 48, notes: [52, 55, 59, 64], melody: [67, 69, 71] },
    { bass: 50, notes: [54, 57, 62, 64], melody: [69, 66, 62] },
  ],
  // C major warm sunset romantic ballad (Cmaj7 - Am7 - Fmaj7 - G6)
  senja_abadi: [
    { bass: 48, notes: [55, 59, 64, 67], melody: [72, 71, 67] },
    { bass: 45, notes: [52, 55, 60, 64], melody: [69, 67, 64] },
    { bass: 41, notes: [53, 57, 60, 64], melody: [69, 65, 64] },
    { bass: 43, notes: [55, 59, 62, 64], melody: [67, 64, 62] },
  ],
  // Eb major graceful chamber wedding waltz (Ebmaj7 - Cm7 - Abmaj7 - Bb9)
  irama_janji: [
    { bass: 51, notes: [58, 62, 67, 70], melody: [74, 70, 67] },
    { bass: 48, notes: [55, 58, 63, 67], melody: [70, 67, 63] },
    { bass: 44, notes: [56, 60, 63, 67], melody: [72, 68, 67] },
    { bass: 46, notes: [58, 62, 65, 68], melody: [70, 65, 62] },
  ],
};

class AmbientMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private isPlaying = false;
  private barIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playFeltNote(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    waveform: OscillatorType,
    filterFreq: number,
  ) {
    const start = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(midiToHz(midi), start);

    // Subtle warm low-pass filter so tones sound soft like felt piano / harp
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(280, filterFreq * 0.45), start + duration);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc.start(start);
    osc.stop(start + duration + 0.08);
  }

  private scheduleBar(trackId: Exclude<MusicTrackId, 'custom'>) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.isPlaying) return;

    const progression = PROGRESSIONS[trackId];
    const meta = BUILTIN_TRACKS.find((t) => t.id === trackId) || BUILTIN_TRACKS[0];
    const chord = progression[this.barIndex % progression.length];
    this.barIndex += 1;

    const beatSec = 60 / meta.bpm;
    const barDuration = beatSec * 4;

    // Gentle bass pedal
    this.playFeltNote(
      ctx,
      master,
      chord.bass,
      0,
      barDuration * 0.95,
      0.16,
      'sine',
      620,
    );

    // Arpeggiated chord notes
    const wave: OscillatorType = trackId === 'ruang_teduh' ? 'sine' : 'triangle';
    const filterCutoff =
      trackId === 'senandung_pagi' ? 1200 : trackId === 'malam_hangat' ? 1450 : 950;

    chord.notes.forEach((midi, idx) => {
      const offset = idx * beatSec * 0.72;
      this.playFeltNote(
        ctx,
        master,
        midi,
        offset,
        barDuration * 0.78,
        0.09,
        wave,
        filterCutoff,
      );
    });

    // Sparse delicate melody notes
    if (chord.melody) {
      chord.melody.forEach((midi, idx) => {
        const offset = 0.5 * beatSec + idx * (barDuration / Math.max(1, chord.melody!.length));
        this.playFeltNote(
          ctx,
          master,
          midi,
          offset,
          beatSec * 1.9,
          trackId === 'ruang_teduh' ? 0.065 : 0.08,
          'sine',
          1900,
        );
      });
    }

    this.loopTimer = window.setTimeout(() => {
      this.scheduleBar(trackId);
    }, barDuration * 1000);
  }

  public start(trackId: MusicTrackId, customUrl?: string) {
    this.stop();
    this.isPlaying = true;
    this.barIndex = 0;

    const trimmedUrl = (customUrl || '').trim();
    if (trackId === 'custom' && trimmedUrl) {
      try {
        const el = new Audio(trimmedUrl);
        el.preload = 'auto';
        el.loop = true;
        el.volume = 0.55;
        this.audioEl = el;
        void el.play().catch(() => {
          // Graceful fallback to built-in track if external audio is blocked or invalid
          if (this.isPlaying) {
            this.audioEl = null;
            this.startBuiltin('senandung_pagi');
          }
        });
        return;
      } catch {
        this.startBuiltin('senandung_pagi');
        return;
      }
    }

    const fallbackId: Exclude<MusicTrackId, 'custom'> =
      trackId === 'custom' ? 'senandung_pagi' : trackId;
    this.startBuiltin(fallbackId);
  }

  private startBuiltin(trackId: Exclude<MusicTrackId, 'custom'>) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.45, now + 0.8);
    this.scheduleBar(trackId);
  }

  public stop() {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    }
  }
}

export const musicPlayer = new AmbientMusicPlayer();
