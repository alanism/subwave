'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Lock, Unlock, Download, RotateCcw, Play, CircleStop } from 'lucide-react';
import {
  applyProposal,
  checkRequest,
  setSteady,
  clock,
  loadMix,
  parseRequest,
  planMix,
  revise,
  fadeOptions as choices,
  type Song,
  type Mix,
  type Analysis,
  type Style,
  type SetList,
  type Proposal,
} from './mix';
import { useTrackAnalysis } from '../queries';
import css from './MixBoard.module.css';

async function checked(response: Response) {
  if (!response.ok)
    throw new Error(
      (await response.json().catch(() => null))?.error || 'The local audio service is unavailable.',
    );
  return response;
}
function message(e: unknown) {
  return e instanceof Error ? e.message : 'Unable to finish this action.';
}

export function useMix(
  initial: Mix | undefined,
  library: Song[],
  loadPair: (songs: Song[]) => void,
  silence: () => void,
  level: number,
) {
  const [mix, setMix] = useState(initial);
  const [previous, setPrevious] = useState<Mix>();
  const [analysis, setAnalysis] = useState<Record<string, Analysis>>({});
  const [job, setJob] = useState('');
  const [info, setInfo] = useState('');
  const [file, setFile] = useState('');
  const [preview, setPreview] = useState<number>();
  const [question, setQuestion] = useState('');
  const [model, setModel] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const task = useRef<AbortController | null>(null);
  const [seconds, elapsed] = useState(0);
  const signature = mix?.ids.join(',') || '';
  const { songs, missing, known, analyzed, plan, reason } = useMemo(() => {
    const songs = (mix?.ids || [])
      .map(id => library.find(row => row.id === id))
      .filter((v): v is Song => !!v);
    const missing = songs.length !== (mix?.ids.length || 0);
    const known = songs.filter(s => !!analysis[s.id]).length;
    const analyzed = songs.map(s => analysis[s.id]!);
    let plan: ReturnType<typeof planMix> | undefined,
      reason = '';
    if (mix && !missing && songs.length === known) {
      try {
        plan = planMix(songs, analyzed, mix.joins);
      } catch (e) {
        reason = message(e);
      }
    }
    return { songs, missing, known, analyzed, plan, reason };
  }, [mix, library, analysis]);
  // Decode one grid at a time to leave room for the manual decks and sampler.
  const pendingId = missing ? '' : songs.find(song => !analysis[song.id])?.id || '';
  const { data: grid, error: analysisError, refetch } = useTrackAnalysis(pendingId);
  const failure = analysisError ? message(analysisError) : '';
  useEffect(() => {
    if (pendingId && grid) setAnalysis(prev => ({ ...prev, [pendingId]: grid }));
  }, [pendingId, grid]);
  useEffect(() => {
    if (audio.current) audio.current.volume = level;
  }, [level]);
  useEffect(() => {
    if (!job) return;
    elapsed(0);
    const timer = setInterval(() => elapsed(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [job]);
  const cancel = useCallback(() => {
    task.current?.abort();
    task.current = null;
    if (audio.current) {
      audio.current.pause();
      URL.revokeObjectURL(audio.current.src);
      audio.current = null;
    }
    setJob('');
    setPreview(undefined);
  }, []);
  useEffect(() => cancel, [cancel]);
  function commit(next: Mix, undo = false) {
    cancel();
    setInfo('');
    setFile('');
    if (next.ids.join(',') !== signature) {
      const ordered = next.ids.map(id => library.find(s => s.id === id));
      if (ordered.some(s => !s)) throw new Error('A track is missing. Refresh Library.');
      loadPair(ordered as Song[]);
    }
    setPrevious(undo ? undefined : mix);
    setMix(next);
  }
  function open(set: SetList) {
    const next = loadMix(set);
    const items = next.ids.map(id => library.find(s => s.id === id));
    if (items.some(s => !s)) throw new Error('Refresh Library to restore missing songs.');
    if (signature === next.ids.join(',')) loadPair(items as Song[]);
    commit(next);
    setQuestion('');
  }
  function edit(index: number, style?: Style, locked?: boolean) {
    if (!mix) throw new Error('Open a mix first.');
    commit(revise(mix, { transition: index + 1, style, locked }));
  }
  function start(index?: number) {
    if (!plan || !mix) throw new Error('Wait for a playable plan.');
    if (index !== undefined && !plan.transitions[index]) throw new Error('Choose a transition.');
    if (task.current) throw new Error('Mix already processing.');
    if (index === undefined && file) throw new Error('This version was already rendered.');
    cancel();
    silence();
    const op = new AbortController();
    task.current = op;
    setJob(index === undefined ? 'Rendering and checking MP3' : 'Preparing blend ' + (index + 1));
    setInfo('');
    void (async () => {
      const response = await checked(
        await fetch('/api/local/mix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tracks: plan.tracks, preview: index }),
          signal: op.signal,
        }),
      );
      if (index === undefined) {
        const result = await response.json();
        if (!op.signal.aborted) setFile(result.folder + '/' + result.filename);
      } else {
        const mp3 = await response.blob();
        if (op.signal.aborted) return;
        const player = new Audio(URL.createObjectURL(mp3));
        audio.current = player;
        player.volume = level;
        player.onended = () => {
          if (audio.current === player) cancel();
        };
        await player.play();
        if (!op.signal.aborted) setPreview(index);
      }
    })()
      .catch(e => {
        if (!op.signal.aborted) {
          cancel();
          setInfo(message(e));
        }
      })
      .finally(() => {
        if (task.current === op) {
          task.current = null;
          setJob('');
        }
      });
  }
  function command(action: string, args: Record<string, unknown>) {
    if (!mix || args.revision !== mix.revision)
      throw new Error('Mix changed. Read status before trying again.');
    if (job) throw new Error('Wait for the current operation or stop it first.');
    const idx = Number(args.transition) - 1;
    if (action === 'mix-edit') edit(idx, args.style as Style, args.locked as boolean);
    else if (action === 'mix-preview') start(idx);
    else if (action === 'mix-render') start();
    else throw new Error('Unsupported mix action.');
  }
  async function ask() {
    if (!mix || !question.trim() || !plan || job) return;
    cancel();
    const op = new AbortController();
    task.current = op;
    try {
      let props: Proposal;
      if (model) {
        checkRequest(question);
        setJob('Asking the local model');
        if (!window.desktopPlayer?.mixAdvice)
          throw new Error('Model connection unavailable. Use local commands.');
        props = (await window.desktopPlayer.mixAdvice(
          question,
          songs.map(s => s.title),
        )) as Proposal;
      } else props = parseRequest(question, songs);
      if (op.signal.aborted) return;
      commit(applyProposal(mix, props, analyzed));
      setInfo('Draft updated. Review the order and preview the changes.');
      setQuestion('');
    } catch (e) {
      if (!op.signal.aborted) setInfo(message(e));
    } finally {
      if (task.current === op) {
        task.current = null;
        setJob('');
      }
    }
  }
  function status() {
    return {
      name: mix?.name,
      revision: mix?.revision,
      ids: mix?.ids,
      joins: mix?.joins,
      ready: !!plan,
      transitions: plan?.transitions,
      seconds: plan?.seconds,
      job,
      preview: preview === undefined ? null : preview + 1,
      playing: !!audio.current && !audio.current.paused,
      file,
      notice: failure || reason || info,
    };
  }
  return {
    mix,
    open,
    command,
    cancel,
    status,
    plan,
    songs,
    analyzed,
    preview,
    info,
    known,
    job,
    seconds,
    file,
    edit,
    steady: (on: boolean, index?: number) => {
      if (mix) commit(setSteady(mix, on, index));
    },
    start,
    ask,
    question,
    setQuestion,
    model,
    setModel,
    problem: missing
      ? 'Track missing. Refresh Library or choose another playlist.'
      : failure || reason,
    retry: () => {
      if (pendingId) void refetch();
    },
    undo: previous ? () => commit({ ...previous, revision: crypto.randomUUID() }, true) : undefined,
    advance: () => {
      if (mix) setMix({ ...mix, next: mix.next + 1 });
    },
  };
}

function signed(value: number) {
  return (value >= 0.05 ? '+' : '') + (Math.abs(value) < 0.05 ? '0.0' : value.toFixed(1));
}

type Review = NonNullable<ReturnType<typeof planMix>['transitions'][number]['review']>;
function reviewNote(r: Review) {
  const level =
    r.change === null
      ? 'Level unknown'
      : 'Est. ' +
        (r.applied && r.original !== null ? signed(r.original) + ' → ' : '') +
        signed(r.change) +
        ' LU';
  return [
    r.weakExit && !r.applied && 'Weak outgoing beat',
    r.weakEntry && 'Weak incoming beat',
    r.offBar && !r.applied ? 'Starts on grid beat ' + (r.offBar + 1) : '',
    r.applied && !r.reliable && 'Check beat alignment',
    level,
  ]
    .filter(Boolean)
    .join(' · ');
}
function adjustment(r: Review) {
  return [
    r.trim ? r.trim.toFixed(1) + 's earlier' : '',
    r.introDb ? signed(r.introDb) + ' dB intro' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function MixBoard({
  state: b,
  lists,
  manual,
}: {
  state: ReturnType<typeof useMix>;
  lists: SetList[];
  manual: () => void;
}) {
  const [error, fail] = useState('');
  const { mix, plan, job } = b;
  const [filter, setFilter] = useState(false);
  const transitions = plan?.transitions ?? [];
  const flagged = transitions.filter(t => t.review?.flagged).length;
  const filtered = filter && flagged > 0;
  const adjustable = transitions.some(
    (t, i) => t.review && !mix?.joins[i]?.locked && !t.review.applied && !!adjustment(t.review),
  );
  const totalTrim = transitions.reduce(
    (sum, t, i) =>
      sum + (t.review && !t.review.applied && !mix?.joins[i]?.locked ? t.review.trim : 0),
    0,
  );
  const adjusted = transitions.some((t, i) => t.review?.applied && !mix?.joins[i]?.locked);
  const active = !!job || b.preview !== undefined;
  function act(fn: () => void) {
    try {
      fail('');
      fn();
    } catch (e) {
      fail(message(e));
    }
  }
  return (
    <div className={css.board}>
      <div className={css.head}>
        <div>
          <p>STUDIO / AUTO MIX</p>
          <h2>{mix?.name || 'Build a set'}</h2>
        </div>
        <select
          aria-label="Load playlist into Auto Mix"
          disabled={!!job}
          value=""
          onChange={e => {
            const list = lists[Number(e.target.value)];
            if (list)
              act(() => {
                setFilter(false);
                b.open(list);
              });
          }}
        >
          <option disabled value="">
            Load playlist…
          </option>
          {lists.map((l, i) => (
            <option key={i} value={i}>
              {l.name} · {l.trackIds.length} tracks
            </option>
          ))}
        </select>
        {mix && (
          <button type="button" onClick={manual}>
            Mix it myself
          </button>
        )}
      </div>
      {!mix && (
        <p>
          Create an ordered playlist of 2 to 16 songs in Library, then choose it here. Preview each
          transition or take over on the decks.
        </p>
      )}
      {mix && (
        <>
          <div className={css.summary}>
            <strong>{mix.ids.length} tracks</strong>
            <span>
              {plan
                ? clock(plan.seconds) + ' total'
                : b.known + ' / ' + mix.ids.length + ' analyzed'}
            </span>
            <span>{plan?.bpm ? plan.bpm + ' BPM target' : 'Simple fades'}</span>
            <span>MP3 · 256 kbps</span>
          </div>
          <form
            onSubmit={e => {
              e.preventDefault();
              fail('');
              void b.ask();
            }}
          >
            <label>
              Ask Subwave
              <input
                aria-label="Mix request"
                maxLength={400}
                placeholder="Shorten transition 3, or try rising tempo"
                value={b.question}
                onChange={e => b.setQuestion(e.target.value)}
              />
            </label>
            <select
              aria-label="Request interpreter"
              value={b.model ? 'model' : 'local'}
              onChange={e => b.setModel(e.target.value === 'model')}
            >
              <option value="local">Local commands</option>
              <option value="model">AI connection</option>
            </select>
            <button disabled={!plan || !!job || !b.question.trim()}>Apply</button>
            <button type="button" disabled={!b.undo || !!job} onClick={() => act(b.undo!)}>
              <RotateCcw size={15} /> Undo
            </button>
          </form>
          {b.info && (
            <div role="status" className={css.message}>
              {b.info}
            </div>
          )}
          {b.model && (
            <p>
              The configured model receives this prompt and song titles only. Review edits before
              exporting.
            </p>
          )}
          {plan && (
            <div className={css.review}>
              <strong role="status">
                {flagged ? flagged + ' to review' : 'No blends flagged'}
              </strong>
              <span>A positive LU change means a louder entry. Earlier cues shorten the set.</span>
              {flagged > 0 && (
                <button type="button" aria-pressed={filtered} onClick={() => setFilter(!filtered)}>
                  {filtered ? 'Show all tracks' : 'Review flagged'}
                </button>
              )}
              {(adjustable || adjusted) && (
                <button
                  type="button"
                  disabled={!!job}
                  onClick={() =>
                    act(() => {
                      setFilter(false);
                      b.steady(adjustable);
                    })
                  }
                >
                  {adjustable
                    ? 'Apply unlocked fixes' + (totalTrim ? ' · −' + clock(totalTrim) : '')
                    : 'Restore unlocked blends'}
                </button>
              )}
            </div>
          )}
          <div className={css.list}>
            {b.songs.map((song, i) => {
              const t = plan?.transitions[i - 1],
                join = mix.joins[i - 1],
                data = b.analyzed[i],
                r = t?.review;
              if (filtered && !r?.flagged) return null;
              return (
                <div key={song.id} className={css.row} data-active={i > 0 && b.preview === i - 1}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    {filtered && <small>From {b.songs[i - 1]?.title}</small>}
                    <h3 title={song.title}>{song.title}</h3>
                    <small>
                      {data
                        ? data.grid
                          ? data.grid.bpm + ' BPM' + (data.later ? ' · later scan' : '')
                          : 'No steady beat'
                        : 'Analyzing…'}
                      {t ? ' · enters ' + clock(t.time) : ''}
                    </small>
                  </div>
                  {i === 0 ? (
                    <span className={css.first}>Opening track</span>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={'Preview transition ' + i}
                        disabled={!plan || !!job}
                        onClick={() =>
                          act(() => (b.preview === i - 1 ? b.cancel() : b.start(i - 1)))
                        }
                      >
                        {b.preview === i - 1 ? <CircleStop size={17} /> : <Headphones size={17} />}{' '}
                        {t
                          ? (t.matched ? t.bars + ' bars' : 'Fade') +
                            ' · ' +
                            t.seconds.toFixed(1) +
                            's'
                          : 'Blend ' + i}
                      </button>
                      <select
                        aria-label={'Transition ' + i}
                        disabled={!!job || join?.locked}
                        value={join?.style}
                        onChange={e => act(() => b.edit(i - 1, e.target.value as Style))}
                      >
                        {choices.map(name => (
                          <option key={name} value={name}>
                            {name === 'fade'
                              ? 'Simple fade'
                              : name[0]!.toUpperCase() + name.slice(1)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!!job}
                        aria-label={(join?.locked ? 'Unlock' : 'Lock') + ' transition ' + i}
                        onClick={() => act(() => b.edit(i - 1, undefined, !join?.locked))}
                      >
                        {join?.locked ? <Lock size={16} /> : <Unlock size={16} />}
                      </button>
                    </>
                  )}
                  {r && (r.flagged || r.applied) && (
                    <div className={css.note} data-flag={r.flagged}>
                      <span>
                        {reviewNote(r)}
                        {r.applied && ' · Applied ' + adjustment(r)}
                      </span>
                      {adjustment(r) && (
                        <button
                          type="button"
                          disabled={!!job || join?.locked}
                          aria-label={
                            (r.applied ? 'Restore' : 'Adjust') +
                            ' transition ' +
                            i +
                            ' · ' +
                            adjustment(r)
                          }
                          onClick={() =>
                            act(() => {
                              setFilter(false);
                              b.steady(!r.applied, i - 1);
                            })
                          }
                        >
                          {r.applied ? 'Restore original' : 'Try · ' + adjustment(r)}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className={css.bottom}>
            {active ? (
              <button type="button" onClick={b.cancel}>
                Stop {job ? 'processing' : 'preview'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!plan}
                onClick={() =>
                  act(() => b.start(filtered ? transitions.findIndex(t => t.review?.flagged) : 0))
                }
              >
                <Play size={15} /> {filtered ? 'First flagged' : 'First blend'}
              </button>
            )}
            <span role="status">
              {job
                ? job + ' · ' + b.seconds + 's'
                : b.preview !== undefined
                  ? 'Previewing blend ' + (b.preview + 1)
                  : b.file
                    ? 'Saved ' + b.file
                    : 'Use the headphones buttons to hear each blend.'}
            </span>
            {b.file ? (
              <button onClick={() => void window.desktopPlayer?.openMusicFolder()}>
                Music folder
              </button>
            ) : (
              <button
                type="button"
                className={css.export}
                disabled={!plan || !!job}
                onClick={() => act(() => b.start())}
              >
                <Download size={17} /> Export plan · MP3 + CUE
              </button>
            )}
          </div>
        </>
      )}
      {(error || b.problem) && (
        <div role="status" className={css.message}>
          {error || b.problem}
          {b.problem && <button onClick={b.retry}>Retry analysis</button>}
        </div>
      )}
    </div>
  );
}
