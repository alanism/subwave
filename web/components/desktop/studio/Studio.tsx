'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Cable, Keyboard, X } from 'lucide-react';
import { usePlayerAudio, usePlayerActions } from '@/components/player/PlayerCore';
import { useThemeSwitcher } from '@/components/ThemeProvider';
import { useAdminAuth } from '@/lib/adminAuth';
import { useYoutubeDownloads } from '@/components/admin/youtube/queries';
import type { DesktopTrack, YoutubeJob } from '@/lib/schemas.generated';
import { createSession, modes, type Mode, type Section } from './session';
import '../../skins/enochian/vendor/fonts.css';
import { loadProject, saveProject, type Controls } from './project';
import { MixBoard, useMix } from './MixBoard';
import type { Song, SetList } from './mix';
import styles from './Studio.module.css';

const guides = {
  fm1: [
    'Press Power on. Play the 27 keys by touch or pointer, or type A W S E D F T G Y H U J K for a chromatic octave. Z and X shift octave. Space presses Play, Shift+Space presses the hardware Record key. Drag or scroll a knob, or use the arrows for SELECT and PRESETS. Comma and period turn ALGORITHM.',
    'Stock FM includes four 32-voice banks. Choose a preset or turn PRESETS. Open DX7 bank replaces bank A in the emulator. Factory A restores its original 32 voices. No firmware or bank data goes to hardware.',
    'Scintilla, FM-1 SID and Dock use a one-time download from GitHub and then work offline. Use their panel controls to save settings. Hold HOME in Dock to choose another module.',
    'Record under Stereo take captures up to one minute from FM-1 alone. Stop take, then Save WAV before leaving Studio or recording another take. You can import the WAV in Library to sample it on a DJ deck.',
  ],
  synth: [
    'Press Sound above the octave display, then play the keys with a pointer or the letters printed on them. Z and X shift the octave. Drag the four knobs vertically to shape the sound.',
    'To capture a phrase, press Record, then Play. Perform your notes and press Stop. Press Play again to hear the take. Loop repeats it. A new take replaces the last one.',
  ],
  keys: [
    'Turn on Sound and hold a key or a chord pad. The letters on the keys also work on your computer keyboard. Pitch springs back to center. Modulation holds its position.',
    'Press Arp, hold a chord and adjust Mode, Rate and Tempo. Latch holds notes until you press All Off. Scale keeps notes in C major.',
  ],
  pads: [
    'Turn on Sound. Play the four rows with 1234, QWER, ASDF and ZXCV. Strike the top of a pad for a louder hit. Trigger plays drums and Piano sustains notes.',
    'Use Auto Set for a starting beat or Sequence to toggle steps. Press Play. To record live hits, choose Trigger and press Record during playback. Switch scenes with the arrow keys on the device.',
  ],
  dj: [
    'Select a library track or use a practice loop on each deck. Press Play on either side. Drag a jog wheel to seek. Hold Shift while dragging to scan the whole track. Adjust EQ and slide the crossfader to mix. Preview solos one deck through the same speakers.',
    'Press Beat Sync on the deck that should follow the other. Play both decks. Press it again to release sync, or double-click the tempo fader to reset speed. If the beat is unclear, open Sample, enter the BPM and use Set beat at a known downbeat.',
    'Open Sample on a song. Choose seconds for exact duration or bars for a whole number of beats in 4/4. Use Here to mark the playhead. Play loop auditions the cut. Save loop WAV exports at original speed. Song returns to the track.',
    'Cue stops and rewinds. Shift plus a top pad sets a hot cue. Use Send to pad to replace a lower drum with the current loop. Tap that pad to start or stop it, or turn Shift on and tap to restore the drum.',
  ],
};
const mappings = {
  fm1: 'MIDI input plays the selected instrument. Notes, velocity, pitch bend and controller messages go to the virtual FM-1. MIDI output sends played notes only. Choose channel 2 for a stock FM-1.',
  synth:
    'Play notes from a keyboard and control tone with CC 74. Output sends played and recorded notes.',
  keys: 'Input accepts notes, pitch bend and CC 1 modulation. Output sends notes, pitch bend, modulation and encoder values on CC 20–27.',
  pads: 'Notes 36–51 trigger pads. CC 7 controls volume. Output sends notes, pitch bend, volume, tone and decay.',
  dj: 'Notes 36 and 37 toggle play and cue deck 1. Notes 38 and 39 control deck 2. CC 20 moves the crossfader. CC 21 and 22 adjust channel levels. Notes 40–43 and 44–47 trigger the lower pads on each deck.',
};
const modeIds = Object.keys(modes) as Mode[];
const empty: DesktopTrack[] = [];

