# Subwave for Linux

Subwave opens as a local music player with two skins: **Original** (the Classic player) and **Enochian**, using the authored Enochian knobs, slider, receiver power, switches, display, Input Selector and Ivory/Obsidian finishes.

Launching the app starts its local library, YouTube download service and MP3 station automatically. No Docker, station address or login is needed. Choose audio files, search YouTube or paste a video URL, then play a genre station an ordered playlist, or a live internet-radio preset.

## Run a release

On the configured Omarchy computer, open **Subwave** from **Apps**. For a portable release, keep **Start Subwave** beside its versioned AppImage and open **Start Subwave**. The helper uses extract-and-run mode, which works without FUSE. Alternatively, extract the Linux tarball and run `subwave`. Enable execution in your file manager's Permissions tab if needed.

The **Skin** menu switches between **Original** and **Enochian**. Appearance inside the player offers the same two skins and their colour themes. Switching skins keeps the current audio element, playback and volume. Your appearance choices and window size survive restarts.

The **Player** menu opens **Studio**, **Library**, **Genre stations**, **YouTube downloads**, **Internet radio** and **Settings** inside the player. Opening or closing a panel keeps playback running. Closing the last window quits the app and stops its local services.

Desktop 1.10.0 includes **Help → Agent controls (Aya / Hermes)** and a bundled `subwave-agent` helper. The local browser page, JSON commands and stdio MCP share 36 tools for music search, downloads, genre/playlist changes, live-radio discovery/presets, native playback and the mix workflow. See [agent setup and examples](../docs/agents.md).

## Add and play music

**Open audio files** opens the native Linux file chooser. Select up to 50 MP3, FLAC, WAV, M4A, OGG, Opus or AAC files. Subwave prepares playable MP3 copies in its library and preserves your source files. The Library panel lets you choose a destination genre before importing; this does not switch the music currently playing.

**YouTube downloads** accepts song/artist searches and pasted YouTube video URLs. Completed original MP3s stay in **Recent YT downloads**. Clear genre matches can be added automatically; uncertain matches remain available for you to assign. **Save MP3** opens a native save dialog for an additional copy. Search and extraction need an internet connection; completed local music remains available offline.

**Genre stations** select separate music collections. The initial collections are Jazz, House, Rock, Ambient and Local files, alongside **All music**. Add another genre from this panel or copy an existing library track into a genre. Importing into a collection preserves the current playback source.

In **Library**, create a playlist, add tracks, move them up or down, and choose **Play playlist**. It plays in the saved order, then repeats. You can rename a playlist, remove tracks, delete the playlist and restore it from **Deleted playlists**. Removing a playlist or its membership keeps the audio files.

**Internet radio** searches the community Radio Browser directory by name, genre and country. Save a preset or **Tune in**, or enter a direct public stream URL. Saved presets join genres/playlists on the authored receiver dial and use the shared spectrum, volume and mute. Direct MP3/AAC/OGG/FLAC and simple M3U/PLS are supported; adaptive HLS is not. Removing the selected preset stops playback without deleting local music. Presets persist in the profile; broadcasts are streamed, not downloaded.

## Your music and preferences

Subwave uses your system's Music directory, normally:

```text
~/Music/Subwave/
├── Recent YT downloads/
└── Stations/
    ├── Jazz/
    ├── House/
    ├── Rock/
    ├── Ambient/
    └── Local files/
```

New genre collections get their own folders under `Stations`. **Open music folder** opens this location in your file manager.

Playlists, saved radio presets, the selected collection, download records, preferences, Chromium storage and `desktop.log` live in Electron's per-user Subwave application directory, normally `~/.config/Subwave`. Back up both this directory and `~/Music/Subwave` to retain the library and its organization. Download records and completed MP3s survive restarts; an interrupted extraction offers a retry.

## Shortcuts

