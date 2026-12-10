import { AudioBridge } from './game';

const BPM = 110;
const STEP_SEC = 60 / BPM / 4; // 16th-note duration (~0.13636 s)
// 40 bars x 16 steps = 640 steps => ~87.3 s (~90 s original loop)
const LOOP_BARS = 40;
const LOOP_STEPS = LOOP_BARS * 16;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Original 40-bar progression in D Lydian / D Major pentatonic colors (bright, airy, playful)
// 5 sections x 8 bars each: A1, A2, B, C, D
const CHORD_ROOTS = [
  // A1 (8 bars)
  50, 50, 57, 57, 54, 54, 55, 57,
  // A2 (8 bars)
  50, 52, 54, 57, 55, 54, 52, 57,
  // B (8 bars - rising energy)
  55, 57, 59, 57, 55, 54, 52, 57,
  // C (8 bars - dreamy bridge)
  54, 59, 55, 57, 54, 52, 55, 57,
  // D (8 bars - bright return & lift)
  50, 57, 59, 57, 55, 54, 52, 50,
];

const MELODY_PATTERNS: readonly (readonly (number | null)[])[] = [
  // Pattern 0 (A1): gentle marimba pluck
  [74, null, 78, null, 81, null, 78, 76, 74, null, 71, null, 74, null, null, null],
  // Pattern 1 (A2): playful syncopation
  [76, null, 78, 81, null, 78, 76, null, 74, null, 78, null, 81, null, 76, null],
  // Pattern 2 (B): climbing arpeggio
  [79, null, 81, null, 83, null, 86, null, 83, 81, 79, null, 78, null, 76, null],
  // Pattern 3 (C): airy suspended chimes
  [78, null, null, 81, null, null, 83, null, 81, null, 78, null, 76, null, 74, null],
  // Pattern 4 (D): bright summit-bound motif
  [86, null, 83, null, 81, null, 78, 81, 83, null, 81, null, 78, null, 74, null],
];

const COUNTER_NOTES = [62, 66, 69, 71, 74, 76, 78, 81];

export class FoglineAudio implements AudioBridge {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muffleFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private percGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private droneGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicVol = 0.55;
  private sfxVol = 0.75;
  private paused = false;
  private gameActive = false;
  private unlocked = false;

  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private percTarget = 0;
  private fogNear = 0;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 18000;
      muffle.Q.value = 0.8;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1;

      const music = ctx.createGain();
      music.gain.value = this.musicVol * 0.42;

      const perc = ctx.createGain();
      perc.gain.value = 0;

      const sfx = ctx.createGain();
      sfx.gain.value = this.sfxVol * 0.85;

      perc.connect(music);
      music.connect(muffle);
      sfx.connect(muffle);
      muffle.connect(master);
      master.connect(ctx.destination);

      this.muffleFilter = muffle;
      this.masterGain = master;
      this.musicGain = music;
      this.percGain = perc;
      this.sfxGain = sfx;

      this.noiseBuffer = this.createNoiseBuffer(ctx);
      this.setupFogDrone(ctx);

