"use strict";

// AUDIONMIX render-only spectrum worker.
// It accepts short PCM windows (about one second), not a copy of the entire song,
// and returns one 1024-value spectrum per requested video frame.
const FFT_SIZE = 1024;
const FFT_HALF = FFT_SIZE / 2;
const OUTPUT_BINS = 1024;
const real = new Float32Array(FFT_SIZE);
const imag = new Float32Array(FFT_SIZE);
const windowFunction = new Float32Array(FFT_SIZE);
const bitReverse = new Uint16Array(FFT_SIZE);
const smoothed = new Float32Array(FFT_HALF);
const bitCount = Math.round(Math.log2(FFT_SIZE));

for (let i = 0; i < FFT_SIZE; i++) {
  const phase = (2 * Math.PI * i) / (FFT_SIZE - 1);
  windowFunction[i] = 0.42 - 0.5 * Math.cos(phase) + 0.08 * Math.cos(2 * phase);
  let value = i;
  let reversed = 0;
  for (let bit = 0; bit < bitCount; bit++) {
    reversed = (reversed << 1) | (value & 1);
    value >>= 1;
  }
  bitReverse[i] = reversed;
}

function calculateSpectrum(channels, sampleRate, time, sourceStartSample, totalSamples, out, outOffset) {
  const channelLength = channels[0].length;
  const center = Math.max(0, Math.min(totalSamples - 1, Math.round(time * sampleRate)));
  const start = center - FFT_SIZE + 1;

  for (let i = 0; i < FFT_SIZE; i++) {
    const globalIndex = Math.max(0, Math.min(totalSamples - 1, start + i));
    const localIndex = globalIndex - sourceStartSample;
    let sample = 0;
    for (let channel = 0; channel < channels.length; channel++) {
      sample += localIndex >= 0 && localIndex < channelLength ? (channels[channel][localIndex] || 0) : 0;
    }
    sample /= channels.length;
    real[i] = sample * windowFunction[i];
    imag[i] = 0;
  }

  for (let i = 0; i < FFT_SIZE; i++) {
    const j = bitReverse[i];
    if (j > i) {
      const temporary = real[i];
      real[i] = real[j];
      real[j] = temporary;
    }
  }

  for (let length = 2; length <= FFT_SIZE; length <<= 1) {
    const half = length >> 1;
    const angle = -2 * Math.PI / length;
    const stepReal = Math.cos(angle);
    const stepImag = Math.sin(angle);
    for (let block = 0; block < FFT_SIZE; block += length) {
      let weightReal = 1;
      let weightImag = 0;
      for (let j = 0; j < half; j++) {
        const a = block + j;
        const b = a + half;
        const butterflyReal = real[b] * weightReal - imag[b] * weightImag;
        const butterflyImag = real[b] * weightImag + imag[b] * weightReal;
        const aReal = real[a];
        const aImag = imag[a];
        real[a] = aReal + butterflyReal;
        imag[a] = aImag + butterflyImag;
        real[b] = aReal - butterflyReal;
        imag[b] = aImag - butterflyImag;
        const nextReal = weightReal * stepReal - weightImag * stepImag;
        weightImag = weightReal * stepImag + weightImag * stepReal;
        weightReal = nextReal;
      }
    }
  }

  for (let i = 0; i < FFT_HALF; i++) {
    const magnitude = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]) / (FFT_SIZE * 0.42);
    const decibels = 20 * Math.log10(Math.max(1e-7, magnitude));
    const raw = Math.max(0, Math.min(255, ((decibels + 100) / 70) * 255));
    smoothed[i] = smoothed[i] * 0.68 + raw * 0.32;
  }

  for (let i = 0; i < OUTPUT_BINS; i++) {
    const position = i * (FFT_HALF - 1) / (OUTPUT_BINS - 1);
    const lower = Math.floor(position);
    const upper = Math.min(FFT_HALF - 1, lower + 1);
    const fraction = position - lower;
    out[outOffset + i] = Math.round(smoothed[lower] * (1 - fraction) + smoothed[upper] * fraction);
  }
}

self.onmessage = (event) => {
  const message = event.data || {};
  const id = message.id;
  try {
    const channels = Array.isArray(message.channels)
      ? message.channels.map(channel => channel instanceof Float32Array ? channel : new Float32Array(channel))
      : [];
    const sampleRate = Number(message.sampleRate);
    const totalSamples = Number(message.totalSamples);
    const sourceStartSample = Number(message.sourceStartSample);
    const startFrame = Number(message.startFrame);
    const fps = Number(message.fps);
    const frameCount = Number(message.frameCount);

    if (!channels.length || !channels[0].length ||
        !Number.isFinite(sampleRate) || sampleRate <= 0 ||
        !Number.isFinite(totalSamples) || totalSamples <= 0 ||
        !Number.isFinite(sourceStartSample) || sourceStartSample < 0 ||
        !Number.isFinite(startFrame) || startFrame < 0 ||
        !Number.isFinite(fps) || fps <= 0 ||
        !Number.isInteger(frameCount) || frameCount < 1 || frameCount > 30) {
      throw new Error("INVALID_SPECTRUM_BATCH");
    }

    const output = new Uint8Array(frameCount * OUTPUT_BINS);
    for (let frame = 0; frame < frameCount; frame++) {
      calculateSpectrum(
        channels, sampleRate, (startFrame + frame) / fps,
        sourceStartSample, totalSamples, output, frame * OUTPUT_BINS
      );
    }
    self.postMessage({ id, spectra: output.buffer, outputBins: OUTPUT_BINS }, [output.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error && error.message || error) });
  }
};
