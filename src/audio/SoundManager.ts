// Studio Guochao Audio Engine (Dual Platform):
// 1. WeChat Mini Game: native wx.createInnerAudioContext() playing bundled 44.1kHz stereo CBR MP3s
//    (1 dedicated looping BGM channel + 6-slot LRU SFX pool = max 7 instances < Android 10-track limit).
// 2. Web Browser: Web Audio API AudioBuffer decoded from ./audio/*.mp3 for zero-latency polyphonic playback.

const ALL_SFX_IDS = new Set([
  'click',
  'place',
  'recruit',
  'expand',
  'merge',
  'merge_high',
  'merge_max',
  'synergy',
  'match_vs',
  'wave_start',
  'duel',
  'slash',
  'sword_ult',
  'thunder',
  'fire',
  'wind',
  'flute',
  'jade',
  'kill',
  'boat_hit',
  'boss_horn',
  'victory',
  'defeat'
]);

const WX_SFX_POOL_MAX = 6;

interface WxSfxSlot {
  ctx: any;
  src: string;
  lastUsed: number;
}

export class SoundManager {
  private musicVol = 0.55;
  private sfxVol = 0.85;
  private bgmMode: 'none' | 'home' | 'battle' | 'boss' = 'none';
  private lastSfxTs = new Map<string, number>();

  // WeChat native InnerAudioContext state
  private readonly useWxInnerAudio: boolean;
  private wxBgm: any = null;
  private wxBgmSrc = '';
  private wxSfxPool: WxSfxSlot[] = [];

  // Web Browser WebAudio decoded buffer engine
  private webCtx: AudioContext | null = null;
  private webBuffers = new Map<string, AudioBuffer>();
  private webLoading = new Set<string>();
  private webBgmSource: AudioBufferSourceNode | null = null;
  private webBgmGain: GainNode | null = null;
  private webBgmActiveFile = '';

  constructor() {
    const wxObj = (globalThis as any).wx;
    this.useWxInnerAudio = !!(wxObj && typeof wxObj.createInnerAudioContext === 'function');

    if (this.useWxInnerAudio) {
      try {
        wxObj.setInnerAudioOption?.({ obeyMuteSwitch: false });
      } catch {
        // ignore on older base libraries
      }

      const resumeBgm = () => {
        if (this.bgmMode !== 'none' && this.musicVol > 0.02) {
          this.ensureWxBgmPlaying();
        }
      };
      const pauseBgm = () => {
        try {
          this.wxBgm?.pause?.();
        } catch {
          // ignore
        }
      };
      try {
        wxObj.onShow?.(resumeBgm);
        wxObj.onHide?.(pauseBgm);
        wxObj.onAudioInterruptionEnd?.(resumeBgm);
        wxObj.onAudioInterruptionBegin?.(pauseBgm);
      } catch {
        // ignore
      }
    }
  }

  setVolumes(musicVol: number, sfxVol: number): void {
    this.musicVol = Math.max(0, Math.min(1, musicVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));

    if (this.useWxInnerAudio) {
      if (this.wxBgm) {
        try {
          this.wxBgm.volume = Math.min(1, this.musicVol * 0.65);
          if (this.musicVol <= 0.02) {
            this.wxBgm.pause?.();
          } else if (this.bgmMode !== 'none') {
            this.wxBgm.play?.();
          }
        } catch {
          // ignore
        }
      }
      return;
    }

    if (this.webBgmGain && this.webCtx) {
      this.webBgmGain.gain.setValueAtTime(this.musicVol * 0.65, this.webCtx.currentTime);
    }
    if (this.musicVol <= 0.02) {
      this.stopWebBgm();
    } else if (this.bgmMode !== 'none') {
      this.ensureWebBgmPlaying();
    }
  }

