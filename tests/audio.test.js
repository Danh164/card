'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../audio.js'), 'utf8');
const lounge = 'assets/audio/lounge.mp3';
const arcade = 'assets/audio/bass-arcade.mp3';
const flush = () => new Promise(setImmediate);

function setup({ local = false, webAudio = true, delayedBass } = {}) {
  const sources = [], media = [], gains = [], oscillators = [], listeners = {};
  class Gain {
    constructor() {
      this.gain = {
        value: 0,
        setValueAtTime: (v) => { this.gain.value = v; },
        setTargetAtTime: (v) => { this.gain.value = v; },
        linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
        cancelScheduledValues() {},
      };
      gains.push(this);
    }
    connect(next) { return next; }
    disconnect() {}
  }
  class AudioContext {
    constructor() { this.currentTime = 1; this.state = 'running'; this.destination = {}; this.sampleRate = 44100; }
    createGain() { return new Gain(); }
    createBufferSource() {
      const source = {
        playbackRate:{value:1},
        connect(next) { return next; }, disconnect() {},
        start() { sources.push(this); },
        stop() { this.stopped = true; },
      };
      return source;
    }
    createOscillator() {
      const osc = {
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect(next) { return next; }, disconnect() {},
        start() { oscillators.push(this); }, stop() {},
      };
      return osc;
    }
    createBuffer(channels, length) {
      const noise = new Float32Array(length);
      return { getChannelData: () => noise };
    }
    createBiquadFilter() {
      return { frequency: {}, Q: {}, connect(next) { return next; }, disconnect() {} };
    }
    decodeAudioData(asset) { return Promise.resolve(asset); }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }
  class Audio {
    constructor(url) { this.url = url; this.paused = true; media.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = vm.createContext({
    window: webAudio ? { AudioContext } : {},
    location: { protocol: local ? 'file:' : 'https:' },
    document: { hidden: false, addEventListener: (key, fn) => { listeners[key] = fn; } },
    profile: { sound: true, music: true, effects: false },
    game: null, Audio,
    fetch: (url) => Promise.resolve({
      ok: true,
      arrayBuffer: () => url === arcade && delayedBass ? delayedBass : Promise.resolve(url),
    }), setTimeout, console,
  });
  vm.runInContext(code + '\nthis.soundtrackAPI = soundtrack;', ctx);
  return { ctx, api: ctx.soundtrackAPI, sources, media, gains, oscillators, listeners };
}

test('Bass has its own looping track, the lobby keeps lounge music', async () => {
  const { ctx, api, sources, gains, listeners } = setup();
  api.play();
  await flush();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].buffer, lounge);
  assert.equal(sources[0].loop, true);

  ctx.game = { id: 'bass' };
  api.sync();
  await flush();
  assert.equal(sources.length, 2);
  assert.equal(sources[0].stopped, true);
  assert.equal(sources[1].buffer, arcade);
  assert.equal(sources[1].loop, true);
  api.sync();
  await flush();
  assert.equal(sources.length, 2, 'same scene must not create duplicate loops');

  ctx.profile.music = false;
  api.sync();
  assert.equal(gains[1].gain.value, 0);
  ctx.profile.music = true;
  api.sync();
  assert.equal(gains[1].gain.value, 0.3);
  ctx.document.hidden = true;
  listeners.visibilitychange();
  assert.equal(gains[1].gain.value, 0);
  ctx.document.hidden = false;
  listeners.visibilitychange();
  assert.equal(gains[1].gain.value, 0.3);

  ctx.game = null;
  api.sync();
  await flush();
  assert.equal(sources[1].stopped, true);
  assert.equal(sources[2].buffer, lounge);
  assert.equal(gains[1].gain.value, 0.24);
});

test('a stale Bass fetch cannot start after leaving the table', async () => {
  let resolveBass;
  const delayedBass = new Promise((resolve) => { resolveBass = resolve; });
  const { ctx, api, sources } = setup({ delayedBass });
  api.play();
  await flush();
  ctx.game = { id: 'bass' };
  api.sync();
  await flush();
  ctx.game = { id: 'poker' };
  api.sync();
  await flush();
  resolveBass(arcade);
  await flush();
  assert.equal(sources.some((s) => s.buffer === arcade), false);
  assert.equal(sources.at(-1).buffer, 'assets/audio/poker-theme.mp3');
});

