# FM-1 resources for Subwave Studio

Studio runs the emulated FM-1 locally on the audio thread. A second instance supplies hit testing and encoder IDs. The Studio panel uses the same geometry and displays live LCD and LED data with the shared Synth finishes. The interface never flashes a device. The regular Studio MIDI route carries performance messages only.

## Bundled material

- [fm1-emu](https://github.com/joakimeriksson/fm1-emu/tree/59842cab93571ad73a763165e5e730c0c946f928), copyright 2026 Joakim Eriksson, [MIT](LICENSE). The [WebAssembly build](https://joakimeriksson.github.io/fm1-emu/fm1_web.wasm) and [audio worklet](https://github.com/joakimeriksson/fm1-emu/blob/59842cab93571ad73a763165e5e730c0c946f928/web/worklet.js) are included unchanged. Subwave serves its own `recorder.js` subclass in the same worklet scope. The panel bindings and keyboard shortcuts follow the emulator’s web frontend.
- [M-VAVE FM1 SDK](https://github.com/m-vave/fm1_open/tree/4c7496daac04a95ff10d1afdcc8f9ead2dbabc41), copyright 2026 珠海笙科智能科技有限公司 (M-VAVE). The [resource notices](M-VAVE-THIRD-PARTY.md) identify the [V15 recovery image](https://github.com/m-vave/fm1_open/blob/4c7496daac04a95ff10d1afdcc8f9ead2dbabc41/sdk/firmware/FM-1_015.fwsc) and [128-voice bank](https://github.com/m-vave/fm1_open/blob/4c7496daac04a95ff10d1afdcc8f9ead2dbabc41/app/fm_factory.inc) as Apache-2.0. The image is unchanged. `factory.vmem` is the separately decoded 16,384-byte bank, losslessly unpacked from `fm_factory.inc` and checked against M-VAVE’s published VMEM hash. This restores the V15 sounds in the virtual flash.

## Optional packages

Selecting a community instrument retrieves a pinned FM-1 release from GitHub. The download remains in the local profile. These firmware images are distributed separately by their respective authors.

| Instrument | Release and source |
| --- | --- |
| Scintilla | [v0.3.3](https://github.com/joakimeriksson/scintilla-fm1/releases/tag/v0.3.3) |
| FM-1 SID | [v0.4](https://github.com/joakimeriksson/fm1-sid/releases/tag/v0.4) |
| FM-1 Dock | [v1.1.2](https://github.com/joakimeriksson/fm1-dock/releases/tag/v1.1.2) |

[The desktop loader](../../src/fm1.cjs) contains the file names and expected SHA-256 digests. When updating an image, check its upstream resource terms, the bank layout and MIDI channel, then test the boot sequence, panel input, audio and saved state. Each image digest has a separate virtual flash save.
