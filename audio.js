'use strict';

const soundtrack = (() => {
  const files = {
    card: 'assets/audio/card.wav',
    chips: 'assets/audio/chips.wav',
    coins: 'assets/audio/coins.wav',
    music: 'assets/audio/lounge.mp3',
  };
  let ctx,
    effects,
    music,
    started = false;
  const buffers = {};
  // Browsers block fetch(file:). The original unbuilt folder still supports
  // playback using media elements. Built HTML has embedded data URLs.
  const local = location.protocol === 'file:' && !files.card.startsWith('data:');
  const track = local ? new Audio(files.music) : null;
  const active = new Set();
  function sync() {
    if (!started) return;
    const enabled = profile.sound && !document.hidden;
    if (local) {
      track.loop = true;
      track.volume = 0.24;
      if (enabled && profile.music) track.play().catch(() => {});
      else track.pause();
      if (!enabled || !profile.effects) {
        for (const clip of active) clip.pause();
        active.clear();
      }
    }
    if (!ctx) return;
    effects.gain.setTargetAtTime(enabled && profile.effects ? 0.68 : 0, ctx.currentTime, 0.012);
    music.gain.setTargetAtTime(enabled && profile.music ? 0.24 : 0, ctx.currentTime, 0.15);
    if (enabled && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function load() {
    started = true;
    if (window.AudioContext) {
      ctx = new AudioContext();
      effects = ctx.createGain();
      music = ctx.createGain();
      effects.gain.value = music.gain.value = 0;
      effects.connect(ctx.destination);
      music.connect(ctx.destination);
    }
    if (!local && ctx) {
      for (const [key, url] of Object.entries(files)) {
        buffers[key] = fetch(url)
          .then((res) => res.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
          .catch(() => null);
      }
      buffers.music.then((asset) => {
        if (!asset) return;
        const loop = ctx.createBufferSource();
        loop.buffer = asset;
        loop.loop = true;
        loop.connect(music);
        loop.start();
      });
    }
    sync();
  }
  function sample(id, gain, speed = 1, delay = 0) {
    if (local) {
      const clip = new Audio(files[id]);
      clip.volume = gain * 0.68;
      clip.playbackRate = speed;
      clip.onended = () => active.delete(clip);
      setTimeout(() => {
        if (!profile.sound || !profile.effects || document.hidden) return;
        active.add(clip);
        clip.play().catch(() => active.delete(clip));
      }, delay * 1000);
    } else if (ctx) {
      buffers[id].then((asset) => {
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
  function play(kind = 'tap') {
    if (!profile.sound || document.hidden) return;
    if (!started) load();
    else if (ctx?.state === 'suspended') sync();
    if (!profile.effects) return;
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
