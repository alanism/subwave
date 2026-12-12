import { strict as assert } from 'node:assert';
import test from 'node:test';
import { createMidi, receive } from './midi';

test('MIDI input filters channels, system messages, and malformed packets', () => {
  const events: number[][] = [];
  for (const bytes of [
    [0x92, 60, 90],
    [0x92, 60, 0],
    [0x80, 60, 0],
    [0xb2, 7, 44],
    [0xe2, 0, 64],
    [0x92, 128, 0],
    [0x92, 40],
    [0xf2, 12, 12],
    [0xf0, 1, 2, 0xf7],
  ]) {
    receive(new Uint8Array(bytes), 2, (...event) => events.push(event));
  }
  assert.deepEqual(events, [
    [0x90, 60, 90],
    [0x80, 60, 0],
    [0xb0, 7, 44],
    [0xe0, 0, 64],
  ]);
});

test('switching channels drains the old route and resets bend before closing the output', () => {
  const bytes: number[][] = [];
  let closed = 0;
  const port = {
    type: 'output',
    send: (values: number[]) => bytes.push(values),
    close: async () => {
      closed++;
    },
  } as unknown as MIDIOutput;
  const midi = createMidi(
    () => assert.fail(),
    () => assert.fail(),
  );
  midi.send(0x90, 60, 90);
  assert.equal(bytes.length, 0);
  midi.connect({ port, channel: 1 });
  midi.send(0x90, 60, 90);
  midi.send(0xe0, 20, 40);
  midi.connect({ port, channel: 9 });
  assert.equal(closed, 0);
  midi.send(0x90, 36, 127);
  midi.connect(null);
  assert.deepEqual(bytes, [
    [0x91, 60, 90],
    [0xe1, 20, 40],
    [0x81, 60, 0],
    [0xe1, 0, 64],
    [0x99, 36, 127],
    [0x89, 36, 0],
  ]);
  assert.equal(closed, 1);
});