  unlock(): void {
    if (this.useWxInnerAudio) {
      const wxObj = (globalThis as any).wx;
      try {
        wxObj.setInnerAudioOption?.({ obeyMuteSwitch: false });
      } catch {
        // ignore
      }
      if (this.bgmMode !== 'none' && this.musicVol > 0.02) {
        this.ensureWxBgmPlaying();
      }
      return;
    }

    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.webCtx) {
      this.webCtx = new AudioCtx();
      this.preloadWebEssentials();
    }
    if (this.webCtx.state === 'suspended') {
      this.webCtx.resume().then(() => {
        if (this.bgmMode !== 'none' && this.musicVol > 0.02) {
          this.ensureWebBgmPlaying();
        }
      }).catch(() => {});
    } else if (this.bgmMode !== 'none' && this.musicVol > 0.02) {
      this.ensureWebBgmPlaying();
    }
  }

  // ===========================================================================
  // WECHAT MINI GAME NATIVE INNERAUDIO ENGINE
  // ===========================================================================

  private ensureWxBgmPlaying(): void {
    if (!this.useWxInnerAudio || this.bgmMode === 'none') return;
    const wxObj = (globalThis as any).wx;
    const targetSrc = `audio/bgm_${this.bgmMode}.mp3`;
    try {
      if (!this.wxBgm) {
        this.wxBgm = wxObj.createInnerAudioContext();
        this.wxBgm.loop = true;
        this.wxBgm.obeyMuteSwitch = false;
        this.wxBgm.autoplay = true;
        this.wxBgm.onError?.((err: any) => {
          console.warn('[Audio] BGM error:', err);
        });
      }
      this.wxBgm.volume = Math.min(1, this.musicVol * 0.65);
      if (this.musicVol <= 0.02) {
        this.wxBgm.pause?.();
        return;
      }
      if (this.wxBgmSrc !== targetSrc) {
        this.wxBgmSrc = targetSrc;
        this.wxBgm.stop?.();
        this.wxBgm.src = targetSrc;
      }
      this.wxBgm.play?.();
    } catch {
      // ignore
    }
  }

  private playWxSfx(resolvedSfx: string): void {
    if (!ALL_SFX_IDS.has(resolvedSfx)) return;
    const wxObj = (globalThis as any).wx;
    const filePath = `audio/sfx_${resolvedSfx}.mp3`;
    const nowMs = Date.now();
    const vol = Math.min(1, Math.max(0.08, this.sfxVol * 0.96));

    try {
      let slot = this.wxSfxPool.find((s) => s.src === filePath && nowMs - s.lastUsed >= 75);

      if (!slot && this.wxSfxPool.length < WX_SFX_POOL_MAX) {
        const inst = wxObj.createInnerAudioContext();
        inst.loop = false;
        inst.obeyMuteSwitch = false;
        inst.autoplay = true;
        inst.onError?.((err: any) => {
          console.warn('[Audio] SFX error:', resolvedSfx, err);
        });
        slot = { ctx: inst, src: '', lastUsed: 0 };
        this.wxSfxPool.push(slot);
      }

      if (!slot) {
        slot = this.wxSfxPool.reduce((oldest, cur) => (cur.lastUsed < oldest.lastUsed ? cur : oldest), this.wxSfxPool[0]);
      }

      slot.lastUsed = nowMs;
      slot.ctx.volume = vol;
      if (slot.src === filePath) {
        slot.ctx.stop?.();
        slot.ctx.seek?.(0);
        slot.ctx.play?.();
      } else {
        slot.ctx.stop?.();
        slot.src = filePath;
        slot.ctx.autoplay = true;
        slot.ctx.src = filePath;
        slot.ctx.play?.();
      }
    } catch {
      // ignore
    }
  }

  // ===========================================================================
  // WEB BROWSER WEBAUDIO MP3 BUFFER ENGINE
  // ===========================================================================

  private preloadWebEssentials(): void {
    const core = [
      'bgm_home', 'bgm_battle', 'bgm_boss',
      'sfx_click', 'sfx_place', 'sfx_recruit', 'sfx_expand',
      'sfx_merge', 'sfx_merge_high', 'sfx_merge_max', 'sfx_synergy',
      'sfx_match_vs', 'sfx_wave_start', 'sfx_slash', 'sfx_kill',
      'sfx_thunder', 'sfx_fire', 'sfx_boat_hit', 'sfx_boss_horn',
      'sfx_victory', 'sfx_defeat'
    ];
    for (const key of core) {
      this.loadWebBuffer(key);
    }
  }

  private loadWebBuffer(key: string, onReady?: (buf: AudioBuffer) => void): void {
    if (!this.webCtx || typeof fetch !== 'function') return;
    const cached = this.webBuffers.get(key);
    if (cached) {
      onReady?.(cached);
      return;
    }
    if (this.webLoading.has(key)) return;
    this.webLoading.add(key);

    fetch(`./audio/${key}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((ab) => this.webCtx!.decodeAudioData(ab))
      .then((decoded) => {
        this.webBuffers.set(key, decoded);
        this.webLoading.delete(key);
        onReady?.(decoded);
        if (key === `bgm_${this.bgmMode}` && this.musicVol > 0.02) {
          this.ensureWebBgmPlaying();
        }
      })
      .catch(() => {
        this.webLoading.delete(key);
      });
  }

  private stopWebBgm(): void {
    if (this.webBgmSource) {
      try {
        this.webBgmSource.stop();
        this.webBgmSource.disconnect();
      } catch {
        // ignore
      }
      this.webBgmSource = null;
    }
    this.webBgmActiveFile = '';
  }

  private ensureWebBgmPlaying(): void {
    if (!this.webCtx || this.webCtx.state !== 'running' || this.bgmMode === 'none' || this.musicVol <= 0.02) {
      return;
    }
    const key = `bgm_${this.bgmMode}`;
    if (this.webBgmActiveFile === key && this.webBgmSource) return;

    const buf = this.webBuffers.get(key);
    if (!buf) {
      this.loadWebBuffer(key);
      return;
    }

    this.stopWebBgm();
    const src = this.webCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const g = this.webCtx.createGain();
    g.gain.setValueAtTime(this.musicVol * 0.65, this.webCtx.currentTime);

    src.connect(g);
    g.connect(this.webCtx.destination);
    src.start(0);
    this.webBgmSource = src;
    this.webBgmGain = g;
    this.webBgmActiveFile = key;
  }

  private playWebSfx(resolvedSfx: string): void {
    if (!this.webCtx || this.webCtx.state !== 'running' || !ALL_SFX_IDS.has(resolvedSfx)) return;
    const key = `sfx_${resolvedSfx}`;
    const trigger = (buf: AudioBuffer) => {
      if (!this.webCtx || this.webCtx.state !== 'running') return;
      const src = this.webCtx.createBufferSource();
      src.buffer = buf;
      const g = this.webCtx.createGain();
      g.gain.setValueAtTime(Math.min(1, this.sfxVol * 0.95), this.webCtx.currentTime);
      src.connect(g);
      g.connect(this.webCtx.destination);
      src.start(0);
    };

    const cached = this.webBuffers.get(key);
    if (cached) {
      trigger(cached);
    } else {
      this.loadWebBuffer(key, trigger);
    }
  }

  // ===========================================================================
  // PUBLIC API
  // ===========================================================================

  setBgm(mode: 'none' | 'home' | 'battle' | 'boss'): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;

    if (this.useWxInnerAudio) {
      if (mode === 'none') {
        try {
          this.wxBgmSrc = '';
          this.wxBgm?.stop?.();
        } catch {
          // ignore
        }
      } else if (this.musicVol > 0.02) {
        this.ensureWxBgmPlaying();
      }
      return;
    }

    if (mode === 'none') {
      this.stopWebBgm();
    } else if (this.musicVol > 0.02) {
      this.ensureWebBgmPlaying();
    }
  }

  play(sfx: string, level = 1): void {
    if (this.sfxVol <= 0.02) return;

    // Escalate merge SFX dynamically by unit synthesis tier!
    let resolvedSfx = sfx;
    if (sfx === 'merge') {
      if (level >= 4) resolvedSfx = 'merge_max';
      else if (level === 3) resolvedSfx = 'merge_high';
      else resolvedSfx = 'merge';
    }

    const nowMs = Date.now();
    const minGap = (resolvedSfx === 'slash' || resolvedSfx === 'kill' || resolvedSfx === 'fire') ? 85 : 35;
    const prev = this.lastSfxTs.get(resolvedSfx) ?? 0;
    if (nowMs - prev < minGap) return;
    this.lastSfxTs.set(resolvedSfx, nowMs);

    if (this.useWxInnerAudio) {
      this.playWxSfx(resolvedSfx);
      return;
    }

    this.playWebSfx(resolvedSfx);
  }
}
