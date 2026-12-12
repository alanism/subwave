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
import styles from './Studio.module.css';

const guides = {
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
    'Open Sample on a song. Choose seconds for exact duration or bars for a whole number of beats in 4/4. Use Here to mark the playhead. Play loop auditions the cut. Save WAV exports at original speed. Song returns to the track.',
    'Cue stops and rewinds. Shift plus a top pad sets a hot cue. Use Send to pad to replace a lower drum with the current loop. Tap that pad to start or stop it, or turn Shift on and tap to restore the drum.',
  ],
};
const mappings = {
  synth:
    'Play notes from a keyboard and control tone with CC 74. Output sends played and recorded notes.',
  keys: 'Input accepts notes, pitch bend and CC 1 modulation. Output sends notes, pitch bend, modulation and encoder values on CC 20–27.',
  pads: 'Notes 36–51 trigger pads. CC 7 controls volume. Output sends notes, pitch bend, volume, tone and decay.',
  dj: 'Notes 36 and 37 toggle play and cue deck 1. Notes 38 and 39 control deck 2. CC 20 moves the crossfader. CC 21 and 22 adjust channel levels. Notes 40–43 and 44–47 trigger the lower pads on each deck.',
};
const modeIds = Object.keys(modes) as Mode[];
const empty: DesktopTrack[] = [];

export default function Studio({
  tracks = empty,
  initialDownload,
  onCloseAutoFocus,
}: {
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
  const [mode, setMode] = useState<Mode>(initialDownload ? 'dj' : 'synth');
  const [section, setSection] = useState<Section | null>(null);
  const [notice, setNotice] = useState('');
  const [session] = useState(() => createSession(setSection, setNotice));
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
  const [tracksOnDeck, setTracksOnDeck] = useState([
    initialDownload ? 'yt-' + initialDownload.id : '',
    '',
  ]);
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
              aria-pressed={mode === id}
              onClick={() => {
                setMode(id);
                setSection(null);
                if (mode === id) session.focus();
              }}
            >
              {modes[id]}
            </button>
          ))}
        </nav>
        <Dialog.Close className={styles.back}>
          <ArrowLeft aria-hidden size={22} />
          Player
        </Dialog.Close>
      </header>
      <div ref={space} className={styles.space}>
        <div className={styles.rack}>
          {mode === 'dj' && (
            <div className={styles.sources}>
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
              <p>
                Use the arrow keys on a focused knob or fader. Double-click to reset it. Switching
                modes stops the sound and keeps your work. Returning to Player clears this session.
              </p>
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
            type="button"
            aria-expanded={section === 'guide'}
            onClick={() => (section === 'guide' ? closeSection() : setSection('guide'))}
          >
            <Keyboard aria-hidden size={24} />
            Playing guide
          </button>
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
