/**
 * AudioWorkletProcessor: Downsamples browser microphone audio (typically 44.1 kHz
 * or 48 kHz) to 16,000 Hz Mono Float32 PCM in [-1.0, 1.0] using a 3-tap
 * anti-aliasing pre-filter (when ratio >= 2) and phase-continuous linear
 * interpolation across render quanta, matching TinyASR's web audio pipeline.
 */
class PCM16kProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetRate = 16000;
    this.ratio = sampleRate / this.targetRate;
    this.t = 0;
    this.prevRaw = 0;
    this.prevFilt = 0;
    // 100 ms chunks (1600 samples at 16 kHz) balance low latency and worker overhead
    const requestedChunk = options?.processorOptions?.chunkSize;
    this.chunkSize = Number.isInteger(requestedChunk) && requestedChunk >= 320
      ? requestedChunk
      : 1600;
    this.buffer = new Float32Array(this.chunkSize);
    this.offset = 0;
    this.levelSamples = 0;
    this.levelPeak = 0;

    this.port.onmessage = (event) => {
      if (event.data && event.data.type === 'flush') {
        this._flush();
      }
    };
  }

  _pushSample(value) {
    const clamped = value > 1 ? 1 : (value < -1 ? -1 : value);
    this.buffer[this.offset++] = clamped;
    const abs = clamped < 0 ? -clamped : clamped;
    if (abs > this.levelPeak) this.levelPeak = abs;
    this.levelSamples++;

    if (this.offset === this.chunkSize) {
      const out = this.buffer;
      this.port.postMessage({ type: 'audio', chunk: out, peak: this.levelPeak }, [out.buffer]);
      this.buffer = new Float32Array(this.chunkSize);
      this.offset = 0;
      this.levelPeak = 0;
      this.levelSamples = 0;
    }
  }

  _flush() {
    if (this.offset > 0) {
      const tail = this.buffer.slice(0, this.offset);
      this.port.postMessage({ type: 'audio', chunk: tail, peak: this.levelPeak }, [tail.buffer]);
      this.offset = 0;
      this.levelPeak = 0;
      this.levelSamples = 0;
    }
    this.port.postMessage({ type: 'flushed' });
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;

    const chan = input[0];
    const n = chan.length;
    const ratio = this.ratio;

    if (Math.abs(ratio - 1) < 0.001) {
      for (let i = 0; i < n; i++) {
        this._pushSample(chan[i]);
      }
      return true;
    }

    // 3-tap box smoothing before decimation when downsampling by >= 2x (e.g. 48 kHz -> 16 kHz)
    let filtered;
    if (ratio >= 2) {
      filtered = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        const a = j > 0 ? chan[j - 1] : this.prevRaw;
        const b = chan[j];
        const d = j + 1 < n ? chan[j + 1] : chan[j];
        filtered[j] = (a + b + d) / 3;
      }
    } else {
      filtered = chan;
    }

    // Phase-continuous linear interpolation across 128-sample render blocks
    let t = this.t;
    while (t < n - 1) {
      const k = Math.floor(t);
      const frac = t - k;
      const a = k < 0 ? this.prevFilt : filtered[k];
      const b = filtered[k + 1];
      this._pushSample(a + (b - a) * frac);
      t += ratio;
    }

    this.t = t - n;
    this.prevRaw = chan[n - 1];
    this.prevFilt = filtered[n - 1];
    return true;
  }
}

registerProcessor('pcm-16k-processor', PCM16kProcessor);
