(() => {
  'use strict';
  const $ = q => document.querySelector(q),
    canvas = $('canvas'),
    c = canvas.getContext('2d', { alpha: false }),
    studio = window.studio;
  const ink = '#f2f2e9',
    dim = '#a5adb1',
    orange = '#ff8151',
    mint = '#6de1cb',
    bg = '#101315',
    panel = '#1b1f22';
  let state = {},
    targets = [],
    timer,
    library = [];
  const clock = t =>
    Math.floor(t / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    String(Math.floor(t % 60)).padStart(2, '0');
  function box(x, y, w, h, color, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function text(v, x, y, size = 16, color = ink, bold = false, align = 'left', width = 1200) {
    c.fillStyle = color;
    c.textAlign = align;
    c.font = (bold ? 'bold ' : '') + size + 'px ' + (bold ? 'Arial, sans-serif' : 'monospace');
    c.fillText(v, x, y, width);
  }
  function arc(x, y, r, a, b, color, w) {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function notice(v) {
    $('#notice').textContent = v;
    clearTimeout(timer);
    timer = setTimeout(() => ($('#notice').textContent = ''), 4000);
  }
  async function command(op, args) {
    try {
      await studio.control(op, args);
      if (op === 'live_clip') notice('Saved the last minute');
      if (op === 'live_mark') notice('Highlight marked');
    } catch (e) {
      notice(e.message);
    }
  }
  function move(action) {
    return command('live_move', { action });
  }
  function button(x, y, w, h, title, fn, color = '#31373b', label = ink) {
    box(x, y, w, h, color, 6);
    text(title, x + w / 2, y + h / 2 + 5, 15, label, true, 'center', w - 10);
    targets.push({ x, y, w, h, fn });
  }
  function deck(d, i) {
    const x = i ? 833 : 32,
      tint = i ? mint : orange,
      deck = i + 1,
      cx = x + 207,
      y = 344;
    box(x, 105, 415, 456, panel, 15);
    box(x + 20, 125, 30, 26, tint, 4);
    text(i ? 'B' : 'A', x + 35, 144, 17, bg, true, 'center');
    text(d.playing ? 'PLAYING' : 'STANDBY', x + 62, 144, 14, d.playing ? tint : dim);
    text(d.bpm.toFixed(1) + ' BPM', x + 393, 144, 17, tint, false, 'right');
    text(d.title, x + 20, 188, 31, ink, true, 'left', 378);
    text(d.artist, x + 21, 214, 17, dim, false, 'left', 370);
    arc(cx, y, 102, 0, 7, '#373e42', 4);
    arc(cx, y, 98, 0, 7, '#0c0d0e', 5);
    for (let j = 12; j < 96; j += 4) arc(cx, y, j, 0, 7, j % 12 ? '#262a2c' : '#303537', 2);
    const angle = d.position * 3.49;
    arc(cx, y, 99, angle, angle + 0.52, tint, 4);
    arc(cx, y, 83, angle + 0.1, angle + 0.13, ink, 23);
    arc(cx, y, 43, 0, 7, tint, 12);
    arc(cx, y, 31, 0, 7, '#141719', 13);
    text(clock(d.position), cx, y + 6, 17, ink, false, 'center');
    const wave = state.wave?.[i] || [];
    for (let j = 0; j < 63; j++) {
      const h = 2 + Math.min(42, Math.abs(wave[j] || 0) * 75);
      box(x + 21 + j * 6, 475 - h / 2, 4, h, d.playing ? tint : '#414a4e', 2);
    }
    button(
      x + 20,
      507,
      104,
      36,
      d.playing ? 'Pause' : 'Play',
      () => move({ op: d.playing ? 'pause' : 'play', deck }),
      d.playing ? tint : '#31373b',
      d.playing ? bg : ink,
    );
    button(x + 132, 507, 82, 36, 'Cue', () => move({ op: 'jump', deck }));
    button(x + 222, 507, 82, 36, 'Sync', () => move({ op: 'sync', deck }));
    button(x + 312, 507, 82, 36, d.loop ? 'Release' : 'Loop 4', () =>
      move({ op: 'loop', deck, beats: d.loop ? 0 : 4 }),
    );
  }
  function draw(s) {
    state = s;
    targets = [];
    box(0, 0, 1280, 720, bg);
    text('SUB/WAVE', 32, 55, 29, ink, true);
    text('LIVE STUDIO', 202, 54, 17, dim);
    text(s.name || 'Live Studio', 640, 55, 25, ink, true, 'center', 470);
    const live = s.phase === 'live';
    text(live ? '● REC' : s.phase.toUpperCase(), 999, 54, 17, live ? '#ff6959' : dim, false, 'right');
    text(clock(s.time || 0) + ' / ' + clock(Math.round(s.duration || 0)), 1248, 55, 20, ink, false, 'right');
    box(32, 82, 1216, 4, '#363c40');
    if (s.duration) {
      box(32, 82, (1216 * (s.time || 0)) / s.duration, 4, orange);
      for (const t of s.starts) box(32 + (t / s.duration) * 1216, 78, 2, 12, ink);
    }
    if (!s.decks || s.phase === 'saved') {
      text(
        s.error || s.title || (s.phase === 'saved' ? 'Performance saved' : 'Two decks. One live take.'),
        640,
        315,
        34,
        ink,
        true,
        'center',
        1100,
      );
      if (s.phase !== 'loading') button(510, 375, 260, 54, 'Prepare a set', prepare, orange, bg);
      else text('PREPARING AUDIO', 640, 385, 16, dim, false, 'center');
      if (s.phase === 'saved') {
        button(510, 445, 260, 48, 'Open recording folder', () => command('folder'));
        if (s.time >= 60) button(510, 512, 260, 48, 'Save last 60s', () => command('live_clip'));
      }
      return;
    }
    s.decks.forEach(deck);
    text('MASTER', 640, 136, 15, dim, false, 'center');
    for (let j = 0; j < 32; j++)
      box(490 + j * 9.5, 151, 7, 17, j < 32 * Math.sqrt(s.peak) ? (j > 27 ? orange : mint) : '#343b3e', 2);
    ['high', 'mid', 'low', 'filter', 'echo', 'reverb'].forEach((band, j) => {
      const y = 201 + j * 46;
      text(band.toUpperCase(), 640, y + 5, 14, dim, false, 'center');
      for (let i = 0; i < 2; i++) {
        const x = i ? 740 : 540,
          v = s.decks[i][band],
          eq = j < 3,
          q = eq ? (36 + 20 * Math.log10(v)) / 42 : v;
        arc(x, y, 18, 2.45, 6.98, '#373e42', 5);
        arc(x, y, 18, 2.45, 2.45 + 4.53 * Math.max(0, q), i ? mint : orange, 5);
        text(eq ? Math.round(20 * Math.log10(v)) : Math.round(v * 100), x, y + 4, 12, ink, false, 'center');
        targets.push({
          drag: true,
          x: x - 22,
          y: y - 22,
          w: 44,
          h: 44,
          fn: (_, f) =>
            move({
              op: eq ? 'eq' : band,
              ...(eq ? { band } : {}),
              deck: i + 1,
              value: eq ? Math.round(6 - f * 42) : 1 - f,
            }),
        });
      }
    });
    text(
      s.transition ? 'BLEND  ' + Math.round(s.transition.progress * 100) + '%' : 'CROSSFADER',
      640,
      486,
      15,
      ink,
      false,
      'center',
    );
    box(489, 518, 302, 5, '#434b50', 2);
    box(478 + 302 * s.cross, 503, 22, 36, ink, 4);
    targets.push({ drag: true, x: 489, y: 496, w: 302, h: 48, fn: f => move({ op: 'cross', value: f }) });
    box(32, 585, 1216, 102, panel, 13);
    ['Synth', 'FM-1', 'MIDI Keys', 'MIDI Pads'].forEach((label, i) => {
      const x = 50 + i * 179,
        mode = ['synth', 'fm1', 'keys', 'pads'][i],
        v = s.rack?.[i] || 0;
      button(
        x,
        597,
        165,
        40,
        label,
        () => window.liveRack.view(window.liveRack.current() === mode ? null : mode),
        window.liveRack.current() === mode ? mint : '#30373b',
        window.liveRack.current() === mode ? bg : ink,
      );
      box(x, 642, 165, 4, '#475056', 2);
      if (v > 0) box(x, 642, 165 * Math.min(1, Math.sqrt(v * 6)), 4, i % 2 ? mint : orange, 2);
    });
    text('PADS', 52, 674, 13, dim);
    ['kick', 'hat', 'clap', 'keys'].forEach((sound, j) => {
      const active = s.pads.includes(sound);
      button(
        110 + j * 94,
        653,
        84,
        27,
        sound.toUpperCase(),
        () => move({ op: 'pad', sound }),
        active ? orange : '#30373b',
        active ? bg : ink,
      );
    });
    text(
      s.clip
        ? 'CLIP SAVED'
        : s.phase === 'saving'
          ? 'FINALIZING'
          : s.phase === 'saved'
            ? 'SAVED'
            : 'MASTER + VIDEO',
      640,
      673,
      15,
      dim,
      false,
      'center',
    );
    button(800, 611, 108, 51, 'Mark', () => command('live_mark', { label: 'Highlight' }));
    button(918, 611, 151, 51, 'Save last 60s', () => command('live_clip'));
    button(
      1079,
      611,
      143,
      51,
      live ? 'Stop & save' : 'New set',
      live ? () => command('live_stop') : prepare,
      live ? '#703c34' : '#33393d',
    );
  }
  studio.onState(s => {
    draw(s);
    if (s.phase === 'live') {
      const bytes = atob(canvas.toDataURL('image/jpeg', 0.89).split(',')[1]);
      const jpg = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) jpg[i] = bytes.charCodeAt(i);
      const r = canvas.getBoundingClientRect();
      studio.frame(
        s.id,
        s.frame / 1764,
        jpg,
        window.liveRack.current()
          ? {
              x: Math.round(r.x),
              y: Math.round(r.y),
              width: Math.floor(r.width),
              height: Math.floor(r.height),
            }
          : null,
      );
    }
  });
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 1280) / r.width, y: ((e.clientY - r.top) * 720) / r.height };
  }
  let drag,
    last = 0;
  function adjust(t, x, y) {
    const norm = v => Math.max(0, Math.min(1, v));
    t.fn(norm((x - t.x) / t.w), norm((y - t.y) / t.h));
  }
  canvas.onpointerdown = e => {
    const { x, y } = point(e);
    const target = targets.find(t => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h);
    if (!target) return;
    if (target.drag) {
      canvas.setPointerCapture(e.pointerId);
      drag = target;
    }
    adjust(target, x, y);
  };
  canvas.onpointermove = e => {
    if (!drag || performance.now() - last < 40) return;
    last = performance.now();
    const { x, y } = point(e);
    adjust(drag, x, y);
  };
  canvas.onpointerup = e => {
    if (!drag) return;
    const { x, y } = point(e);
    adjust(drag, x, y);
    drag = null;
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  function add(track) {
    const row = document.createElement('div'),
      sel = document.createElement('select');
    sel.ariaLabel = 'Track';
    for (const t of library) sel.add(new Option(t.title, t.id));
    sel.onchange = () => delete row.dataset.grid;
    row.append(sel);
    if (track?.trackId) sel.value = track.trackId;
    for (const [label, v] of [
      ['Start', track?.at ?? $('#rows').children.length * 180],
      ['BPM', track?.bpm ?? 120],
      ['Downbeat', track?.offset ?? 0],
      ['Bars', track?.bars ?? 8],
      ['Gain', track?.db ?? -5],
    ]) {
      const n = document.createElement('input');
      n.type = 'number';
      n.step = 'any';
      n.value = v;
      n.ariaLabel = label;
      if (label === 'BPM' || label === 'Downbeat') n.oninput = () => (row.dataset.grid = 'manual');
      row.append(n);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.onclick = () => row.remove();
    row.append(remove);
    $('#rows').append(row);
  }
  let draft;
  async function prepare() {
    draft = null;
    $('#analysis').textContent = '';
    library = await studio.control('library');
    $('#rows').replaceChildren();
    add();
    $('dialog').showModal();
  }
  $('#cancel').onclick = () => $('dialog').close();
  $('#add').onclick = add;
  $('#plan').onclick = async () => {
    const btn = $('#plan');
    btn.disabled = true;
    $('#analysis').textContent = 'Listening for beats, key and phrase boundaries…';
    try {
      const result = await studio.control('live_plan', {
        tracks: Array.from($('#rows').children, row => ({
          trackId: row.firstChild.value,
          ...(row.dataset.grid ? { bpm: +row.children[2].value, downbeat: +row.children[3].value } : {}),
        })),
        duration: +$('input[name=duration]').value,
        curve: $('#curve').value,
      });
      $('#rows').replaceChildren();
      for (const t of result.tracks) {
        add(t);
        if (result.analysis.find(r => r.trackId === t.trackId)?.corrected)
          $('#rows').lastChild.dataset.grid = 'manual';
      }
      draft = result;
      $('#analysis').textContent =
        result.tracks
          .map(t => {
            const r = result.analysis.find(x => x.trackId === t.trackId);
            return (
              t.title.slice(0, 22) + ' · ' + r.key.name + ' · ' + Math.round(r.confidence * 100) + '% grid'
            );
          })
          .join('   /   ') +
        '   •   ' +
        result.joins.filter(j => j.review).length +
        ' transitions to review';
      for (const j of result.joins) {
        const p = document.createElement('div');
        p.textContent =
          clock(j.at) +
          ' · ' +
          j.from.slice(0, 18) +
          ' → ' +
          j.to.slice(0, 18) +
          ' · ' +
          j.section +
          ' · ' +
          Math.round(j.vocalRisk * 100) +
          '% vocal overlap score · ' +
          j.keyDistance +
          ' fifths' +
          (j.review ? ' · Review' : '');
        $('#analysis').append(p);
      }
    } catch (e) {
      $('#analysis').textContent = e.message;
    } finally {
      btn.disabled = false;
    }
  };
  $('form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const tracks = Array.from($('#rows').children, row => {
      const [id, at, bpm, offset, bars, db] = Array.from(row.children, n => n.value);
      return { trackId: id, at: +at, bpm: +bpm, offset: +offset, bars: +bars, db: +db };
    });
    try {
      const backing = $('#backing').checked && draft;
      if (
        backing &&
        (draft.duration !== +f.get('duration') ||
          tracks.length !== draft.tracks.length ||
          tracks.some((t, i) => Object.keys(t).some(k => t[k] !== draft.tracks[i][k])))
      )
        throw Error('Reanalyze the edited set or uncheck instrument accents.');
      await studio.control('live_start', {
        name: f.get('name'),
        duration: +f.get('duration'),
        tracks,
        ...(backing ? { moves: draft.moves, drums: false } : {}),
      });
      $('dialog').close();
    } catch (err) {
      $('#error').textContent = err.message;
    }
  };
  onkeydown = e => {
    if ($('dialog').open || e.repeat) return;
    if (window.liveRack.current()) {
      if (e.key === 'Escape') window.liveRack.view(null);
      return;
    }
    if (state.phase !== 'live') {
      if (e.key === ' ') prepare();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      move({ op: 'pad', sound: 'kick' });
    }
    if (['1', '2', '3', '4'].includes(e.key))
      move({ op: 'pad', sound: ['kick', 'hat', 'clap', 'keys'][Number(e.key) - 1] });
    if (e.key === 'Escape') command('live_stop');
    if (e.key === 'm') command('live_mark', { label: 'Highlight' });
    if (e.key === 's') command('live_clip');
  };
})();
