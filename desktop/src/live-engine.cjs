'use strict';
const rate = 44100,
  block = rate / 25;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const db = x => 10 ** (x / 20);
function deck(track) {
  return {
    track,
    playing: false,
    pos: 0,
    speed: 1,
    cue: 0,
    low: 1,
    mid: 1,
    high: 1,
    filter: 1,
    echo: 0,
    loop: null,
    bass: [0, 0],
    body: [0, 0],
    lp: [0, 0],
    delay: new Float32Array(rate * 2),
    reverb: 0,
    // Four offset stereo combs give the room independent tails.
    room: [1321, 1559, 1871, 2053].map(n => new Float32Array(n * 2)),
  };
}
class LiveEngine {
  constructor(tracks, plan) {
    this.tracks = tracks;
    this.plan = plan;
    this.head = 0;
    this.cross = 0;
    this.decks = [deck(tracks[0]), deck(tracks[1] || tracks[0])];
    this.events = [];
    this.pads = [];
    this.voices = [];
    this.auto = null;
    this.decks[0].pos = (tracks[0].offset || 0) * rate;
    this.schedule({ op: 'play', deck: 1, at: 0 });
    plan.tracks
      .slice(1)
      .forEach((t, i) =>
        this.schedule({ op: 'join', deck: 2 - (i % 2), index: i + 1, at: t.at, bars: t.bars }),
      );
    for (const a of plan.moves) this.schedule(a);
  }
  schedule(a) {
    let frame = a.at == null ? this.head : Math.round(a.at * rate);
    if (a.quantize) {
      if (a.at != null) throw Error('Use either a set time or quantization');
      const ref = this.decks[this.cross < 0.5 ? 0 : 1];
      if (!ref.playing) throw Error('Start the master deck before quantizing');
      const interval = ((rate * 60) / ref.track.bpm) * (a.quantize === 'bar' ? 4 : 1);
      const phase = (ref.pos - (ref.track.offset || 0) * rate) % interval;
      frame += Math.round((interval - ((phase + interval) % interval)) / ref.speed);
    }
    if (frame < this.head || frame >= this.plan.duration * rate)
      throw Error('Choose a future time inside the set');
    if (a.op === 'instrument' && a.instrument === 'pads' && (a.midi < 36 || a.midi > 51))
      throw Error('Pads use notes 36 through 51');
    if (a.trackId && !this.tracks.some(t => t.trackId === a.trackId))
      throw Error('Load a track from this set');
    if (
      a.op === 'sample' &&
      (a.seconds + a.duration) * rate * 2 > this.tracks.find(t => t.trackId === a.trackId).pcm.length
    )
      throw Error('The sample extends beyond the track');
    if (this.events.length >= 2100) throw Error('Performance queue is full');
    this.events.push({ ...a, frame });
    this.events.sort((a, b) => a.frame - b.frame);
    return frame;
  }
  hit(sound, f) {
    if (this.pads.length >= 32) this.pads.shift();
    this.pads.push({ sound, f });
  }
  run(a) {
    const i = (a.deck || 1) - 1,
      d = this.decks[i],
      other = this.decks[1 - i];
    switch (a.op) {
      case 'join': {
        const next = (this.decks[i] = deck(this.tracks[a.index]));
        next.playing = true;
        next.pos = (next.track.offset || 0) * rate;
        const beat = (60 * rate) / next.track.bpm;
        this.auto = {
          start: this.head,
          len: a.bars * 4 * beat,
          to: i,
          beat,
          step: 0,

          target: clamp(next.track.bpm / other.track.bpm, 0.92, 1.08),
        };
        break;
      }
      case 'load':
        this.auto = null;
        this.decks[i] = deck(this.tracks.find(t => t.trackId === a.trackId));
        break;
      case 'play':
        d.playing = true;
        break;
      case 'pause':
        d.playing = false;
        break;
      case 'cue':
        d.cue = a.seconds * rate;
        break;
      case 'jump':
        d.loop = null;
        d.pos = d.cue;
        break;
      case 'seek':
        d.loop = null;
        d.pos = a.seconds * rate;
        break;
      case 'sync':
        d.speed = clamp((other.track.bpm * other.speed) / d.track.bpm, 0.5, 2);
        d.pos = Math.max(
          0,
          d.pos +
            ((((other.pos * other.track.bpm - d.pos * d.track.bpm) / (60 * rate)) % 1) * 60 * rate) /
              d.track.bpm,
        );
        break;
      case 'speed':
        d.speed = a.value;
        break;
      case 'loop':
        d.loop = a.beats ? [d.pos, d.pos + (a.beats * 60 * rate) / d.track.bpm] : null;
        break;
      case 'eq':
        d[a.band] = db(a.value);
        break;
      case 'reverb':
      case 'filter':
      case 'echo':
        d[a.op] = a.value;
        break;
      case 'note':
      case 'sample': {
        if (this.voices.length >= 32) this.voices.shift();
        const track = this.tracks.find(t => t.trackId === a.trackId);
        this.voices.push({
          ...a,
          track,
          offset: Math.round((a.seconds || 0) * rate) * 2,
          frequency: 440 * 2 ** (((a.midi || 69) - 69) / 12),
        });
        if (this.pads.length >= 32) this.pads.shift();
        this.pads.push({ sound: 'keys', f: this.head, indicator: true });
        break;
      }
      case 'pad':
        this.hit(a.sound, this.head);
        break;
      case 'cross':
        this.auto = null;
        this.cross = a.value;
        break;
      case 'fade':
        this.auto = {
          start: this.head,
          len: (a.bars * 240 * rate) / d.track.bpm,
          to: i,
          manual: true,
          initial: this.cross,
        };
        break;
    }
  }
  tick(log) {
    while (this.events[0]?.frame === this.head) {
      const a = this.events.shift();
      this.run(a);
      log(a);
    }
    const a = this.auto;
    if (!a) return;
    const elapsed = this.head - a.start,
      p = elapsed / a.len,
      to = this.decks[a.to],
      from = this.decks[1 - a.to];
    if (a.manual) this.cross = a.initial + (a.to - a.initial) * ease(p);
    else {
      this.cross = Math.abs(1 - a.to - ease((p - 0.09) / 0.81));
      from.speed = a.target;
      from.low = 1 - 0.99 * ease((p - 0.39) / 0.12);
      to.low = 0.01 + 0.99 * ease((p - 0.45) / 0.12);
      if (p < 1 && elapsed >= (a.step * a.beat) / 2) {
        if (this.plan.drums) {
          this.hit(a.step % 2 ? 'hat' : 'kick', this.head);
          if (a.step % 4 === 2) this.hit('clap', this.head);
        }
        a.step++;
      }
    }
    if (p >= 1) {
      if (!a.manual) {
        from.playing = false;
        const next = this.events.find(e => e.op === 'join');
        if (next) this.decks[1 - a.to] = deck(this.tracks[next.index]);
      }
      this.auto = null;
    }
  }
  render(count, log = () => {}, rack) {
    const out = new Float32Array(count * 2);
    const waves = [[], []];
    let peak = 0;
    for (let n = 0; n < count; n++, this.head++) {
      if (this.auto || this.events[0]?.frame === this.head) this.tick(log);
      let l = 0,
        r = 0;
      for (let k = 0; k < 2; k++) {
        const d = this.decks[k];
        if (!d.playing) continue;
        if (d.loop && d.pos >= d.loop[1]) d.pos = d.loop[0] + (d.pos - d.loop[1]);
        const j = Math.floor(d.pos),
          x = d.track.pcm,
          frac = d.pos - j;
        if (j * 2 + 3 >= x.length) {
          d.playing = false;
          continue;
        }
        const gain = d.track.gain * Math.cos(((k - this.cross) * Math.PI) / 2);
        for (let c = 0; c < 2; c++) {
          const b = j * 2 + c,
            v = x[b] + (x[b + 2] - x[b]) * frac;
          const low = (d.bass[c] += 0.022 * (v - d.bass[c])),
            body = (d.body[c] += 0.37 * (v - d.body[c]));
          const eq = low * d.low + (body - low) * d.mid + (v - body) * d.high;
          const f = (d.lp[c] += (0.008 + 0.992 * d.filter * d.filter) * (eq - d.lp[c]));
          const h = (this.head % Math.round((30 * rate) / d.track.bpm)) * 2 + c,
            delay = d.delay[h];
          d.delay[h] = f + delay * 0.34;
          let reflections = 0;
          if (d.reverb > 0) {
            for (const comb of d.room) {
              const index = (this.head * 2 + c) % comb.length;
              reflections += comb[index];
              comb[index] = f + comb[index] * 0.64;
            }
          }
          const y = (f + d.echo * delay + d.reverb * reflections * 0.18) * gain;
          if (c) r += y;
          else {
            l += y;
            if (n % 28 === 0) waves[k].push(v);
          }
        }
        d.pos += d.speed;
      }
      let pad = 0;
      for (let i = this.pads.length - 1; i >= 0; i--) {
        const { sound, f } = this.pads[i],
          t = (this.head - f) / rate;
        if (t > 0.45) {
          this.pads.splice(i, 1);
          continue;
        }
        if (this.pads[i].indicator) continue;
        const noise = Math.sin(33113 * t + 9 * Math.sin(18846 * t) + 11 * Math.sin(24558 * t));
        if (sound === 'kick')
          pad += 0.106 * Math.sin(2 * Math.PI * (51 * t + 1.8 * (1 - Math.exp(-49 * t)))) * Math.exp(-17 * t);
        else if (sound === 'keys')
          pad += 0.043 * (Math.sin(1644 * t) + Math.sin(2072 * t) + Math.sin(2464 * t)) * Math.exp(-10 * t);
        else pad += noise * (sound === 'clap' ? 0.041 * Math.exp(-30 * t) : 0.033 * Math.exp(-64 * t));
      }
      for (let i = this.voices.length - 1; i >= 0; i--) {
        const v = this.voices[i],
          age = this.head - v.frame,
          t = age / rate;
        if (t >= v.duration) {
          this.voices.splice(i, 1);
          continue;
        }
        const env = ease(t / 0.005) * ease((v.duration - t) / Math.min(0.06, v.duration / 4));
        if (v.track) {
          const k = v.offset + age * 2;
          l += (v.track.pcm[k] || 0) * env * v.value * v.track.gain;
          r += (v.track.pcm[k + 1] || 0) * env * v.value * v.track.gain;
        } else {
          const phase = 2 * Math.PI * v.frequency * t;
          const tone =
            v.voice === 'fm'
              ? Math.sin(phase + 2.4 * Math.exp(-6 * t) * Math.sin(phase * 2)) * Math.exp(-2 * t)
              : 0.64 * Math.sin(phase) + 0.28 * Math.sin(phase * 1.005) + 0.08 * Math.sin(phase * 3);
          pad += tone * env * v.velocity * 0.15;
        }
      }
      if (rack) {
        l += rack[n * 2];
        r += rack[n * 2 + 1];
      }
      const gain =
        ease(this.head / (rate * 0.45)) *
        ease((this.plan.duration * rate - this.head) / (rate * this.plan.fadeOut));
      out[n * 2] = 0.91 * Math.tanh(1.16 * (l + pad) * gain);
      out[n * 2 + 1] = 0.91 * Math.tanh(1.16 * (r + pad) * gain);
      peak = Math.max(peak, Math.abs(out[n * 2]), Math.abs(out[n * 2 + 1]));
    }
    this.wave = waves;
    this.peak = peak;
    return out;
  }
  state() {
    return {
      time: this.head / rate,
      cross: this.cross,
      scheduled: this.events.length,
      peak: this.peak,
      wave: this.wave,
      pads: this.pads.filter(p => this.head - p.f < rate * 0.13).map(p => p.sound),
      transition: this.auto
        ? { to: this.auto.to, progress: (this.head - this.auto.start) / this.auto.len }
        : null,
      decks: this.decks.map(d => ({
        title: d.track.title,
        artist: d.track.artist,
        trackId: d.track.trackId,
        playing: d.playing,
        position: d.pos / rate,
        bpm: d.track.bpm * d.speed,
        speed: d.speed,
        low: d.low,
        mid: d.mid,
        high: d.high,
        filter: d.filter,
        echo: d.echo,
        reverb: d.reverb,
        loop: d.loop,
        cue: d.cue / rate,
      })),
    };
  }
}
module.exports = { LiveEngine, rate, block };