test('local and no-WebAudio fallback switch music and respect mute', () => {
  for (const options of [{ local: true }, { webAudio: false }]) {
    const { ctx, api, media } = setup(options);
    api.play();
    assert.equal(media[0].url, lounge);
    assert.equal(media[0].paused, false);
    ctx.game = { id: 'bass' };
    api.sync();
    assert.equal(media[0].paused, true);
    assert.equal(media[1].url, arcade);
    assert.equal(media[1].loop, true);
    ctx.profile.sound = false;
    api.sync();
    assert.equal(media[1].paused, true);
    ctx.profile.sound = true;
    api.sync();
    assert.equal(media[1].paused, false);
    ctx.game = null;
    api.sync();
    assert.equal(media[1].paused, true);
    assert.equal(media[2].url, lounge);
  }
});

test('cabinet effects have separate oscillator voices and obey sound settings and game scope', async () => {
  const { ctx, api, oscillators, gains } = setup();
  ctx.game = { id: 'bass' };
  api.play();
  await flush();
  ctx.profile.effects = true;
  api.sync();
  assert.equal(gains[2].gain.value, 1);
  const events = ['bass-key','bass-start','bass-tick','bass-tick-slow','bass-stop','bass-extra','bass-win','bass-loss','bass-even','bass-pay'];
  for (const event of events) {
    const before = oscillators.length;
    api.play(event);
    assert.ok(oscillators.length > before, event + ' must produce audio');
  }
  assert.ok(oscillators.some(osc => osc.type === 'square'));
  assert.ok(oscillators.some(osc => osc.type === 'triangle'));
  const count = oscillators.length;
  ctx.profile.effects = false;
  api.sync();
  api.play('bass-win');
  assert.equal(oscillators.length, count);
  ctx.profile.effects = true;
  ctx.game = { id: 'poker' };
  api.sync();
  assert.equal(gains[2].gain.value, 0);
  api.play('bass-key');
  assert.equal(oscillators.length, count, 'cabinet sounds must remain in Bass');
});

test('Horse cabinet effects are scoped to racing and respect mute', async () => {
  const {ctx,api,gains,oscillators} = setup();
  ctx.game = {id:'duangua'};
  ctx.profile.effects = true;
  api.play('horse-count');
  api.play('horse-start');
  api.play('horse-hoof');
  assert.ok(oscillators.length >= 4);
  assert.equal(gains[3].gain.value,1);
  const before=oscillators.length;
  ctx.game = {id:'bass'}; api.sync();
  api.play('horse-finish');
  assert.equal(oscillators.length,before);
  assert.equal(gains[3].gain.value,0);
  ctx.game = {id:'duangua'}; ctx.profile.effects=false; api.sync();
  api.play('horse-key');
  assert.equal(oscillators.length,before);
  await flush();
});

test('Turbo Derby plays its own looping music and returns to the correct scene', async () => {
  const {ctx,api,sources,gains} = setup();
  ctx.game = {id:'duangua'};
  api.play();
  await flush();
  assert.equal(sources[0].buffer,'assets/audio/horse-arcade.mp3');
  assert.equal(sources[0].loop,true);
  assert.equal(gains[1].gain.value,0.25);
  api.sync(); await flush();
  assert.equal(sources.length,1);
  ctx.game={id:'bass'};api.sync();await flush();
  assert.equal(sources[0].stopped,true);
  assert.equal(sources[1].buffer,arcade);
  ctx.game=null;api.sync();await flush();
  assert.equal(sources[1].stopped,true);
  assert.equal(sources[2].buffer,lounge);
});

test('Turbo Derby music works in the no-WebAudio fallback', async () => {
  const {ctx,api,media}=setup({webAudio:false});
  ctx.game={id:'duangua'};
  api.play(); await flush();
  assert.equal(media[0].url,'assets/audio/horse-arcade.mp3');
  assert.equal(media[0].loop,true);
  ctx.profile.music=false; api.sync();
  assert.equal(media[0].paused,true);
  ctx.profile.music=true;ctx.game=null;api.sync();
  assert.equal(media[0].paused,true);
  assert.equal(media[1].url,lounge);
});

