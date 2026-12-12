// Subwave extension to the bundled, unmodified fm1-emu AudioWorklet.
// Tap stereo PCM before receiver gain. Never send individual quanta to the UI.
class StudioFM1 extends Fm1 {
  constructor() {
    super();
    this.peak = 0;
    this.remaining = 0;
    this.used = 0;
    this.port.addEventListener('message', ({ data }) => {
      if (data.type === 'record') {
        this.remaining = sampleRate * 60;
        this.used = 0;
        this.chunk = new Int16Array(8192);
      } else if (data.type === 'finish' && this.remaining) {
        this.remaining = 0;
        this.flushTake();
      }
    });
  }
  flushTake() {
    const samples = this.chunk.subarray(0, this.used);
    this.port.postMessage({ type: 'pcm', samples, done: !this.remaining }, [samples.buffer]);
    this.used = 0;
    if (this.remaining) this.chunk = new Int16Array(8192);
  }
  process(inputs, outputs) {
    const active = super.process(inputs, outputs);
    const [l, r] = outputs[0];
    for (let i = 0; i < l.length; i++) {
      this.peak = Math.max(this.peak, Math.abs(l[i]), Math.abs(r[i]));
      if (!this.remaining) continue;
      this.chunk[this.used++] = Math.round(Math.max(-1, Math.min(1, l[i])) * 32767);
      this.chunk[this.used++] = Math.round(Math.max(-1, Math.min(1, r[i])) * 32767);
      if (!--this.remaining || this.used === this.chunk.length) this.flushTake();
    }
    if (this.reportFrames === 0 && this.x) {
      this.port.postMessage({ type: 'peak', level: this.peak });
      this.peak = 0;
    }
    return active;
  }
}
registerProcessor('subwave-fm1', StudioFM1);
