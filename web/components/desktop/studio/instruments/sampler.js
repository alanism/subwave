import { loopWindow } from '../beat-sync';

// The editor sits outside the scaled deck so time fields remain usable at
// the smallest window size. Only the current deck owns a pending cut.
const markup = `
<style>
#sampler[hidden]{display:none}
#sampler{width:min(100%,max(var(--span),1000px));margin:0 auto 14px;font:13px/1.35 "IBM Plex Mono",monospace;color:var(--studio-ink);border:1px solid var(--hairline);background:var(--paper);border-radius:10px;overflow:hidden;box-shadow:0 3px 6px #1013130e}
#sampler .strip-row{display:flex;align-items:center;flex-wrap:wrap;padding:9px 14px;gap:8px 14px}
#sampler .group{display:flex;gap:6px;align-items:center}
#sampler .push{margin-left:auto}
#sampler strong{letter-spacing:.06em;font-weight:600}
#sampler .strip-row:first-child{border-bottom:1px solid var(--hairline)}
#sampler :is(button,input,select){font:inherit;height:32px;color:inherit;background:var(--paper);padding:0 9px;border:1px solid var(--hairline);border-radius:4px;min-height:32px;color-scheme:inherit}
#sampler button:disabled,#sampler select:disabled{opacity:.45;cursor:default}
#sampler button:enabled:hover,#sampler select:enabled:hover{border-color:var(--studio-ink)}
#sampler :is(button,input,select):focus-visible{outline:2px solid #ff672d;outline-offset:1px}
#sampler input{width:95px}
#sampler [aria-pressed=true],#sampler #audition{color:var(--paper);background:var(--studio-ink);border-color:transparent}
#sampler #audition{color:#151718;background:#ff7841;font-weight:600}
#sampler .length{display:flex;align-items:center;gap:0}
#sampler .length button{min-width:43px;border-radius:0;margin-left:-1px}
#sampler .length button:first-child{border-radius:4px 0 0 4px}
#sampler .length button:last-child{border-radius:0 4px 4px 0}
#sampler .scope{background:#101617;color:#e3eeee;display:flex;align-items:center;position:relative;height:48px;overflow:hidden}
#sampler .scope canvas{width:100%;height:100%;display:block}
#sampler #sample-line{display:block;position:absolute;top:0;bottom:0;width:2px;background:#ff7841;pointer-events:none}
#sampler #sample-line[hidden]{display:none}
#sampler #sample-info{margin:0 14px 10px;font-size:12px;overflow-wrap:anywhere}
#sampler #sample-info[data-error=true]{font-weight:600;border-left:3px solid #ff672d;padding-left:10px}
#sampler #sample-placeholder{position:absolute;width:100%;text-align:center;font-size:12px;letter-spacing:.025em;padding:0 6px}
@media(max-height:760px){#sampler .scope{height:32px}#sampler .strip-row{padding-block:4px}#sampler{margin-bottom:7px}#sampler #sample-info{margin-bottom:4px}}
#sampler #sample-close{font-size:18px;border:0;line-height:1}
#sampler #editor-deck::before{display:inline-block;content:"";width:.65em;height:.65em;background:#ff672d;border-radius:50%;margin-right:9px}
@media(max-width:1050px){#sampler .strip-row{padding:7px 9px;gap:6px 10px}#sampler{font-size:12px}#sampler .group{gap:4px}#sampler :is(button,input,select){padding:0 6px}#sampler .length button{min-width:34px}#sampler input{width:82px}#sampler #sample-info{margin:0 9px 7px}}
@media(max-width:700px){#sampler{position:sticky;left:0}#sampler .push{margin-left:0}#sampler #sample-close{margin-left:auto}#sampler #editor-deck{flex-basis:100%}}
</style>
<section id="sampler" hidden aria-label="Loop sampler">
<div class="strip-row">
<strong id="editor-deck"></strong>
<div class="group"><label for="sample-start">Start (s)</label><input type="number" id="sample-start" step="0.01" min="0" value="0"><button id="sample-here" title="Use the current song position">Here</button><button id="sample-snap" aria-pressed="false" title="Start on the nearest beat">Snap</button></div>
<div class="group push"><label for="sample-bpm">BPM</label><input id="sample-bpm" aria-label="Source BPM" type="number" min="64" max="200" step="0.01" placeholder="Manual"><button id="anchor" title="Mark the song position as a beat">Set beat</button></div>
<button id="sample-close" aria-label="Close sampler">×</button>
</div>
<div class="scope"><canvas width="1400" height="88" id="sample-wave" aria-label="Sample waveform"></canvas><i id="sample-line" hidden></i><span id="sample-placeholder"></span></div>
<div class="strip-row">
<div class="group"><select aria-label="Loop unit" id="sample-unit"><option value="seconds">Seconds</option><option value="bars">Bars · 4/4</option></select>
<div id="sample-lengths" class="length">${Array.from({ length: 5 }, () => '<button></button>').join('')}</div></div>
<div class="group"><button id="audition">Play loop</button><button id="return-song">Song</button></div>
<div class="group push"><select aria-label="Send loop to pad" id="assign"><option value="">Send to pad</option><option value="0">1 · Kick</option><option value="1">2 · Snare</option><option value="2">3 · Hat</option><option value="3">4 · Clap</option></select><button id="save-wave">Save loop WAV</button></div>
</div>
<div id="sample-info" role="status"></div></section>`;