test('Each remaining table has its own action and result sounds, isolated from lobby and arcade games', async () => {
  const {ctx,api,gains,oscillators,sources} = setup();
  ctx.profile.effects=true;
  const cues = {xidach:'table-hit',poker:'table-confirm',tienlen:'select',taixiu:'roll',baucua:'roll'};
  for(const [id,cue] of Object.entries(cues)){
    ctx.game={id};api.sync();
    const before=oscillators.length, noise=sources.length;
    api.play(cue);api.play('win');
    assert.ok(oscillators.length>before,id);
    assert.ok(sources.length>noise,id);
    assert.equal(gains[4].gain.value,1);
  }
  const before=oscillators.length;
  ctx.profile.effects=false;api.sync();api.play('roll');
  assert.equal(oscillators.length,before);
  ctx.profile.effects=true;ctx.game=null;api.sync();
  assert.equal(gains[4].gain.value,0);
  ctx.game={id:'bass'};api.sync();
  assert.equal(gains[4].gain.value,0);
  await flush();
});

test('All five existing tables use distinct looping soundtracks and switching does not stack tracks',async()=>{
  const {ctx,api,sources}=setup();
  api.play();await flush();
  for(const id of ['poker','tienlen','xidach','taixiu','baucua']){
    ctx.game={id};api.sync();await flush();
    assert.equal(sources.at(-1).buffer,'assets/audio/'+id+'-theme.mp3');
    assert.equal(sources.at(-1).loop,true);
    assert.equal(sources.at(-2).stopped,true);
    const count=sources.length;api.sync();await flush();assert.equal(sources.length,count);
  }
  ctx.game=null;api.sync();await flush();assert.equal(sources.at(-1).buffer,lounge);
});
test('Practice tables also have independent looping themes',async()=>{
  const {ctx,api,media}=setup({webAudio:false});
  const map={sam:'sam',bala:'bala',catte:'catte',maubinh:'maubinh',phom:'phom'};
  for(const [id,track] of Object.entries(map)){
    ctx.game={id};api.play();api.sync();
    assert.equal(media.at(-1).url,'assets/audio/'+track+'-theme.mp3');
  }
});

test('Payout plays layered chip and coin foley, respecting effect preference',async()=>{
  const {ctx,api,sources}=setup();ctx.game={id:'tienlen'};ctx.profile.effects=true;
  api.play('collect');await flush();
  assert.equal(sources.filter(x=>x.buffer==='assets/audio/chips.wav').length,4);
  assert.equal(sources.filter(x=>x.buffer==='assets/audio/coins.wav').length,1);
  const before=sources.length;ctx.profile.effects=false;api.play('collect');await flush();
  assert.equal(sources.length,before);
});

test('distinct Tiến Lên chop cues synthesize stronger impacts and respect the effects switch',()=>{
  const {ctx,api,oscillators}= setup();
  ctx.game={id:'tienlen'};ctx.profile.effects=true;
  api.play('tien-chop-1');const small=oscillators.length;
  assert.ok(small>=2);
  api.play('tien-chop-5');assert.ok(oscillators.length-small>small);
  const before=oscillators.length;ctx.profile.effects=false;api.play('tien-chop-4');assert.equal(oscillators.length,before);
  ctx.profile.effects=true;ctx.game={id:'bala'};api.play('tien-chop-4');assert.equal(oscillators.length,before);
});

test('Sâm declaration, failure and chop cues use the table bus and respect mute',()=>{
  const {ctx,api,oscillators}=setup();ctx.game={id:'sam'};ctx.profile.effects=true;
  api.play('sam-report');assert.equal(oscillators.length,2);
  api.play('tien-chop-3');assert.ok(oscillators.length>=5);
  const count=oscillators.length;api.play('sam-report-fail');assert.ok(oscillators.length>count);
  const muted=oscillators.length;ctx.profile.effects=false;api.play('sam-report-win');assert.equal(oscillators.length,muted);
});