export default function Studio({
  controls: controlsRef,
  lists,
  requestedMix,
  tracks = empty,
  initialDownload,
  onCloseAutoFocus,
}: {
  controls: React.MutableRefObject<Controls | null>;
  lists: SetList[];
  requestedMix: SetList | null;
  tracks?: DesktopTrack[];
  initialDownload?: YoutubeJob | null;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const { volume, muted, tunedIn } = usePlayerAudio();
  const { stop, toggleMute, setVolume } = usePlayerActions();
  const theme = useThemeSwitcher();
  const [finish, setFinish] = useState(() =>
    ['enochian-obsidian', 'classic-dark'].includes(theme?.effectiveId || '') ? 'obsidian' : 'ivory',
  );
  const [draft] = useState(loadProject);
  const [mode, setMode] = useState<Mode>(initialDownload || requestedMix ? 'dj' : draft.mode);
  const [board, showBoard] = useState(!!requestedMix || (!initialDownload && !!draft.board));
  const [saved, setSaved] = useState(draft.unreadable ? 'Draft unavailable' : 'Autosave');
  const currentProject = useRef(draft);
  const last = useRef('');
  const handled = useRef<SetList | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  const [notice, setNotice] = useState('');
  const [session] = useState(() => createSession(setSection, setNotice, draft.devices));
  const mount = useRef<HTMLDivElement>(null),
    space = useRef<HTMLDivElement>(null);
  const { adminFetch } = useAdminAuth();
  const downloads = useYoutubeDownloads(adminFetch, mode === 'dj');
  const songs = (downloads.data?.jobs ?? (initialDownload ? [initialDownload] : []))
    .filter(job => job.filename && ['ready', 'imported'].includes(job.state))
    .map(job => ({
      id: 'yt-' + job.id,
      title: job.video?.title || job.videoId,
      artist: job.video?.artist || 'YouTube',
      duration: job.video?.duration || 0,
    }));
  const [tracksOnDeck, setTracksOnDeck] = useState(() => {
    const stored = draft.devices.dj as { decks?: { id: string }[] } | undefined;
    return [
      initialDownload ? 'yt-' + initialDownload.id : stored?.decks?.[0]?.id || '',
      stored?.decks?.[1]?.id || '',
    ];
  });
  function loadPair(rows: Song[]) {
    session.silence();
    for (const [i, row] of rows.slice(0, 2).entries())
      session.load(i, row.id, row.duration, row.title);
    session.cross(0);
    setTracksOnDeck([rows[0]!.id, rows[1]!.id]);
  }
  const mixer = useMix(
    draft.mix,
    tracks,
    loadPair,
    () => {
      stop();
      session.silence();
    },
    muted ? 0 : volume,
  );
  function takeOver() {
    mixer.cancel();
    showBoard(false);
    setMode('dj');
    setSection(null);
  }
  function stopAll() {
    stop();
    mixer.cancel();
    session.silence();
  }
  function nextSong() {
    if (!mixer.mix) return;
    const song = mixer.songs[mixer.mix.next];
    if (!song) return;
    const state = session.status() as {
      crossfader?: number;
      decks?: { playing: boolean; pending: boolean }[];
    };
    const i = state.crossfader === 0 ? 1 : state.crossfader === 100 ? 0 : -1;
    if (i < 0 || state.decks?.[i]?.playing || state.decks?.[i]?.pending) {
      setSaved('Fade fully and stop the other deck');
      return;
    }
    session.load(i, song.id, song.duration, song.title);
    setTracksOnDeck(ids => ids.map((id, k) => (k === i ? song.id : id)));
    mixer.advance();
  }
  useLayoutEffect(() => {
    controlsRef.current = {
      stop: () => {
        mixer.cancel();
        session.silence();
      },
      status: () => {
        const device = session.status(),
          mix = mixer.status();
        return { ...device, playing: !!device.playing || mix.playing, mix, board };
      },
      command: (action, args) => {
        if (!board) throw new Error('Manual control is active. Open Auto Mix to return control.');
        mixer.command(action, args);
      },
    };
    return () => {
      controlsRef.current = null;
    };
  });
  useLayoutEffect(() => {
    currentProject.current = { ...draft, mode, board, mix: mixer.mix };
  }, [draft, mode, board, mixer.mix]);
  useLayoutEffect(() => {
    const persist = () => {
      if (draft.unreadable) return;
      try {
        const data = JSON.stringify({ ...currentProject.current, devices: session.snapshot() });
        if (data === last.current) return;
        if (!saveProject(data)) throw new Error();
        last.current = data;
        setSaved('Saved');
      } catch {
        setSaved('Could not save');
      }
    };
    const timer = setInterval(persist, 1800);
    window.addEventListener('pagehide', persist);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', persist);
      session.silence();
      persist();
    };
  }, [draft, session]);
  const [access, setAccess] = useState<MIDIAccess | null>(null);
  const [ports, setPorts] = useState<(MIDIInput | MIDIOutput)[]>([]);
  const [port, setPort] = useState<MIDIInput | MIDIOutput | null>(null);
  const [channel, setChannel] = useState(0);
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  const route = port?.type === 'output' && mode === 'dj' ? null : port;
  useLayoutEffect(
    () => () => {
      request.current++;
      session.dispose();
    },
    [session],
  );
  useLayoutEffect(() => session.activate(mode, mount.current!, space.current!), [mode, session]);
  useLayoutEffect(() => {
    session.block(board);
  }, [session, board]);
  useLayoutEffect(() => {
    if (!requestedMix || requestedMix === handled.current) return;
    if (mode !== 'dj') {
      setMode('dj');
      return;
    }
    handled.current = requestedMix;
    showBoard(true);
    setSection(null);
    try {
      mixer.open(requestedMix);
    } catch (error) {
      setSaved(error instanceof Error ? error.message : 'Could not load this playlist.');
    }
  }, [requestedMix, mode, mixer]);
  useLayoutEffect(() => {
    if (!initialDownload) return;
    session.load(
      0,
      'yt-' + initialDownload.id,
      initialDownload.video?.duration || 0,
      initialDownload.video?.title || initialDownload.videoId,
    );
    session.edit(0);
  }, [initialDownload, session]);
  useLayoutEffect(() => session.finish(finish), [finish, session, mode]);
  useLayoutEffect(() => session.volume(muted ? 0 : volume), [muted, volume, mode, session]);
  useLayoutEffect(
    () => session.route(route ? { port: route, channel } : null),
    [route, channel, session],
  );
  useEffect(() => {
    if (!access) return;
    const update = () => {
      const available = [...access.inputs.values(), ...access.outputs.values()].filter(
        p => p.state === 'connected',
      );
      setPorts(available);
      if (port && !available.includes(port)) {
        setPort(null);
        setNotice('Device disconnected. Choose another MIDI port.');
      }
    };
    update();
    access.addEventListener('statechange', update);
    return () => access.removeEventListener('statechange', update);
  }, [access, port]);
  async function connect() {
    if (!navigator.requestMIDIAccess) {
      setNotice('MIDI unavailable. Local sound still works.');
      return;
    }
    const token = ++request.current;
    setPending(true);
    setNotice('');
    try {
      if (window.desktopPlayer?.connectMidi && !(await window.desktopPlayer.connectMidi())) {
        throw new Error('Open Studio in the local player to connect MIDI.');
      }
      if (request.current !== token) return;
      const result = await navigator.requestMIDIAccess({ sysex: false });
      if (result.sysexEnabled) throw new Error('Only channel messages are supported.');
      if (request.current === token) setAccess(result);
    } catch {
      if (request.current === token)
        setNotice('MIDI access unavailable. Check your device and permissions.');
    } finally {
      if (request.current === token) setPending(false);
    }
  }
  function closeSection() {
    setSection(null);
    session.focus();
  }
  const choices = ports.filter(p => mode !== 'dj' || p.type === 'input');
  return (
    <Dialog.Content
      className={styles.studio}
      data-finish={finish}
      aria-describedby={undefined}
      onOpenAutoFocus={event => {
        const active = mount.current
          ?.closest('[role="dialog"]')
          ?.querySelector<HTMLElement>('nav [aria-pressed="true"]');
        if (active) {
          event.preventDefault();
          active.focus();
        }
      }}
      onCloseAutoFocus={onCloseAutoFocus}
      onKeyDown={event => event.stopPropagation()}
      onEscapeKeyDown={event => {
        if (section) {
          event.preventDefault();
          closeSection();
        }
      }}
    >
      <header className={styles.bar}>
        <Dialog.Title className={styles.title}>
          <strong>SUB/WAVE</strong> Studio
        </Dialog.Title>
        <nav aria-label="Studio modes" className={styles.modes}>
          {modeIds.map(id => (
            <button
              key={id}
              type="button"
              aria-pressed={!board && mode === id}
              onClick={() => {
                mixer.cancel();
                showBoard(false);
                setMode(id);
                setSection(null);
                if (mode === id) session.focus();
              }}
            >
              {modes[id]}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={board}
            onClick={() => {
              setMode('dj');
              setSection(null);
              showBoard(true);
            }}
          >
            Auto Mix
          </button>
        </nav>
        <Dialog.Close className={styles.back}>
          <ArrowLeft aria-hidden size={22} />
          Player
        </Dialog.Close>
      </header>
      {board && (
        <div className={styles.boardSpace}>
          <MixBoard state={mixer} lists={lists} manual={takeOver} />
        </div>
      )}
      <div ref={space} className={styles.space} hidden={board}>
        <div className={styles.rack}>
          {mode === 'dj' && (
            <div className={styles.sources} data-studio-sources>
              {mixer.mix && (
                <div className={styles.queue}>
                  <b>{mixer.mix.name}</b>
                  <span>
                    {mixer.mix.next < mixer.mix.ids.length
                      ? 'Next · ' + (mixer.songs[mixer.mix.next]?.title || 'Unavailable')
                      : 'End of queue'}
                  </span>
                  {mixer.mix.next < mixer.mix.ids.length && (
                    <button
                      type="button"
                      title="Fade fully to one side, pause the other deck, then load the next song."
                      onClick={nextSong}
                    >
                      Load next
                    </button>
                  )}
                </div>
              )}
              {[0, 1].map(i => (
                <div className={styles.picker} key={i}>
                  <label>
                    Deck {i + 1}
                    <select
                      aria-label={`Deck ${i + 1} track`}
                      value={tracksOnDeck[i]}
                      onChange={event => {
                        const id = event.target.value;
                        const item = (id.startsWith('yt-') ? songs : tracks).find(t => t.id === id);
                        session.load(i, id, item?.duration || 0, item?.title || 'Practice');
                        setTracksOnDeck(prev =>
                          prev.map((track, index) => (index === i ? id : track)),
                        );
                      }}
                    >
                      {tracksOnDeck[i] &&
                        !songs.some(t => t.id === tracksOnDeck[i]) &&
                        !tracks.some(t => t.id === tracksOnDeck[i]) && (
                          <option disabled value={tracksOnDeck[i]}>
                            Track unavailable
                          </option>
                        )}
                      <option value="">Practice loop · {i ? 128 : 120} BPM</option>
                      {songs.length > 0 && (
                        <optgroup label="Recent YouTube downloads">
                          {songs.map(t => (
                            <option key={t.id} value={t.id}>
                              {t.title} — {t.artist}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {tracks.length > 0 && (
                        <optgroup label="Music library">
                          {tracks.map(t => (
                            <option key={t.id} value={t.id}>
                              {t.title} — {t.artist}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  <button
                    className={styles.sample}
                    type="button"
                    aria-label={'Sample deck ' + (i + 1)}
                    disabled={!tracksOnDeck[i]}
                    title={tracksOnDeck[i] ? 'Cut a loop or edit BPM' : 'Select a song to sample'}
                    onClick={() => session.edit(i)}
                  >
                    Sample
                  </button>
                </div>
              ))}
              {!tracks.length && !songs.length && (
                <span>Load a song in Player → Library or YouTube to sample and mix.</span>
              )}
            </div>
          )}
          <div className={styles.mount} ref={mount} />
        </div>
      </div>
      {section && (
        <aside
          aria-label={section === 'midi' ? 'MIDI connections' : 'Playing guide'}
          className={styles.panel}
        >
          <div className={styles.heading}>
            <h2>{section === 'midi' ? 'MIDI connections' : modes[mode] + ' · Playing guide'}</h2>
            <button type="button" aria-label="Close section" onClick={closeSection}>
              <X size={20} />
            </button>
          </div>
          {section === 'guide' ? (
            <>
              {guides[mode].map(line => (
                <p key={line}>{line}</p>
              ))}
              {mode !== 'fm1' && (
                <p>
                  Use the arrow keys on a focused knob or fader. Double-click to reset it. Switching
                  modes stops the sound and keeps your work. Your local project saves automatically.
                  Reopen Studio to resume with sound off.
                </p>
              )}
            </>
          ) : (
            <>
              <p>{mappings[mode]}</p>
              <div className={styles.connections}>
                {!access ? (
                  <button type="button" disabled={pending} onClick={() => void connect()}>
                    {pending ? 'Connecting…' : 'Connect MIDI'}
                  </button>
                ) : (
                  <>
                    <label>
                      Port
                      <select
                        aria-label="MIDI port"
                        value={route ? choices.indexOf(route) : -1}
                        onChange={e => {
                          setPort(choices[Number(e.target.value)] || null);
                          setNotice('');
                        }}
                      >
                        <option value="-1">None</option>
                        {choices.map((p, i) => (
                          <option value={i} key={p.type + p.id}>
                            {p.type === 'input' ? 'In' : 'Out'} · {p.name || p.id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Channel
                      <select
                        aria-label="MIDI channel"
                        value={channel}
                        onChange={e => setChannel(Number(e.target.value))}
                      >
                        {Array.from({ length: 16 }, (_, i) => (
                          <option key={i} value={i}>
                            {i + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAccess(null);
                        setPort(null);
                        setPorts([]);
                        setNotice('');
                      }}
                    >
                      Disconnect
                    </button>
                  </>
                )}
              </div>
              <p role="status">
                {notice ||
                  (access && !choices.length
                    ? 'No compatible ports found. Local sound still works.'
                    : 'Select one port at a time. Changing ports stops Studio playback.')}
              </p>
            </>
          )}
        </aside>
      )}
      <footer className={styles.bar}>
        <div className={styles.tools}>
          <button
            className={styles.stop}
            type="button"
            title="Stop all audio · Ctrl+Shift+Space"
            onClick={stopAll}
          >
            Stop all
          </button>
          <span className={styles.saved} role="status">
            {saved}
          </span>
          {!board && (
            <button
              type="button"
              aria-expanded={section === 'guide'}
              onClick={() => (section === 'guide' ? closeSection() : setSection('guide'))}
            >
              <Keyboard aria-hidden size={24} />
              Playing guide
            </button>
          )}
          {!board && (
            <button
              type="button"
              aria-expanded={section === 'midi'}
              onClick={() => (section === 'midi' ? closeSection() : setSection('midi'))}
            >
              <Cable aria-hidden size={18} />
              {route
                ? (route.type === 'input' ? 'MIDI In' : 'MIDI Out') + ' · ' + (channel + 1)
                : 'MIDI'}
            </button>
          )}
          {tunedIn && (
            <button type="button" onClick={stop}>
              Stop player
            </button>
          )}
          {(muted || volume === 0) && (
            <button
              type="button"
              onClick={() => {
                if (muted) toggleMute();
                if (volume === 0) setVolume(0.45);
              }}
            >
              Unmute
            </button>
          )}
        </div>
        <div className={styles.finishes} role="group" aria-label="Studio finish">
          {['ivory', 'obsidian'].map(value => (
            <button
              type="button"
              key={value}
              aria-pressed={finish === value}
              onClick={() => {
                setFinish(value);
                session.focus();
              }}
            >
              {value === 'ivory' ? 'Ivory' : 'Obsidian'}
            </button>
          ))}
        </div>
      </footer>
    </Dialog.Content>
  );
}