      this.unlocked = true;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      this.startScheduler();
    } catch {
      // Headless or blocked audio context: fail silently with zero console errors
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupFogDrone(ctx: AudioContext): void {
    if (!this.sfxGain) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 2.2;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 55;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.4;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start();
    osc2.start();

    this.droneGain = gain;
    this.droneOsc1 = osc1;
    this.droneOsc2 = osc2;
  }

  public setSettings(muted: boolean, musicVol: number, sfxVol: number): void {
    this.muted = muted;
    this.musicVol = Math.max(0, Math.min(1, musicVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.42, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.85, now, 0.04);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (paused) {
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicVol * 0.1, now, 0.08);
    } else {
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicVol * 0.42, now, 0.08);
      this.nextNoteTime = Math.max(this.nextNoteTime, now + 0.05);
    }
  }

  public setGameActive(active: boolean): void {
    this.gameActive = active;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.fogNear = 0;
      this.percTarget = 0;
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.muffleFilter) this.muffleFilter.frequency.setTargetAtTime(18000, now, 0.1);
      if (this.percGain) this.percGain.gain.setTargetAtTime(0, now, 0.15);
    } else {
      this.fogNear = 0;
      this.percTarget = 0;
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.muffleFilter) this.muffleFilter.frequency.setTargetAtTime(18000, now, 0.08);
      if (this.percGain) this.percGain.gain.setTargetAtTime(0, now, 0.1);
      this.nextNoteTime = Math.max(this.nextNoteTime, now + 0.05);
    }
  }

  public updateDynamic(heightM: number, fogNearIntensity: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.fogNear = Math.max(0, Math.min(1, fogNearIntensity));

    // Layer percussion track smoothly above 70 m
    const wantPerc = this.gameActive && !this.paused && heightM >= 70 ? 1 : 0;
    if (wantPerc !== this.percTarget) {
      this.percTarget = wantPerc;
      if (this.percGain) {
        this.percGain.gain.setTargetAtTime(wantPerc, now, 0.35);
      }
    }

    // Muffle master filter when fog is within 3 m
    if (this.muffleFilter) {
      const cutoff = 18000 * Math.pow(750 / 18000, this.fogNear);
      this.muffleFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
    }

    // Fade low drone in within 3 m of fog
    if (this.droneGain) {
      const target = this.gameActive && !this.paused ? this.fogNear * 0.28 : 0;
      this.droneGain.gain.setTargetAtTime(target, now, 0.08);
    }
    if (this.droneOsc1 && this.droneOsc2) {
      this.droneOsc1.frequency.setTargetAtTime(54 + this.fogNear * 6, now, 0.12);
      this.droneOsc2.frequency.setTargetAtTime(81 + this.fogNear * 9, now, 0.12);
    }
  }

  private startScheduler(): void {
    if (this.schedulerId !== null || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.08;

    this.schedulerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.paused) return;
      const horizon = this.ctx.currentTime + 0.14;
      while (this.nextNoteTime < horizon) {
        this.scheduleStep(this.currentStep, this.nextNoteTime);
        this.nextNoteTime += STEP_SEC;
        this.currentStep = (this.currentStep + 1) % LOOP_STEPS;
      }
    }, 35);
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain || !this.percGain) return;
    const bar = Math.floor(step / 16);
    const beatStep = step % 16;
    const section = Math.floor(bar / 8) % MELODY_PATTERNS.length;
    const rootMidi = CHORD_ROOTS[bar % CHORD_ROOTS.length];

    // 1. Warm triangle bass on beats 1 and 3 (steps 0 and 8, plus gentle pickup on 14)
    if (beatStep === 0 || beatStep === 8 || (beatStep === 14 && bar % 2 === 1)) {
      const bassMidi = beatStep === 8 ? rootMidi + 7 : rootMidi;
      this.playPluck(midiToHz(bassMidi), time, 0.28, 0.22, 'triangle', this.musicGain);
    }

    // 2. Plucky marimba lead
    const pattern = MELODY_PATTERNS[section];
    const mel = pattern[beatStep];
    if (mel !== null) {
      const transpose = (rootMidi - 50) % 5;
      this.playPluck(
        midiToHz(mel + (bar % 4 === 3 ? transpose : 0)),
        time,
        0.19,
        0.18,
        'sine',
        this.musicGain,
        true
      );
    }

    // 3. Soft offbeat arpeggio shimmer
    if (beatStep % 4 === 2) {
      const note = COUNTER_NOTES[(bar + beatStep) % COUNTER_NOTES.length];
      this.playPluck(midiToHz(note), time, 0.14, 0.08, 'triangle', this.musicGain);
    }

    // 4. Layered percussion bus (active smoothly above 70 m!)
    if (this.percTarget > 0.01) {
      if (beatStep === 0 || beatStep === 10) {
        this.playPercKick(time);
      }
      if (beatStep === 4 || beatStep === 12) {
        this.playPercRim(time);
      }
      if (beatStep % 2 === 0) {
        this.playPercShaker(time, beatStep % 4 === 2 ? 0.16 : 0.08);
      }
    }
  }

  private playPluck(
    freq: number,
    time: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    dest: AudioNode,
    harmonic = false
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);

    if (harmonic) {
      const over = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 2, time);
      og.gain.setValueAtTime(0.0001, time);
      og.gain.linearRampToValueAtTime(vol * 0.25, time + 0.005);
      og.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.45);
      over.connect(og);
      og.connect(dest);
      over.start(time);
      over.stop(time + dur * 0.5);
    }
  }

  private playPercKick(time: number): void {
    if (!this.ctx || !this.percGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.09);
    g.gain.setValueAtTime(0.42, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(g);
    g.connect(this.percGain);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private playPercRim(time: number): void {
    if (!this.ctx || !this.percGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.percGain);
    src.start(time);
    src.stop(time + 0.07);
  }

  private playPercShaker(time: number, amp: number): void {
    if (!this.ctx || !this.percGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.percGain);
    src.start(time);
    src.stop(time + 0.045);
  }

  // ----------------------- SFX (All 9 per DESIGN.md) -----------------------

  public playJump(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.085);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playLand(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.06);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCrumble(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.045;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100 - i * 220;
      bp.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.075);
    }
  }

  public playBounce(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);

    lfo.frequency.value = 34;
    lfoGain.gain.value = 38;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.27);
    lfo.stop(now + 0.27);
  }

  public playLantern(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 F#5 A5 D6 warm shimmer
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.045;
      this.playPluck(freq, t, 0.5, 0.22, 'sine', this.sfxGain!, true);
    });
  }

  public playEmber(combo: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const scale = [74, 76, 78, 81, 83, 86, 88, 90];
    const midi = scale[Math.max(0, Math.min(scale.length - 1, combo - 1))];
    this.playPluck(midiToHz(midi), now, 0.14, 0.2, 'sine', this.sfxGain, true);
  }

  public playSnuff(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Soft hiss steam puff
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    bp.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.38);

    // Falling extinguished tone
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.28);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playMilestone(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Golden resonant bell partials
    const partials = [
      { freq: 587.33, vol: 0.24, dur: 0.9 },
      { freq: 880.0, vol: 0.18, dur: 0.85 },
      { freq: 1174.66, vol: 0.16, dur: 0.75 },
      { freq: 1479.98, vol: 0.12, dur: 0.65 },
    ];
    for (const p of partials) {
      this.playPluck(p.freq, now, p.dur, p.vol, 'sine', this.sfxGain);
    }
  }
}