export function createSampler(dom, audio, host, changeGrid, assignPad, synced) {
  const $ = id => dom.getElementById(id);
  const fragment = document.createElement('template');
  fragment.innerHTML = markup;
  dom.prepend(fragment.content);
  const box = $('sampler'),
    lengths = [...$('sample-lengths').children];
  let deck = null,
    pending = null,
    message = '',
    fault = false;
  const setMessage = (text, bad = false) => {
    message = text;
    fault = bad;
    update();
  };
  function cancel() {
    pending?.abort();
    pending = null;
  }
  function windowFor(d) {
    const { start, size, bars, snap } = d.settings;
    return loopWindow(start, size, bars, snap, d.grid);
  }
  function update() {
    if (!deck) return;
    const d = deck,
      config = d.settings,
      cut = windowFor(d);
    const options = config.bars ? [1, 2, 4, 8, 16] : [4, 8, 12, 16, 32];
    $('editor-deck').textContent = 'SAMPLER / ' + d.id;
    $('sample-unit').value = config.bars ? 'bars' : 'seconds';
    $('sample-snap').disabled = !d.grid;
    $('sample-snap').setAttribute('aria-pressed', String(config.snap && !!d.grid));
    $('anchor').disabled = !d.grid;
    if (dom.activeElement !== $('sample-bpm')) $('sample-bpm').value = d.grid?.bpm ?? '';
    if (dom.activeElement !== $('sample-start'))
      $('sample-start').value = Number.isFinite(config.start) ? config.start : '';
    lengths.forEach((b, i) => {
      b.textContent = options[i] + (config.bars ? '' : 's');
      b.setAttribute('aria-pressed', String(config.size === options[i]));
      b.onclick = () => edit({ size: options[i] });
    });
    const valid = !!cut && Number.isFinite(config.start) && config.start >= 0 && cut.duration <= 60;
    const ready = valid && d.clip && d.clip.start === cut.start && d.clip.duration === cut.duration;
    $('audition').disabled = !!pending || !valid;
    $('audition').textContent = pending ? 'Cutting…' : ready ? 'Replay' : 'Play loop';
    $('return-song').disabled = !d.looping && !pending;
    $('assign').disabled = $('save-wave').disabled = !ready || !!pending;
    const info = $('sample-info');
    info.dataset.error = String(fault);
    info.textContent =
      message ||
      (!cut
        ? 'Enter the source BPM for bars, or switch to seconds.'
        : !valid
          ? 'Choose a valid start and a loop of up to 60 seconds.'
          : cut.start.toFixed(3) +
            ' → ' +
            (cut.start + cut.duration).toFixed(3) +
            ' s  ·  ' +
            cut.duration.toFixed(3) +
            ' s  ·  ' +
            (ready
              ? '15 ms blend  ·  WAV at original speed'
              : d.looping
                ? 'Press Play loop to replace the current cut'
                : 'Press Play loop to hear this cut'));
    draw(ready ? d.clip : null);
    tick(d);
  }
  function edit(values) {
    cancel();
    Object.assign(deck.settings, values);
    setMessage('');
  }
  function draw(clip) {
    const canvas = $('sample-wave'),
      ctx = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#354446';
    for (let i = 0; i < 32; i++) ctx.fillRect((i * w) / 32, 0, 1, h);
    ctx.fillRect(0, h / 2, w, 1);
    $('sample-placeholder').textContent = clip
      ? ''
      : deck.analyzing
        ? 'Finding the beat…'
        : 'Press Play loop to preview the waveform';
    if (!clip) return;
    const data = clip.buffer.getChannelData(0),
      stride = data.length / w;
    ctx.fillStyle = '#64d3c0';
    for (let x = 0; x < w; x += 3) {
      let peak = 0;
      for (let j = Math.floor(x * stride); j < Math.floor((x + 3) * stride); j += 3)
        peak = Math.max(peak, Math.abs(data[j] || 0));
      const height = Math.max(1, Math.min(h - 6, Math.sqrt(peak) * (h - 6)));
      ctx.fillRect(x, (h - height) / 2, 2, height);
    }
    if (deck.grid) {
      const step = 60 / deck.grid.bpm;
      let first = (deck.grid.offset - clip.start) % step;
      if (first < 0) first += step;
      ctx.fillStyle = '#ff9767';
      for (let t = first; t < clip.duration; t += step)
        ctx.fillRect(Math.round((t * w) / clip.duration), 0, 2, 13);
    }
  }
  function tick(d) {
    if (deck !== d) return;
    const line = $('sample-line');
    line.hidden = !d.looping || $('save-wave').disabled;
    if (!line.hidden) line.style.left = (100 * d.position()) / d.duration() + '%';
  }
  function show(d) {
    cancel();
    deck = d?.media ? d : null;
    box.hidden = !deck;
    if (!deck) return;
    if (!d.settings)
      d.settings = {
        start: +d.position().toFixed(3),
        size: synced() ? 4 : 8,
        bars: synced(),
        snap: synced(),
      };
    setMessage('');
  }
  function refresh(d) {
    if (deck === d) update();
  }
  $('sample-close').onclick = () => show(null);
  $('sample-start').oninput = e => edit({ start: e.target.valueAsNumber });
  $('sample-here').onclick = () => edit({ start: +deck.songTime().toFixed(3) });
  $('sample-snap').onclick = () => edit({ snap: !deck.settings.snap });
  $('sample-unit').onchange = e => {
    const bars = e.target.value === 'bars';
    edit({ bars, size: bars ? 4 : 8, snap: bars });
  };
  $('sample-bpm').onchange = e => {
    const bpm = e.target.valueAsNumber;
    if (!Number.isFinite(bpm) || bpm < 64 || bpm > 200) {
      e.target.value = deck.grid?.bpm ?? '';
      setMessage('Enter a BPM from 64 to 200.', true);
      return;
    }
    cancel();
    changeGrid(deck, { bpm, offset: deck.grid?.offset ?? 0 });
    setMessage('');
  };
  $('anchor').onclick = () => {
    const time = deck.songTime();
    changeGrid(deck, { bpm: deck.grid.bpm, offset: time });
    edit({ start: +time.toFixed(4), snap: true });
  };
  $('audition').onclick = async () => {
    const d = deck,
      cut = windowFor(d);
    if (!cut || pending) return;
    const job = new AbortController();
    pending = job;
    setMessage('');
    try {
      const ctx = audio();
      await ctx.resume();
      if (job.signal.aborted) return;
      if (!d.clip || d.clip.start !== cut.start || d.clip.duration !== cut.duration) {
        const response = await fetch(
          d.url + '/sample?start=' + cut.start + '&duration=' + cut.duration,
          { signal: job.signal },
        );
        if (!response.ok)
          throw new Error((await response.json()).error || 'Could not cut this loop.');
        const bytes = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(bytes.slice(0));
        if (job.signal.aborted || !host.active()) return;
        d.clip = { ...cut, buffer, bytes };
      }
      d.switchSource(true);
    } catch (error) {
      if (!job.signal.aborted) setMessage(error.message, true);
    } finally {
      if (pending === job) {
        pending = null;
        update();
      }
    }
  };
  $('return-song').onclick = () => {
    cancel();
    if (deck.looping) deck.switchSource(false);
    setMessage('');
  };
  $('save-wave').onclick = () => {
    const { clip, title } = deck;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([clip.bytes], { type: 'audio/wav' }));
    link.download =
      (title || 'Subwave').slice(0, 70).replace(/[\\/:*?"<>|]/g, '-') +
      ' - ' +
      clip.start.toFixed(3) +
      's - ' +
      Number(clip.duration.toFixed(3)) +
      's.wav';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  $('assign').onchange = e => {
    if (e.target.value === '') return;
    const index = Number(e.target.value);
    assignPad(deck, index, deck.clip);
    e.target.value = '';
    setMessage(
      'Deck ' +
        deck.id +
        ' · lower pad ' +
        (index + 1) +
        ' now holds this loop. Shift + pad restores the drum.',
    );
  };
  return {
    tick,
    show,
    refresh,
    cancel: () => {
      cancel();
      update();
    },
    interrupt(d) {
      if (deck === d && pending) {
        cancel();
        update();
      }
    },
    replace(d) {
      if (deck === d) show(d);
    },
  };
}