| Action | Shortcut |
| --- | --- |
| Show player | Ctrl+1 |
| Studio | Ctrl+2 |
| Stop all audio | Ctrl+Shift+Space |
| Open audio files | Ctrl+O |
| Library | Ctrl+L |
| New playlist | Ctrl+N |
| Play / Stop | Ctrl+Space |
| Next track | Ctrl+Right |
| Mute / Unmute | Ctrl+M |
| Genre stations | Ctrl+G |
| YouTube downloads | Ctrl+J |
| Internet radio | Ctrl+I |
| Settings | Ctrl+, |
| Original | Ctrl+Shift+1 |
| Enochian | Ctrl+Shift+2 |
| Cycle skins | S, while the player has focus |
| Quit | Ctrl+Q |

The existing transport shortcuts and Media Session controls remain available. Launch flags `--studio`, `--library`, `--stations`, `--youtube`, `--radio` and `--settings` open those panels directly.

## FM-1 (1.8.0)

[Studio → FM-1](../owners_manual.md#play-the-m-vave-fm-1) runs the bundled emulator and stock bank offline. Optional firmware downloads are restricted to pinned releases, verified on every load and cached under the desktop profile’s `fm1/` directory. Saved sectors are isolated by image digest. See [resource provenance and licenses](assets/fm1/README.md). The local gateway serves the AudioWorklet. The player’s CSP allows WebAssembly compilation for the emulator and its JIT. No additional MIDI permissions are required.

## Live Studio

Open **Player → Live Studio** with **Ctrl+Shift+L**. Click **Prepare a set**, choose library recordings, enter the start times and BPM, and set a duration. The first track starts at zero. Each subsequent start is the beginning of an overlap. Choose the number of four-beat bars to blend. Leave enough material on both decks to cover each overlap. Speed adjustments affect pitch. For automatic timing choose an energy curve and **Analyze & plan**. Subwave measures each local recording, orders the songs and looks for phrase boundaries that fit the duration. Inspect the estimated key, beat confidence and flagged transitions. If the first strong beat falls in the wrong place, edit BPM and downbeat in seconds and analyze again. Editing either pins both values. The section labels and vocal overlap scores are estimates from the stereo mix. Listen to the joins before performing.

**Add instrument accents** uses the analyzed pitches and beat grid for a backing part. Reanalyze after changing the set or uncheck this option for manual timing. During playback click the Synth, FM-1, MIDI Keys or MIDI Pads meter to open its panel. Click **Back to decks** or press Escape to return. All four instruments stay connected when switching panels. The two decks, sampler, effects and instrument buses feed one stereo master.

**Start recording** runs playback and capture together. The session has its own native window and audio process. Browse the receiver, change Studio panels or minimize the window while it plays. Closing the live window hides it during a set. Open it again with the shortcut. Quitting Subwave ends the set and waits for export. Avoid playing unrelated receiver audio through the same speakers. The recording contains only the Live Studio master and stage.

| Action | Control |
| --- | --- |
| Move the mix between decks | Drag the crossfader |
| Adjust EQ, echo, filter or reverb | Drag vertically over the knob |
| Trigger kick, hat, clap or keys | Pads or keys 1–4 |
| Mark a moment | M |
| Export the last complete minute | S |
| Finish the recording | Escape or Stop & save |

The app stores each take in a new folder under `Music/Subwave/Performances`. It captures the live stage at 1280 × 720, 25 fps. The recorder groups 1,764 stereo samples at 44.1 kHz with each displayed frame. The journal stores the actual sample positions and deck states. Monitor volume is independent of the master. Keep the app open while the final MP4 is encoded. The recording folder also contains a 24-bit WAV, MP3, plan, journal and frame index. Raw MJPEG and floating-point audio remain available for clip export and recovery. Allow about 240 MB of free space per minute. Live Studio uses the Linux PulseAudio client `pacat` (including PipeWire's PulseAudio compatibility service) and FFmpeg with libx264 and AAC.

Recordings show the deck stage and any instrument panel opened inside Live Studio. The separate practice window, microphone and unrelated desktop audio stay outside the recording.

## Auto Mix and Studio projects (1.8.2)

Choose **Mix this playlist** on a library playlist or review a public playlist link under YouTube. The [Studio guide](../owners_manual.md#build-a-mix-from-a-playlist) covers transition previews, locks, manual takeover and export. Studio saves one draft as `studio-project.json` in the desktop profile. Keep the source files available. Playback and MIDI connections stay off when the project reopens.

**Review flagged** shows the transitions worth hearing first. Auto Mix compares nine seconds on either side of each overlap, checks for attacks on both beat grids and counts groups of four from the grid origin. The estimated change in loudness units (LU) is positive when the incoming track is louder. A grid can start on a pickup. Listen to confirm the actual musical downbeat.

**Try** applies the indicated earlier cue or intro gain to a single blend. **Apply unlocked fixes** changes all eligible blends. Check the new total, preview with the headphones, then use **Restore**, **Undo** or the lock as needed. A cue can skip up to 90 seconds of an outro. Intro adjustments stay within ±3 dB, hold for nine seconds past the overlap and ease back over 15 seconds. **Export plan** uses these same settings. Live deck moves require separate capture.

**Ask Subwave** uses a small offline command parser by default. For other wording, start a dedicated local inference server with an OpenAI-compatible chat completions endpoint. Launch Subwave with `SUBWAVE_MIX_MODEL` set to the server’s model ID and optionally `SUBWAVE_MIX_PORT` (default 11434) and `SUBWAVE_MIX_KEY`. Choose **AI connection** in Auto Mix. The desktop process sends the request and ordered titles to `127.0.0.1`. The response is restricted to transition style, transition number, closing track number and rising tempo. It can only revise the draft. For control through Hermes, use the [MCP mix tools](../docs/agents.md#studio-and-auto-mix).

## Sampling and beat sync

**Sample** in Recent YT downloads opens a finished MP3 on deck 1. Either deck also accepts a library ID or a completed download directly. The [playing guide](../owners_manual.md#sample-a-song) covers cuts, pads, WAV export and beat matching.

The local service validates both kinds of IDs against the existing catalogs. The decoder reads an opened MP3 via a child file descriptor on Linux. Tempo analysis uses up to two 96-second sections of mono audio at 8 kHz. A sample request decodes up to 60 seconds plus the short overlap used for the join. The service tracks FFmpeg children and stops canceled work. Regular deck playback still uses byte ranges. Only the selected loops are buffered in Studio.

**Beat Sync** locks one deck to the other. The master speed determines the target BPM, and the follower aligns to the nearest beat. A change to the follower's tempo control releases the lock. Manual BPM and beat placement last until you replace the song.

## Runtime requirements

The packaged target is Linux x86_64 with glibc and a working graphical session. This build uses `/usr/bin/ffmpeg`, `/usr/bin/ffprobe` and `/usr/bin/yt-dlp`; these are already installed on the verified Omarchy machine. Other machines need these tools installed. The application prefers tool binaries included in its `resources/service/bin` directory when present.

Electron supplies the application runtime and an explicit Node shim for yt-dlp's JavaScript extraction. A separate system Node installation is not needed to run the installed app. YouTube extraction requirements can change, so keep yt-dlp and its extraction components current. Other architectures and distributions need their own build and verification.

## Build from source

Use Node 22.12 or newer and npm to build:

```sh
npm --prefix web ci
npm --prefix desktop ci
npm --prefix desktop run lint
npm --prefix desktop test
npm --prefix web run lint
npm run desktop:build
```

`npm --prefix desktop test` rebuilds the service from current source before running tests, one file at a time. Add a substring to select files, for example `npm --prefix desktop test -- library-recovery`. Desktop lint also checks service and agent TypeScript with the compiler installed by `web ci`.

Run heavy commands one at a time. The build bundles the local station service first, builds the interface into a separate `.next-desktop` directory, and produces the launch helper, AppImage and tar.gz in `desktop/dist/`. It includes local fonts and the four Original/Enochian palettes, strips local web environment files and preserves the regular web build. `npm run desktop` starts a prepared development build.

The interface and station bind only to loopback. The desktop gateway privately authorizes requests to its owned station; the renderer has no Node access. Native file operations use a sender-checked bridge and the operating system's file/save dialogs. External links open in your browser. For isolated development verification, `SUBWAVE_DESKTOP_DATA_DIR` selects a separate application profile; the Music directory remains the system Music directory.
