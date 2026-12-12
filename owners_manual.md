# Subwave owner’s manual

**Linux desktop edition · version 1.8.1 · Original + Enochian**

Subwave plays music saved on your computer. It also searches YouTube, downloads MP3s and organizes them into separate genre radio stations. You can also listen to live internet radio. Your local station service starts with the app. You do not need an admin login or a separately configured server.

## Contents

- [Get started](#get-started)
- [Find your way around](#find-your-way-around)
- [Open and find local files](#open-and-find-local-files)
- [Play music](#play-music)
- [Play and mix in Studio](#play-and-mix-in-studio)
- [Play the M-VAVE FM-1](#play-the-m-vave-fm-1)
- [Create and manage playlists](#create-and-manage-playlists)
- [Use genre radio stations](#use-genre-radio-stations)
- [Tune live internet radio](#tune-live-internet-radio)
- [Search YouTube and keep an MP3](#search-youtube-and-keep-an-mp3)
- [Appearance and window controls](#appearance-and-window-controls)
- [Keyboard controls](#keyboard-controls)
- [Let Aya or Hermes control Subwave](#let-aya-or-hermes-control-subwave)
- [Your files and settings](#your-files-and-settings)
- [Backup and restore](#backup-and-restore)
- [Troubleshooting](#troubleshooting)

## Get started

Open **Subwave** from the **Apps** menu on your Omarchy desktop. The player and local music service start together. An empty library on first launch is normal.

To play your own files:

1. Open **Library & Playlists**.
2. Under **Add files to genre**, choose a destination such as **Local files** or **Jazz**.
3. Choose **Open audio files** and select files in the Linux chooser.
4. Wait for the import result. Choose **Play** beside a track.

To start with YouTube:

1. Open **YouTube**.
2. Search by song/artist or paste an individual YouTube video URL.
3. Download the intended video as an MP3.
4. Find it in **Recent YT downloads** and choose **Add & play**.

Opening a panel keeps music playing. **Close · Esc** returns to the player. **Player → Quit**, **Ctrl+Q**, or closing the last app window ends playback and stops the local service. Minimize the window if you want music to continue.

## Find your way around

Original uses a top toolbar. Enochian puts the same actions on eight small front-panel keys. Choose **Open files, Library, Genres, YouTube, Radio, Next, Studio or Settings**. The native menus remain available in both skins. In Enochian, **Library** opens Library & Playlists and **Genres** opens Genre stations.

| Area | What you do there |
| --- | --- |
| **SUB/WAVE LOCAL** | Return to the main player. |
| **YouTube** | Search, download, assign a genre and save another MP3 copy. |
| **Studio** | Play Synth, FM-1, MIDI Keys or MIDI Pads. Mix on two decks or use Auto Mix to build a set. |
| **Radio / Internet radio** | Search live stations, save presets and tune broadcasts. |
| **Genre stations** | Choose a listening collection or create another genre station. |
| **Library & Playlists** | Import/search music and create or edit playlists. |
| **Open files** | Open the chooser using the current import destination. |
| **Settings** | Choose a skin/palette, see storage paths and refresh the library. |

**Player** opens the same areas and provides playback commands. **Skin** selects Original or Enochian. **View** controls zoom and fullscreen. **Help** opens your music folder, desktop log and version information.

The selected playback collection appears in the status bar and, in Enochian, beside the **TUNING** knob and on the receiver display. Turn the left knob by dragging vertically; the source changes when you release it. With the knob focused, arrow keys select the next/previous genre, playlist or saved internet station, Home selects the first and End selects the last. Empty collections stay selectable so you can add music to them. Choosing an **import destination** controls where files are added; it does not switch what is playing.

## Open and find local files

### Import audio

In Library, choose **Add files to genre**, then **Open audio files**. **Ctrl+O** and **Player → Open audio files…** use this same destination.

Select up to **50 files** at once, each no larger than **250 MiB**. MP3, FLAC, WAV, M4A and OGG imports have been verified. The chooser also accepts Opus and AAC.

Subwave prepares playable MP3 copies inside its music folder. MP3 audio is copied without re-encoding during import; other accepted formats are converted to MP3. Source files stay unchanged in their original locations. This uses additional disk space and does not retain lossless playback for converted formats.

Progress names the files being prepared. A mixed selection can add valid files and report errors for the others. Canceling adds nothing. Re-selecting the same unchanged file for the same destination does not add another copy.

### Find a song

Use **Find a track** to search by title, artist or genre. **Show collection** filters the list to a genre. Tracks show title, available artist, genre and duration. Choose **Play** beside the song.

Use **Refresh library** after repairing or changing files in Subwave’s managed folders. Use the importer for new non-MP3 source files so they receive a playable copy.

## Play music

### Start, stop and advance

Choose **Play** beside a library track, **Play playlist** in a playlist editor, or **Play station** in Genre stations.

Enochian’s **POWER** control starts or stops listening to the selected collection. Its indicator follows the listening state; the central screen reports **STOPPED**, **STARTING** or **PLAYING**. If the collection is empty, power opens Library so you can add music. Original exposes its player transport. **Ctrl+Space** provides Play / Stop in either skin.

Choose **Next track** or press **Ctrl+Right** to advance. Next does not start music while stopped. Live broadcasts cannot skip individual songs; use channel tuning to change stations. If you stop during a pending track selection or a search result’s preset save, playback stays stopped.

The desktop uses a continuous local radio stream. It does not expose a seek/scrub control or promise exact-position pause/resume. Changing sources reconnects playback to the chosen collection. Playlists run in their displayed order, then repeat.

### Volume and mute

In Enochian, drag the right **VOLUME** knob up/down. Open **Fine volume control** below the receiver to reveal the original ribbed slider. Both control the same gain. Focus the knob and use arrows for 2% steps; the slider offers 1% arrow steps and 10% Page Up/Down steps. Home/End select minimum/maximum. The mute switch silences output. In Original, use its volume control. **Ctrl+M** toggles mute in either skin. Skin changes preserve the intended volume and mute state.

The display reports the current song and playback state. Empty stations explain how to add music. Brief connection and metadata delays can occur when joining or changing the local MP3 stream.

### Tune channels and read the receiver display

Enochian's left **TUNING** knob and the sliding channel scale inside its screen select the same genre stations, playlists and saved internet presets. The channel number describes its position in your current collection list.

Drag the scale left/right; the printed scale moves behind the fixed red needle. Release to settle on a channel. A quick fling glides into a channel stop. Drag cancellation leaves the selected source unchanged. With the scale focused, arrows move one channel, Shift+arrows move five, Home/End reach the first/last, and Page Up/Down seek with wrapping at the ends. The tuner updates when you select a station or playlist elsewhere, including through an agent.

Tuning while listening switches to that collection and keeps music playing when the local collection contains tracks or the selected live preset is available. Tuning while stopped keeps playback stopped. An empty channel shows **NO TRACKS** and power opens Library so you can add music.

The center screen also contains the **same spectrum visualization as Original**, driven by the current audio. The trace rests when playback stops. Reduced motion and Lite mode hold a resting trace while playback continues. Changing skins retains the same audio element and analyser, so visualization does not restart the song.

## Play and mix in Studio

Open **Studio** in either skin or press **Ctrl+2**. The player keeps playing so you can jam along. **Stop player** silences the backing track. **Stop all** or **Ctrl+Shift+Space** stops the receiver, instruments, decks, samples and mix previews. It also cancels a pending render. Player volume and mute also apply to Studio audio. The regular player controls do not change external MIDI device volume.

Choose a mode along the top. Use **Playing guide** for its shortcuts. Press **Power on** for FM-1 or **Sound** for Synth, MIDI Keys and MIDI Pads. Drag knobs vertically. On Synth, Keys and Pads, you can also focus a knob and use the arrow keys or double-click to reset it. **Ivory** and **Obsidian** change the finish without disturbing your performance.

| Mode | Try this |
| --- | --- |
| Synth | Hold A, D and G for a chord. Shape the tone with the green knob. Press **Record**, then **Play** to start a new take. Play notes, press **Stop**, then **Play** to hear the phrase. **Loop** repeats it. Recording stops after 60 seconds or 4,096 note events. |
| FM-1 | Choose **Power on**, pick **005 · PIANO 2**, and play A, D and G together. **Record** captures a stereo performance. |
| MIDI Keys | Press **Arp** and hold a chord pad. Adjust tempo, rate and swing. Use the pitch and modulation strips on the left. **All Off** releases latched notes. |
| MIDI Pads | Press **Auto Set** and **Play** to hear a beat. Switch to **Sequence** to toggle individual steps. Try the three scenes. **Trigger** plays drums and **Piano** plays pitched notes. |
| DJ | Pick a library track for each deck or start with the practice loops. Press Play on both decks, then move the crossfader. Drag a jog wheel horizontally to seek. Hold Shift on your keyboard while dragging to scan the full track. **Cue** stops and rewinds. Turn **Shift** on to store a position using one of the four numbered pads and off to recall it. |

### Play the M-VAVE FM-1

Choose **Studio → FM-1 → Power on**. A working FM-1 runs inside the desktop app. You can play without connecting hardware. Click or touch one of the 27 keys or play **A W S E D F T G Y H U J K** for a chromatic octave. **Z** and **X** shift down and up. Drag or scroll a knob to adjust it. Left and right turn SELECT, up and down turn PRESETS, and comma and period turn ALGORITHM.

| Instrument | First thing to try |
| --- | --- |
| Stock FM · V15 | Choose any of 128 voices in banks A–D. This instrument is included for offline use. |
| Scintilla · Synthex | Turn PRESETS to try the 80 patches. KNOB1–4 edit the current page. |
| FM-1 SID · C64 | Start with the 12 playable SID sounds. Press HOME to switch to the tune player or return to the synth. |
| Dock · Multi-synth | Press **Modules** and wait for the list. Use left and right arrows to select Sine, CS-1, Scintilla or OberVave, then press **Load**. |

Selecting a community instrument downloads its firmware from GitHub on first use. It stays on this computer for offline use. If a download fails, choose **Stock FM**. The instrument runs in software and never updates an attached device.

**Import a DX7 bank.** In Stock FM, **Open DX7 bank** replaces voices 001–032 in the virtual instrument. Use a 32-voice Yamaha bulk dump (.syx) or 4,096-byte VMEM bank. **Factory A** replaces those voices with their originals. Both actions keep banks B–D intact. Keep a copy of your own bank before replacing it. Studio remembers the instrument, stock preset and master level. The device’s own saved settings are stored separately for each firmware version.

**Capture a take.** Under **Stereo take**, choose **Record**, play and choose **Stop take → Save WAV**. The file contains just the FM-1 at 44.1 kHz, 16-bit stereo, before the player’s volume and mute. The panel’s REC key controls the firmware’s own sequencer. Recording stops at 60 seconds. Save before closing Studio or starting a new take. Use **Open files** to bring the WAV into the library and sample it in DJ.

### Build a mix from a playlist

1. Open **Library**, select a playlist of 2–16 available songs and choose **Mix this playlist**. You can also check tracks in playback order and choose **Mix selected**, or choose **Studio → Auto Mix → Load playlist**.
2. For a YouTube Music playlist, paste the playlist link in **YouTube** and choose **Review playlist**. Subwave reads up to 100 entries. Check the versions, select songs in playback order, then choose **Download selected**. When all are ready, choose **Mix selected**. You can also select finished tracks directly in Recent. Mixing adds unfiled downloads to Local files.
3. Review the order and entry times. Auto Mix tries to match songs within 8% of the target tempo. A missing or distant beat grid produces a timed fade. The headphone button plays just that transition with a few seconds on each side. Try **Short**, **Smooth**, **Long** or **Fade** and preview again. A lock protects the transition and prevents reordering.
4. In **Ask Subwave**, try “shorten transition 3”, “rising tempo” or “finish with Together Again”. **Local commands** works offline. **AI connection** sends the request and song titles to a configured local model. Both edit the draft. Use **Undo** for the last change. Your library playlist stays intact.
5. Choose **Export MP3 + CUE** to render the planned transitions. Subwave checks the file and saves a 256 kbps MP3 and a CUE sheet together in a new folder under **Music/Subwave/Mixes**. The set must fit in two hours before overlaps.

For a manual performance choose **Mix it myself**. The first two songs load on the decks. Fade all the way to the playing deck, pause the other one, then use **Load next** to replace it. Return to **Auto Mix** to edit the plan. Export uses that plan. Live moves, effects and triggered samples are excluded.

### Sample a song

In **YouTube → Recent YT downloads**, choose **Sample** on a finished MP3 to open it on deck 1. You can also go to **Studio → DJ**, choose a song under **Music library** or **Recent YouTube downloads** on either deck, then click **Sample** beside it. Sampling leaves your original file and station assignments unchanged. Live radio and the built-in practice loops are excluded.

1. Play or seek to a section. Use **Here** to pick up the playhead, or type a start time in seconds. The arrows in **Start** nudge it by 10 milliseconds.
2. For exact timing choose **Seconds**, then **4**, **8**, **12**, **16** or **32**. **Snap** moves the start to the closest detected beat and keeps the length. For a musical phrase choose **Bars · 4/4**, then **1**, **2**, **4**, **8** or **16**. Bars turns Snap on. Four bars at 128 BPM take 7.5 seconds.
3. Click **Play loop**. Watch the playhead and listen across the join. Adjust the start and play the new cut if a vocal or drum hit breaks across the seam. The 15 ms blend softens abrupt joins. Choose **Song** to resume the source at the current position.
4. **Save loop WAV** writes one repeat at its original speed in stereo, 44.1 kHz, 16-bit PCM. The file excludes mixer effects. **Send to pad** saves the cut on one of that deck’s four lower pads. Keep the source song available so Subwave can rebuild the cut when you next play it. Tap the pad to start or stop it. Turn **Shift** on and press the pad to restore the drum.

### Match two decks

Start the lead deck. On the second deck, press **Beat Sync**, then Play. You can also press Sync while both decks play. The selected deck follows the other deck’s tempo, aligns the nearest beats and corrects drift. Its center display shows **SYNC**. Moving the lead tempo slider adjusts both decks. Press Sync again or move the following tempo slider to release the link. Double-click a tempo slider to restore the original speed.

Subwave estimates a steady tempo and beat positions from the first 96 seconds of each song and tries a later section if the intro has no usable grid. Slow intros, live performances or changes of tempo can throw off this estimate. If you see **NO GRID** or hear a mismatch, open **Sample**, enter the source **BPM**, pause on a known beat and click **Set beat**. Press Sync again. Sync aligns individual beats. Align the start of a verse or chorus by ear.

The speed range is ±35%. Deck songs use pitch correction when you change tempo. Speed changes on sampled loops can still change pitch. An exact-seconds loop that ends between beats needs a different cut for continuous sync. Choose **Bars** or a duration containing whole beats. Preview solos one deck on the same output.

**MIDI is optional.** Choose **MIDI → Connect MIDI**, then choose a port and channel. Select one input or output at a time. The first channel is 1. No device is selected automatically. **Disconnect** releases the route. If a controller uses different assignments, configure it to match the table.

| Mode | Input mapping | Output mapping |
| --- | --- | --- |
| Synth | Notes and CC 74 tone | Notes including tape playback |
| FM-1 | Notes with velocity, controllers and pitch bend. Subwave routes these to the virtual instrument’s default channel. | Played notes only. Select channel 2 for a stock external FM-1. |
| MIDI Keys | Notes, pitch bend and CC 1 modulation | Notes, bend, modulation and CC 20–27 encoders |
| MIDI Pads | Notes 36–51 and CC 7 volume | Notes, bend, CC 7 level, CC 74 tone and CC 72 decay |
| DJ | Notes 36/37 play and cue deck 1, 38/39 play and cue deck 2. Notes 40–43 and 44–47 trigger the two lower pad banks. CC 20 controls the crossfader. CC 21/22 control channel levels. | Input only |

Switching modes stops Studio playback and releases held notes. Studio automatically saves one working project on this computer. Reopen it to recover the last mode, synth note events, FM-1 instrument and stock preset, key settings, pad scenes, deck tracks and positions, hot cues, pad assignments and mix draft. Check for **Saved** before quitting. Playback stays paused and MIDI ports require reconnecting. A new set replaces the current draft. Use **Save loop WAV** or export a mix to keep a separate audio file.

## Create and manage playlists

### Create a playlist

1. Open **Library & Playlists**, or press **Ctrl+N** to focus **New playlist name**.
2. Enter a name and choose **Create playlist**.
3. Select it under **Edit playlist**.
4. Select a track under **Add from library**, then choose **Add to playlist**.
5. Add the remaining tracks and choose **Play playlist**.

Blank names receive validation guidance. New playlists are empty until you add tracks. A song can belong to several playlists. Tracks already in the current playlist are marked **already added**.

### Change order or name

Select a track in the numbered list, then choose **Move up** or **Move down**. Changes save as you make them. Playback follows the saved order and repeats after the last track. **Play selected track** starts at the selected track in that playlist.

Edit **Playlist name** and choose **Save name** to rename it.

### Remove, delete and restore

**Remove from playlist** removes that membership and keeps the library file and other playlists.

**Delete playlist** moves it into **Deleted playlists**. Expand that section and choose **Restore** to recover its name, tracks and order. Deleted playlists remain recoverable after relaunch. These actions keep the audio files.

## Use genre radio stations

Each genre station has its own local track collection. Initial choices are **Jazz, House, Rock, Ambient and Local files**. **All music** combines the available station library. These collections are independent of YouTube uploader channels.

### Listen to a genre

Open **Genre stations**, select a station and choose **Play station**. Selecting another genre during playback changes the actual music source. An empty genre asks you to add files or download music instead of substituting another genre.

### Create a station

Under **Create a genre station**, enter **Station name** and **Genre**, then choose **Create station**. For example: **Soul Radio** and **Soul**.

You can keep up to **eight genre stations**, including the initial five. All music is an aggregate view and does not use a genre slot.

### Add music to a genre

- Choose the destination genre when importing local files.
- In Recent YT downloads, choose **Add to genre station**, then **Add to Subwave**.
- In Library, expand **Copy an existing track to another genre**, choose the track and destination, then **Copy to genre**.

Adding music does not switch playback. A genre copy preserves the source file and existing playlist memberships. The same song can belong to more than one genre.

## Tune live internet radio

1. Choose **Radio** on Enochian, **Internet radio** in Original, or **Player → Internet radio** (**Ctrl+I**).
2. Enter a **Station name**, **Genre**, **Country**, or a combination. Country accepts a name or two-letter code, such as Vietnam, GB or US. Choose **Search stations**, or **Browse popular**.
3. Choose **Save preset** to keep a station without starting it. Choose **Tune in** to save and play it now.
4. Saved presets appear after your genres and active playlists on Enochian’s **TUNING** knob and sliding channel scale. Turn/drag to preview, then release to tune. Arrows move one channel; Home/End choose first/last; Page Up/Down wrap.

The center display shows the station and **LIVE**. When the broadcaster supplies a track title, it replaces the station-only title. The Original audio-reactive spectrum, volume, mute and power work with the broadcast in both skins. A live stream has no track duration, seeking or Next-song action. Stopping stays stopped when tuning another station; **Tune in** explicitly starts playback.

Under **Add a station by stream URL**, enter a preset name and the station’s direct public audio address, then choose **Save stream preset**. Use an audio stream URL rather than its homepage. Up to **200 presets** are saved in the profile. Saving the same directory station again updates its preset without adding another dial entry.

Supported sources are direct MP3, AAC, OGG/Opus and FLAC streams and simple M3U/PLS playlists pointing to them. Adaptive HLS streams are unsupported and show guidance to choose a direct stream. Private-network addresses and URLs with embedded logins are rejected. Live radio needs internet access; this feature listens to broadcasts and does not record them.

Choose **Remove preset** to remove a saved station. Removing the playing preset stops playback and selects All music; it keeps all local files. **Undo removal** restores the last removed preset while the panel remains open. Presets and the selected channel survive restarting Subwave.

If a station goes offline, Subwave shows the error and retries with a delay. Repeated brief connections back off from 5 to 30 seconds; stable playback resets that delay. Choose **Retry** or tune another preset. A directory failure keeps saved presets and local music available; retry the search later. Discovery uses the community [Radio Browser directory](https://www.radio-browser.info/); broadcasters control stream availability and supplied metadata.

## Search YouTube and keep an MP3

YouTube requires internet access. Download content you have permission to save.

### Search by song or artist

1. Open **YouTube**.
2. Type in **Song, artist or YouTube URL**. In Enochian, open the red rolling search control first.
3. Press **Enter** or choose **Search**.
4. Check the title, uploader/channel and duration to identify the intended recording.
5. Choose **Download MP3** beside that result.

Try another query if no songs are found. A result’s title opens YouTube in your browser; **Download MP3** saves audio through Subwave.

### Paste a video URL

Paste an individual YouTube video URL in the same field, then press **Enter** or **Download MP3**. Malformed or non-YouTube links receive inline guidance. For a public YouTube or YouTube Music playlist link, use **Review playlist** and [select tracks for a mix](#build-a-mix-from-a-playlist).

Follow the item in **Recent YT downloads**. States include Queued, Reading song details, Downloading, MP3 ready, Adding to station, Added to station and Download failed. A percentage appears when the downloader provides it. Ready means processing completed.

### Sort into a genre

Choose **Destination station → Auto · match the genre station**, or select a specific destination. With **Add matching songs automatically** enabled, clear matches can be added without another step.

Matching uses video genre tags, title and description. It does not classify the sound itself. Tied or unclear evidence leaves the song in Recent for your decision.

To assign manually, choose **Add to genre station** on the completed item, then **Add to Subwave**. The **Needs a station** filter finds completed songs still awaiting assignment. Adding a genre copy keeps the retained original.

### Play or save a download

**Add & play** puts an unassigned download into **Local files** and starts it. Once a station copy exists, the action reads **Play**. To put the song in a playlist, add it to a station/library first, then use **Add from library** in the playlist editor.

**Save MP3** opens the native save dialog for an extra copy. Choose a folder and filename and save. Canceling preserves the retained original. Recent keeps that original after saves and genre copies.

Requesting the same video reuses its download record. Failed items offer **Retry download**. After closing during extraction, reopen Subwave and check the job’s status/retry action.

## Appearance and window controls

Choose **Skin → Original** or **Skin → Enochian**, or use **Settings → Player skin**. Original offers Light/Dark palettes; Enochian offers Ivory/Obsidian finishes. Use **Settings → Color palette** to select a finish. Original’s appearance control beside the skin name also offers **Lite mode**, which applies across skins.

Changing skins preserves the shared player and music organization. Appearance and window size are saved. Lite mode reduces optional effects; controls also honor the system’s reduced-motion preference.

Resize the window normally. The minimum is **800 × 620**. Panels scroll when needed. Use **View → Zoom in**, **Zoom out**, **Reset zoom** or fullscreen for readability. Both skins and main panels were checked at 800 × 620 and 1440 × 900, including 125% zoom.

## Keyboard controls

Shortcuts apply while Subwave is the active application.

| Action | Shortcut |
| --- | --- |
| Show player | Ctrl+1 |
| Studio | Ctrl+2 |
| Stop all audio | Ctrl+Shift+Space |
| Open audio files | Ctrl+O |
| Library & Playlists | Ctrl+L |
| New playlist name | Ctrl+N |
| Play / Stop | Ctrl+Space |
| Next track | Ctrl+Right |
| Mute / Unmute | Ctrl+M |
| Genre stations | Ctrl+G |
| YouTube downloads | Ctrl+J |
| Internet radio | Ctrl+I |
| Settings | Ctrl+, |
| Original | Ctrl+Shift+1 |
| Enochian | Ctrl+Shift+2 |
| Close local panel | Esc |
| Quit | Ctrl+Q |

Use **Tab / Shift+Tab** to move between controls, **Enter** to submit forms and **Space** to activate focused buttons/switches. In the genre selector, arrows move between exclusive choices and **Home / End** choose first/last. Focus Enochian’s **VOLUME** knob or fine-volume slider to use arrows for volume; **Home / End** set minimum/maximum. The slider also supports **Page Up / Page Down** for larger steps.

## Let Aya or Hermes control Subwave

Keep Subwave open. Choose **Help → Agent controls (Aya / Hermes)** to open the local control page. It can search your library, YouTube or live internet radio, save/tune radio presets, download MP3s, add songs to the selected genre, and operate the actual native player. Playback stays in Subwave; the page does not start a second audio player.

Aya needs access to this connected computer through the OpenAI desktop app. Ask it to open the Subwave agent page or use the installed `subwave-agent` command. A dot running only on its cloud computer cannot use your local music service.

Hermes uses the bundled MCP connection. Once connected, ask it to find a local song, build a playlist, tune a saved station or change the player volume. For example, try “Open my House playlist in Studio. Shorten transition three and preview it. Wait for me to approve the export.” The agent can check whether the mix is ready and tell you where the MP3 was saved. Switch to **Mix it myself** to take over the decks.

The tools preserve downloaded originals and use the same genre/playlist rules as the app. Specify the intended recording if search results are ambiguous. For connection instructions and the complete tool catalog, see [Agent controls](docs/agents.md).

## Your files and settings

**Settings → Local storage** shows actual music paths. **Help → Open music folder** opens them in the file manager. The usual layout is:

```text
~/Music/Subwave/
├── Recent YT downloads/       retained original YouTube MP3s
├── Mixes/                     one folder per MP3 and CUE export
└── Stations/
    ├── Jazz/
    ├── House/
    ├── Rock/
    ├── Ambient/
    └── Local files/
```

Additional genres get their own folders. The Music directory follows your system configuration, so its exact path can differ.

The application profile is normally **`~/.config/Subwave/`**. It contains preferences, browser storage, `studio-project.json`, `desktop.log` and `local-station/` records for playlists, library, genre routing and YouTube jobs.

Saved library organization survives restarts. Imported music plays offline, independently of the external files you originally selected. Avoid moving/renaming managed files used in playlists; refresh after an intentional change.

## Backup and restore

### Back up

1. Quit Subwave so no import or download is writing.
2. Copy the entire music folder, normally **`~/Music/Subwave/`**, to your backup location.
3. Copy the entire profile, normally **`~/.config/Subwave/`**, into the same backup set.

Back up external source originals separately if you want to retain them too. The music backup keeps playable copies; the profile keeps playlist order, routing, appearance and Recent records.

### Restore

Quit Subwave and retain a copy of the current folders. Restore matching music and profile backups to their original paths under the same user account. Reopen and check the library; use **Refresh library** if needed.

A different account or folder layout can leave old paths in records. This version has no guided library migration; preserve the layout or re-import files as needed. Re-importing alone does not reconstruct lost playlist organization.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Empty library on first launch | Import files or download a song. Subwave does not include a music catalog. |
| Some imports fail | Read the named errors. Valid imports stay added. Repair/replace failed files and check the format, file-size and count limits. |
| Import adds zero files | The unchanged files may already be in that destination. Search before adding again. |
| Unavailable/corrupt song | Repair or re-import it, choose **Refresh library** or **Retry / refresh**, then play a valid track. Other valid music remains available. |
| No sound | Check app volume/mute, Linux output device and system volume. Try a known-good local track. |
| Empty station/playlist | Add tracks, then choose Play station/Play playlist. An empty collection does not substitute unrelated music. |
| Rejected YouTube link | Paste a complete individual video URL or use song/artist text to search. |
| No search results | Change the query and check the connection. Existing downloads remain. |
| Download failed | Read the error, check the network and choose **Retry download**. Removed/restricted videos may remain unavailable. |
| Tools show Not available | Expand **Storage and setup details**. A new installation needs yt-dlp and FFmpeg/ffprobe. Ask the installation maintainer to install/update them; the verified Omarchy machine already has them. |
| No automatic genre match | Filter **Needs a station**, choose a destination and **Add to Subwave**. Unclear matches wait for you. |
| Saved library settings are damaged | Subwave keeps an exact recovery copy named `library-recovery-…json` in the profile’s `local-station` folder before rebuilding settings. Audio files remain. Restore organization from a known-good backup, or keep the recovery copy for repair. |
| Saved settings cannot be read | Existing settings remain untouched and playlist/preset edits are blocked. Repair access or restore the profile backup, then restart Subwave. |
| Playlist/copy fails to save | Check free disk space and write access to music/profile folders, then retry. Failed operations are not reported as saved. |
| Cramped panel | Scroll, enlarge the window or use **View → Reset zoom**. |
| Local service/interface stops | Close and reopen. If it repeats, use **Help → Open desktop logs** and keep the error text. |
| Browser page asks for admin credentials | Open the installed app from Apps. The inherited web/server edition has its own setup; this manual describes the local desktop window. |

For a bug report, include **Help → About Subwave** version, distribution, skin, the action, expected/actual result and relevant log lines. Omit private paths or video details you do not want to share. Back up music and the profile before reinstalling or attempting a reset.

For installation and source builds, see [README.md](README.md). For control mapping, see [Enochian design notes](docs/enochian-design.md).
