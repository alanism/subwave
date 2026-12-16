// 40 ms of 44.1 kHz stereo per packet, shared by all four input buses.
// The output stays silent. Only the worker monitors the resulting master.
class RackTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.data = new Float32Array(3532);
    this.index = 0;
  }
  process(inputs, outputs) {
    for (let i = 0; i < outputs[0][0].length; i++) {
      for (let k = 0; k < 4; k++) {
        const x = inputs[k];
        if (!x.length) continue;
        const a = x[0][i] || 0,
          b = (x[1] || x[0])[i] || 0;
        this.data[this.index] += a;
        this.data[this.index + 1] += b;
        this.data[3528 + k] = Math.max(this.data[3528 + k], Math.abs(a), Math.abs(b));
      }
      this.index += 2;
      if (this.index === 3528) {
        this.port.postMessage(this.data, [this.data.buffer]);
        this.data = new Float32Array(3532);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('live-rack', RackTap);
