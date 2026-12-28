'use strict';

const soundtrack = (() => {
  const files = {
    card: 'assets/audio/card.wav',
    chips: 'assets/audio/chips.wav',
    coins: 'assets/audio/coins.wav',
    music: 'assets/audio/lounge.mp3',
    bassMusic: 'assets/audio/bass-arcade.mp3',
    horseMusic: 'assets/audio/horse-arcade.mp3',
    pokerMusic: 'assets/audio/poker-theme.mp3',
    tienlenMusic: 'assets/audio/tienlen-theme.mp3',
    xidachMusic: 'assets/audio/xidach-theme.mp3',
    taixiuMusic: 'assets/audio/taixiu-theme.mp3',
    baucuaMusic: 'assets/audio/baucua-theme.mp3',
    samMusic: 'assets/audio/sam-theme.mp3',
    balaMusic: 'assets/audio/bala-theme.mp3',
    catteMusic: 'assets/audio/catte-theme.mp3',
    maubinhMusic: 'assets/audio/maubinh-theme.mp3',
    phomMusic: 'assets/audio/phom-theme.mp3',
  };
  let ctx,
    effects,
    bassEffects,
    horseEffects,
    tableEffects,
    music,
    started = false,
    musicKey,
    musicSource,
    mediaTrack,
    revision = 0;
  const buffers = {};
  // Browsers block fetch(file:). The original unbuilt folder still supports
  // playback using media elements. Built HTML has embedded data URLs.
  const local = location.protocol === 'file:' && !files.card.startsWith('data:');
  const active = new Set();
  const polished = (id) => ['xidach','poker','tienlen','taixiu','baucua','sam','bala','catte','maubinh','phom'].includes(id);
  const sceneTracks = Object.freeze({
    bass: 'bassMusic', duangua: 'horseMusic',
    poker: 'pokerMusic', tienlen: 'tienlenMusic', xidach: 'xidachMusic',
    taixiu: 'taixiuMusic', baucua: 'baucuaMusic',
    sam: 'samMusic', bala: 'balaMusic', catte: 'catteMusic', maubinh: 'maubinhMusic', phom: 'phomMusic',
  });
  const trackKey = () => sceneTracks[game?.id] || 'music';
  const trackVolume = (key) => ({
    bassMusic: 0.30, horseMusic: 0.25, pokerMusic: 0.22, tienlenMusic: 0.24,
    xidachMusic: 0.22, taixiuMusic: 0.23, baucuaMusic: 0.24,
    samMusic: 0.23, balaMusic: 0.22, catteMusic: 0.23, maubinhMusic: 0.21, phomMusic: 0.23,
  })[key] ?? 0.24;

  function buffer(id) {
    if (!buffers[id]) {
      buffers[id] = fetch(files[id])
        .then((res) => {
          if (!res.ok) throw new Error('Audio unavailable');
          return res.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .catch(() => null);
    }
    return buffers[id];
  }

  // Only one scene soundtrack is active; old sources are faded and stopped.
  // A revision guard prevents an old asynchronous decode from starting later.
  function switchMusic(key) {
    if (musicKey === key) return;
    musicKey = key;
    const version = ++revision;
    if (musicSource) {
      const now = ctx.currentTime;
      musicSource.level.gain.cancelScheduledValues(now);
      musicSource.level.gain.setTargetAtTime(0, now, 0.025);
      musicSource.loop.stop(now + 0.16);
      musicSource = null;
    }
    buffer(key).then((asset) => {
      if (!asset || version !== revision || musicKey !== key) return;
      const loop = ctx.createBufferSource(),
        level = ctx.createGain();
      const now = ctx.currentTime;
      loop.buffer = asset;
      loop.loop = true;
      level.gain.setValueAtTime(0, now);
      level.gain.setTargetAtTime(1, now, 0.06);
      loop.connect(level).connect(music);
      loop.onended = () => {
        loop.disconnect();
        level.disconnect();
      };
      loop.start();
      musicSource = { loop, level };
    });
  }

  function syncMedia(key, enabled, musicEnabled) {
    if (musicKey !== key || !mediaTrack) {
      if (mediaTrack) mediaTrack.pause();
      musicKey = key;
      mediaTrack = new Audio(files[key]);
      mediaTrack.loop = true;
      mediaTrack.volume = trackVolume(key);
    }
    if (musicEnabled) mediaTrack.play().catch(() => {});
    else mediaTrack.pause();
    if (!enabled || !profile.effects) {
      for (const clip of active) clip.pause();
      active.clear();
    }
  }

  function sync() {
    if (!started) return;
    const enabled = profile.sound && !document.hidden;
    const key = trackKey();
    const musicEnabled = enabled && profile.music;
    if (local || !ctx) {
      syncMedia(key, enabled, musicEnabled);
    } else {
      switchMusic(key);
      music.gain.setTargetAtTime(musicEnabled ? trackVolume(key) : 0, ctx.currentTime, 0.10);
    }
    if (!ctx) return;
    effects.gain.setTargetAtTime(enabled && profile.effects ? 0.68 : 0, ctx.currentTime, 0.012);
    bassEffects.gain.setTargetAtTime(key === 'bassMusic' ? 1 : 0, ctx.currentTime, 0.012);
    horseEffects.gain.setTargetAtTime(game?.id === 'duangua' ? 1 : 0, ctx.currentTime, 0.012);
    tableEffects.gain.setTargetAtTime(polished(game?.id) ? 1 : 0, ctx.currentTime, 0.012);
    if (enabled && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function load() {
    started = true;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) {
      try {
        ctx = new Context();
        effects = ctx.createGain();
        music = ctx.createGain();
        bassEffects = ctx.createGain();
        horseEffects = ctx.createGain();
        tableEffects = ctx.createGain();
        effects.gain.value = music.gain.value = bassEffects.gain.value = horseEffects.gain.value = tableEffects.gain.value = 0;
        bassEffects.connect(effects);
        horseEffects.connect(effects);
        tableEffects.connect(effects);
        effects.connect(ctx.destination);
        music.connect(ctx.destination);
      } catch {
        ctx = null;
      }
    }
    if (!local && ctx) {
      for (const key of ['card', 'chips', 'coins']) buffer(key);
    }
    sync();
  }
  function sample(id, gain, speed = 1, delay = 0) {
    if (local || !ctx) {
      const clip = new Audio(files[id]);
      clip.volume = gain * 0.68;
      clip.playbackRate = speed;
      clip.onended = () => active.delete(clip);
      setTimeout(() => {
        if (!profile.sound || !profile.effects || document.hidden) return;
        active.add(clip);
        clip.play().catch(() => active.delete(clip));
      }, delay * 1000);
    } else {
      buffer(id).then((asset) => {
        if (!asset) return;
        const src = ctx.createBufferSource(),
          level = ctx.createGain();
        src.buffer = asset;
        src.playbackRate.value = speed;
        level.gain.value = gain;
        src.connect(level).connect(effects);
        src.start(ctx.currentTime + delay);
      });
    }
  }
  function tone(from, to, duration, delay = 0, gain = 0.065) {
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      level = ctx.createGain();
    const t = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(gain, t + 0.007);
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(level).connect(effects);
    osc.start(t);
    osc.stop(t + duration);
  }

  // Original cabinet-style synthesis: short pulse-wave beeps and filtered
  // relay/button noise. Sound events do not read stakes or change game rules.
  let cabinetNoise;
  function cabinetTone(from, to, duration, delay = 0, gain = 0.045, wave = 'square', bus = bassEffects) {
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator(), level = ctx.createGain();
    const t = ctx.currentTime + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(gain, t + Math.min(0.004, duration * 0.25));
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(level).connect(bus);
    osc.onended = () => { osc.disconnect(); level.disconnect(); };
    osc.start(t);
    osc.stop(t + duration + 0.003);
  }
  function cabinetClick(duration, delay = 0, gain = 0.05, frequency = 1800, bus = bassEffects) {
    if (!ctx || !bus) return;
    if (!cabinetNoise) {
      cabinetNoise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate);
      const data = cabinetNoise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
    const t = ctx.currentTime + delay;
    src.buffer = cabinetNoise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.85;
    level.gain.setValueAtTime(gain, t);
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(level).connect(bus);
    src.onended = () => { src.disconnect(); filter.disconnect(); level.disconnect(); };
    src.start(t, Math.random() * Math.max(0, 0.25 - duration));
    src.stop(t + duration);
  }
  function cabinetSound(kind) {
    if (!ctx) {
      // Older browsers without WebAudio keep the existing sample feedback.
      if (kind === 'bass-win' || kind === 'bass-pay') sample('coins', 0.45);
      else if (kind === 'bass-key' || kind === 'bass-start' || kind === 'bass-stop') sample('card', 0.32);
      return;
    }
    switch (kind) {
      case 'bass-key':
        cabinetClick(0.045, 0, 0.105, 1300);
        cabinetTone(180, 85, 0.045, 0, 0.075, 'triangle');
        cabinetTone(720, 610, 0.055, 0.018, 0.035);
        break;
      case 'bass-start':
        cabinetClick(0.065, 0, 0.08, 1050);
        cabinetTone(330, 490, 0.105, 0, 0.047);
        cabinetTone(650, 900, 0.10, 0.095, 0.044);
        break;
      case 'bass-tick':
        cabinetTone(980, 770, 0.023, 0, 0.044);
        cabinetClick(0.016, 0, 0.028, 2600);
        break;
      case 'bass-tick-slow':
        cabinetTone(700, 470, 0.05, 0, 0.043);
        cabinetClick(0.036, 0, 0.04, 1800);
        break;
      case 'bass-stop':
        cabinetClick(0.105, 0, 0.12, 740);
        cabinetTone(170, 51, 0.135, 0, 0.09, 'triangle');
        cabinetTone(570, 290, 0.105, 0.035, 0.048);
        break;
      case 'bass-extra':
        cabinetTone(760, 760, 0.055, 0, 0.041);
        cabinetTone(940, 940, 0.065, 0.07, 0.038);
        break;
      case 'bass-win':
        // Brief, original electronic result cue, no extended payout sequence.
        [523.25, 659.25, 587.33, 783.99].forEach((hz, i) =>
          cabinetTone(hz, hz, i === 3 ? 0.19 : 0.105, 0.13 + i * 0.105, 0.045));
        cabinetTone(261.63, 261.63, 0.19, 0.445, 0.036, 'triangle');
        cabinetClick(0.065, 0.445, 0.038, 3300);
        break;
      case 'bass-loss':
        cabinetTone(460, 360, 0.12, 0.12, 0.039, 'triangle');
        cabinetTone(260, 160, 0.16, 0.235, 0.036, 'triangle');
        break;
      case 'bass-even':
        cabinetTone(400, 400, 0.065, 0.13, 0.036);
        cabinetTone(400, 400, 0.065, 0.23, 0.031);
        break;
      case 'bass-pay':
        cabinetClick(0.05, 0, 0.065, 1550);
        cabinetTone(620, 620, 0.075, 0.06, 0.037);
        break;
    }
  }
  function horseSound(kind) {
    if (!ctx) {
      if (kind === 'horse-key' || kind === 'horse-start') sample('card', 0.3);
      else if (kind === 'horse-finish') sample('chips', 0.38);
      return;
    }
    const beep = (a, b, d, delay = 0, gain = 0.045, wave = 'square') =>
      cabinetTone(a, b, d, delay, gain, wave, horseEffects);
    const hit = (d, delay = 0, gain = 0.05, freq = 800) =>
      cabinetClick(d, delay, gain, freq, horseEffects);
    switch (kind) {
      case 'horse-key': hit(0.035, 0, 0.08, 1450); beep(500, 350, 0.045); break;
      case 'horse-count': beep(440, 440, 0.12, 0, 0.055); break;
      case 'horse-start':
        hit(0.15, 0, 0.1, 950); beep(880, 1050, 0.19, 0, 0.07); break;
      case 'horse-hoof':
        hit(0.06, 0, 0.085, 470); hit(0.045, 0.085, 0.06, 650);
        beep(150, 53, 0.07, 0, 0.095, 'triangle');
        beep(175, 70, 0.06, 0.085, 0.075, 'triangle'); break;
      case 'horse-finish':
        beep(984, 760, 0.13, 0, 0.045); beep(1160, 910, 0.10, 0.15, 0.045); break;
      case 'horse-win':
        beep(650, 850, 0.12, 0, 0.045); beep(1030, 1030, 0.16, 0.14, 0.045); break;
      case 'horse-loss': beep(390, 185, 0.18, 0, 0.04, 'triangle'); break;
      case 'horse-even': beep(435, 435, 0.1, 0, 0.035, 'triangle'); break;
    }
  }
  // Table-specific short cues: felt/card handling, ceramic dice and chips.
  // A separate gain bus prevents scheduled effects from leaking into the lobby.
  function tableSound(id, kind) {
    if (!ctx || !tableEffects || !polished(id)) return false;
    const palette = {xidach: 470, poker: 360, tienlen: 575, taixiu: 310, baucua: 580, sam: 515, bala: 440, catte: 620, maubinh: 385, phom: 500};
    const base = palette[id], dice = id === 'taixiu' || id === 'baucua';
    const beep = (a,b,d,delay=0,gain=0.045,wave='triangle') => cabinetTone(a,b,d,delay,gain,wave,tableEffects);
    const hit = (d,delay=0,gain=0.05,freq=1200) => cabinetClick(d,delay,gain,freq,tableEffects);
    if (kind === 'roll' && dice) {
      for (const [i, delay] of [0,0.08,0.19,0.31,0.46,0.63,0.79,0.94].entries()) {
        hit(0.036 + i * 0.004,delay,0.10 - i * 0.006, id === 'taixiu' ? 1200 + (i%3)*320 : 740 + (i%3)*190);
        beep(id === 'taixiu' ? 250 : 180,70,0.06,delay,0.067);
      }
      return true;
    }
    if (kind === 'win' || kind === 'lose') {
      if (kind === 'win') {
        beep(base,base*1.48,0.12,0,0.055);
        beep(base*1.58,base*1.58,0.19,0.13,0.047);
        hit(0.04,0.13,0.035,2250);
      } else beep(base*0.83,base*0.47,0.20,0,0.05);
      return true;
    }
    if (kind === 'turn') {
      beep(base,base*1.25,0.095,0,0.045);
      return true;
    }
    if (kind === 'select' && ['tienlen','sam','catte','maubinh','phom'].includes(id)) {
      hit(0.026,0,0.05,1800); beep(base,base*1.08,0.045,0.008,0.035);
      return true;
    }
    if (kind === 'chips' && dice) {
      hit(0.045,0,0.075,id === 'baucua' ? 2050 : 1550);
      beep(base*1.8,base*1.1,0.06,0,0.047);
      return true;
    }
    if (kind === 'table-tick' && dice) {
      hit(0.075,0,0.065,id === 'baucua' ? 1050 : 1600);
      beep(base,base*0.65,0.09,0,0.04);
      return true;
    }
    if (kind.startsWith('table-')) {
      const action = kind.slice(6);
      switch (action) {
        case 'hit': hit(0.045,0,0.05,2300); beep(base,base*1.35,0.07,0,0.04); break;
        case 'stand': hit(0.06,0,0.07,900); beep(base,base*0.82,0.10); break;
        case 'call': case 'confirm':
          hit(0.045,0,0.085,1750);hit(0.04,0.055,0.04,2200);break;
        case 'play': hit(0.045,0,0.075,1900);beep(base*0.8,base,0.07);break;
        case 'fold': case 'pass': hit(0.055,0,0.055,1000);beep(base,base*0.68,0.08,0,0.035);break;
        case 'hint': beep(base*1.2,base*1.5,0.085,0,0.035);break;
        default: return false;
      }
      return true;
    }
    return false;
  }
  function play(kind = 'tap') {
    if (!profile.sound || document.hidden) return;
    if (!started) load();
    else if (local || !ctx || ctx.state === 'suspended') sync();
    if (!profile.effects) return;
    if (kind.startsWith('tien-chop-')) {
      if (!['tienlen','sam'].includes(game?.id)) return;
      // Short original impact cues, not a musical quotation. A stronger
      // combination adds a second hit and a brighter cabinet chime.
      if (!ctx || !tableEffects) { sample('chips', 0.75); return; }
      const level = Number(kind.slice(10));
      if (![1,2,3,4,5].includes(level)) return;
      cabinetClick(0.075,0,0.13,1350,tableEffects);
      cabinetTone(250,68,0.15,0,0.12,'triangle',tableEffects);
      cabinetTone(660,420,0.085,0.045,0.062,'square',tableEffects);
      if(level>=2) cabinetClick(0.055,0.115,0.11,2050,tableEffects);
      if(level>=3) cabinetTone(880,1180,0.14,0.12,0.06,'triangle',tableEffects);
      if(level>=4) cabinetTone(1170,1550,0.19,0.21,0.065,'triangle',tableEffects);
      if(level===5) cabinetTone(1760,920,0.26,0.31,0.065,'square',tableEffects);
      return;
    }
    if(kind.startsWith('sam-')){
      if(game?.id!=='sam')return;
      if(!ctx||!tableEffects){sample(kind==='sam-report-win'?'coins':'card',0.55);return;}
      const beep=(a,b,d,t=0,v=.055,w='triangle')=>cabinetTone(a,b,d,t,v,w,tableEffects);
      if(kind==='sam-report'){beep(420,640,.12);beep(640,960,.18,.13);}
      if(kind==='sam-report-win'){beep(520,780,.12);beep(780,1170,.16,.13);beep(1170,1560,.25,.30);sample('coins',.6,1,.32);}
      if(kind==='sam-report-fail'||kind==='sam-penalty'){cabinetClick(.09,0,.12,1200,tableEffects);beep(500,250,.16);beep(250,90,.24,.16,.07);}
      return;
    }
    if (kind.startsWith('horse-')) {
      if (game?.id === 'duangua') horseSound(kind);
      return;
    }
    if (kind.startsWith('bass-')) {
      if (game?.id === 'bass') cabinetSound(kind);
      return;
    }
    if (tableSound(game?.id, kind)) return;
    if (kind.startsWith('table-')) kind = 'tap';
    switch (kind) {
      case 'deal':
        [1.04, 1.18, 0.96, 1.1].forEach((rate, i) => sample('card', 0.5, rate, 0.085 * i));
        break;
      case 'slide':
        sample('card', 0.4, 1.02 + Math.random() * 0.13);
        break;
      case 'flip':
        sample('card', 0.38, 0.78);
        tone(155, 68, 0.115, 0.182, 0.085);
        break;
      case 'card':
        sample('card', 0.62, 0.93 + Math.random() * 0.22);
        break;
      case 'chips':
        sample('chips', 0.95);
        break;
      case 'collect':
        // Existing recorded chip/coin foley, layered as the payout lands.
        // Keep the effect distinct from the short victory cue.
        [0,0.105,0.225,0.36].forEach((delay,i)=>sample('chips',0.49-i*0.065,0.88+i*0.11,delay));
        sample('coins',0.65,1.02,0.24);
        break;
      case 'tick':
        tone(1120, 410, 0.048, 0, 0.044);
        break;
      case 'key':
        tone(470, 90, 0.042, 0, 0.088);
        tone(870, 430, 0.024, 0.043, 0.038);
        break;
      case 'hoof':
        tone(160, 50, 0.089, 0, 0.15);
        tone(265, 79, 0.068, 0.075, 0.08);
        tone(187, 61, 0.068, 0.125, 0.075);
        break;
      case 'roll':
        for (const delay of [0, 0.095, 0.26, 0.41, 0.53, 0.68, 0.78, 0.86]) {
          sample('chips', 0.32 - delay * 0.18, 1.3 + Math.random() * 0.45, delay);
          tone(380 + Math.random() * 210, 95, 0.056, delay, 0.07);
        }
        break;
      case 'win':
        sample('coins', 0.88);
        tone(760, 1510, 0.38, 0, 0.052);
        tone(1510, 1510, 0.65, 0.19, 0.036);
        break;
      case 'lose':
        tone(355, 153, 0.36);
        break;
      case 'turn':
        tone(780, 920, 0.24, 0.13);
        break;
      case 'select':
        tone(526, 790, 0.1);
        break;
      default:
        tone(520, 345, 0.09);
    }
  }
  document.addEventListener('visibilitychange', sync);
  return { play, sync };
})();
function sound(kind) {
  try {
    soundtrack.play(kind);
  } catch {
    // Keep playing when sound output is unavailable.
  }
}
