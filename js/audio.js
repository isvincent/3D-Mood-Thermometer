/**
 * Tone.js 療癒音訊合成與互動音效引擎
 * 使用即時合成器產生溫暖環境音樂、黑膠唱片旋律、水氧機白噪音、4-7-8 正念呼吸引導音與 UI/3D 互動音效
 */

export class LivingRoomAudio {
  constructor() {
    this.initialized = false;
    this.enabled = false;
    this.vinylPlaying = false;
    this.diffuserSoundOn = false;
    this.currentMoodPreset = 'warm'; // 'warm' | 'breeze' | 'night'

    this.masterGain = null;
    this.reverb = null;
    this.padSynth = null;
    this.vinylSynth = null;
    this.uiSynth = null;
    this.breathSynth = null;
    this.noiseNode = null;
    this.noiseFilter = null;
    this.noiseGain = null;

    this.ambientLoop = null;
    this.vinylLoop = null;
    this.chordIndex = 0;
    this.vinylStep = 0;
    this.waveformValues = new Array(16).fill(0.08);
    this.analyser = null;
  }

  async init() {
    if (this.initialized) return;
    if (typeof window.Tone === 'undefined') {
      console.warn('Tone.js 尚未載入，音訊功能將以靜音模式略過。');
      return;
    }

    await window.Tone.start();
    const Tone = window.Tone;

    this.analyser = new Tone.Waveform(32);
    this.masterGain = new Tone.Gain(0.65).connect(this.analyser).toDestination();

    this.reverb = new Tone.Reverb({
      decay: 3.8,
      preDelay: 0.08,
      wet: 0.45
    }).connect(this.masterGain);

    // 溫暖環境和弦合成器
    this.padSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 1.6, decay: 1.2, sustain: 0.6, release: 2.8 },
      volume: -16
    }).connect(this.reverb);

    // 復古黑膠溫馨電鋼琴合成器
    this.vinylSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2,
      modulationIndex: 1.4,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.04, decay: 0.7, sustain: 0.18, release: 1.4 },
      volume: -12
    }).connect(this.reverb);

    // 清脆互動音效合成器
    this.uiSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.18, sustain: 0.05, release: 0.35 },
      volume: -10
    }).connect(this.reverb);

    // 正念呼吸柔和引導鐘聲
    this.breathSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.5, decay: 0.8, sustain: 0.4, release: 1.8 },
      volume: -11
    }).connect(this.reverb);

    // 水氧香氛機柔和自然水霧聲（粉紅噪音 + 低通濾波）
    this.noiseGain = new Tone.Gain(0.0).connect(this.masterGain);
    this.noiseFilter = new Tone.Filter(650, 'lowpass').connect(this.noiseGain);
    this.noiseNode = new Tone.Noise('pink').connect(this.noiseFilter);
    this.noiseNode.start();

    const chordsMap = {
      warm: [
        ['C4', 'E4', 'G4', 'B4'],
        ['A3', 'C4', 'E4', 'G4'],
        ['F3', 'A3', 'C4', 'E4'],
        ['G3', 'B3', 'D4', 'F4']
      ],
      breeze: [
        ['D4', 'F#4', 'A4', 'C#5'],
        ['B3', 'D4', 'F#4', 'A4'],
        ['G3', 'B3', 'D4', 'F#4'],
        ['A3', 'C#4', 'E4', 'G4']
      ],
      night: [
        ['Eb4', 'G4', 'Bb4', 'D5'],
        ['C4', 'Eb4', 'G4', 'Bb4'],
        ['Ab3', 'C4', 'Eb4', 'G4'],
        ['Bb3', 'D4', 'F4', 'Ab4']
      ]
    };

    const vinylNotes = ['G4', 'E4', 'C4', 'D4', 'E4', 'G4', 'A4', 'G4', 'E4', 'D4', 'C4', 'B3'];

    this.ambientLoop = new Tone.Loop((time) => {
      if (!this.enabled) return;
      const chords = chordsMap[this.currentMoodPreset] || chordsMap.warm;
      const chord = chords[this.chordIndex % chords.length];
      this.padSynth.triggerAttackRelease(chord, '3.2n', time);
      this.chordIndex += 1;
    }, '1m');

    this.vinylLoop = new Tone.Loop((time) => {
      if (!this.enabled || !this.vinylPlaying) return;
      const note = vinylNotes[this.vinylStep % vinylNotes.length];
      this.vinylSynth.triggerAttackRelease(note, '8n', time);
      this.vinylStep += 1;
    }, '4n');

    Tone.Transport.bpm.value = 72;
    this.ambientLoop.start(0);
    this.vinylLoop.start(0);
    Tone.Transport.start();

    this.initialized = true;
    this.enabled = true;
    this.updateDiffuserSound(this.diffuserSoundOn);
  }

  async toggleAudio() {
    if (!this.initialized) {
      await this.init();
      this.playChime('enable');
      return this.enabled;
    }
    this.enabled = !this.enabled;
    if (window.Tone && this.masterGain) {
      this.masterGain.gain.rampTo(this.enabled ? 0.65 : 0.0, 0.25);
    }
    if (this.enabled) {
      this.playChime('enable');
    }
    return this.enabled;
  }

  async ensureStarted() {
    if (!this.initialized) {
      await this.init();
    } else if (!this.enabled) {
      await this.toggleAudio();
    }
  }

  setMoodPreset(preset) {
    this.currentMoodPreset = preset;
    this.chordIndex = 0;
    this.playChime('switch');
  }

  setVinylPlaying(isPlaying) {
    this.vinylPlaying = isPlaying;
    if (this.enabled) {
      this.playChime(isPlaying ? 'enable' : 'click');
    }
  }

  updateDiffuserSound(isOn) {
    this.diffuserSoundOn = isOn;
    if (this.initialized && this.noiseGain) {
      this.noiseGain.gain.rampTo(this.enabled && isOn ? 0.035 : 0.0, 0.5);
    }
  }

  playScoreSelect(scoreVal) {
    if (!this.initialized || !this.enabled || !this.uiSynth) return;
    // 分數越低音色越輕盈明亮，分數較高時用溫柔包覆的低中音，避免刺耳警報聲
    const scale = ['G5', 'E5', 'D5', 'C5', 'A4'];
    const note = scale[Math.min(4, Math.max(0, scoreVal))] || 'C5';
    this.uiSynth.triggerAttackRelease(note, '16n');
  }

  playChime(type = 'click') {
    if (!this.initialized || !this.enabled || !this.uiSynth) return;
    const now = window.Tone.now();
    if (type === 'enable') {
      this.uiSynth.triggerAttackRelease('C5', '16n', now);
      this.uiSynth.triggerAttackRelease('E5', '16n', now + 0.09);
      this.uiSynth.triggerAttackRelease('G5', '8n', now + 0.18);
    } else if (type === 'complete') {
      this.uiSynth.triggerAttackRelease(['C4', 'E4', 'G4', 'C5'], '4n', now);
      this.uiSynth.triggerAttackRelease(['F4', 'A4', 'C5', 'E5'], '2n', now + 0.28);
    } else if (type === 'pet') {
      this.uiSynth.triggerAttackRelease('E5', '32n', now);
      this.uiSynth.triggerAttackRelease('A5', '16n', now + 0.08);
    } else if (type === 'switch') {
      this.uiSynth.triggerAttackRelease('D5', '16n', now);
    } else {
      this.uiSynth.triggerAttackRelease('E5', '32n', now);
    }
  }

  playBreathCue(phase) {
    if (!this.initialized || !this.enabled || !this.breathSynth) return;
    if (phase === 'inhale') {
      this.breathSynth.triggerAttackRelease(['C4', 'G4'], '2n');
    } else if (phase === 'hold') {
      this.breathSynth.triggerAttackRelease(['E4', 'B4'], '2n');
    } else if (phase === 'exhale') {
      this.breathSynth.triggerAttackRelease(['A3', 'E4'], '1n');
    }
  }

  getSpectrumLevels() {
    if (!this.initialized || !this.enabled || !this.analyser) {
      return this.waveformValues.map((_, i) => 0.08 + Math.sin(Date.now() * 0.003 + i) * 0.03);
    }
    const raw = this.analyser.getValue();
    const out = [];
    for (let i = 0; i < 16; i++) {
      const v = Math.abs(raw[i * 2] || 0);
      out.push(Math.min(1, 0.1 + v * 3.8 + (this.vinylPlaying ? 0.15 * Math.abs(Math.sin(Date.now() * 0.006 + i)) : 0)));
    }
    return out;
  }
}
