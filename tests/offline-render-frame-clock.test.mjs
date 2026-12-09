import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { test } from "node:test";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("single and combined MP4 rendering retain a constant frame clock and normal duration", () => {
  assert.doesNotMatch(html, /new OfflineAudioContext\s*\(/,
    "offline rendering must not pause/resume an OfflineAudioContext once per video frame");
  assert.doesNotMatch(html, /offlineCtx\.(?:suspend|resume)\s*\(/,
    "per-frame OfflineAudioContext suspension must be removed");

  const combinedStart = html.indexOf("async function startCombinedRenderProcess()");
  const singleStart = html.indexOf("async function renderSingleTrack(trackIndex)");
  assert.ok(combinedStart >= 0 && singleStart > combinedStart, "both render paths must exist");
  const combined = html.slice(combinedStart, singleStart);
  const single = html.slice(singleStart, html.indexOf("function cleanupRecordingState()", singleStart));

  for (const [name, source] of [["combined", combined], ["single", single]]) {
    assert.match(source, /const frameCount = Math\.ceil\(duration \* fps\)/,
      name + " renderer must produce the full number of frames for the source duration");
    assert.match(source, /frameIdx < frameCount && !abortOfflineRender/,
      name + " renderer must process every frame, not skip frames to run faster");
    assert.match(source, /const currentTime(?:InTrack)? = frameIdx \/ fps/,
      name + " renderer must use the original media timestamp for each frame");
    assert.match(source, /duration: Math\.max\(1, Math\.round\(1000000 \/ fps\)\)/,
      name + " encoded frames must keep their original frame duration");
    assert.match(source, /createAudionmixOfflineSpectrumReader\(originalAudioBuffer\)/,
      name + " must read visualizer spectrum from the original decoded audio");
  }

  assert.match(combined, /totalVideoFramesEncoded \/ fps/,
    "combined video timestamps must remain continuous across tracks");
  assert.match(single, /timestamp: Math\.round\(currentTime \* 1e6\)/,
    "single-track video timestamps must remain tied to media time");
  assert.match(html, /totalAudioSamplesEncoded \+= currentFrames/,
    "the original PCM audio sample count must remain unchanged");
});

test("render folder notice is forced visible and painted before render setup begins", () => {
  assert.match(html, /#notification-modal \{[\s\S]*?top: 82px;[\s\S]*?z-index: 2147483647;/,
    "notification must sit below the app header and above app content");
  assert.match(html, /notif\.style\.setProperty\('display', 'block', 'important'\)/,
    "notification must not inherit a hidden display state");
  assert.match(html, /notif\.style\.setProperty\('visibility', 'visible', 'important'\)/,
    "notification must explicitly remain visible");
  assert.match(html, /notif\.style\.setProperty\('z-index', '2147483647', 'important'\)/,
    "notification must stay above all app stacking layers");
  assert.match(html, /String\(msg\)\.length > 100 \? 10000 : 6000/,
    "folder guidance must remain visible long enough to read");
  assert.match(html, /await new Promise\(resolve => setTimeout\(resolve, 180\)\);[\s\S]*?startCombinedRenderProcess\(\)/,
    "the browser must get a paint opportunity before render initialization");
  assert.match(html, /let renderStartPending = false;/,
    "a short render-start delay must not allow duplicate starts");
});

test("2048-point offline FFT returns the same 1024-bin spectrum shape", () => {
  const helperStart = html.indexOf("// 2048-point offline FFT");
  const helperEnd = html.indexOf("function forceGarbageCollection()", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "offline FFT helper block must exist");
  const helperSource = html.slice(helperStart, helperEnd) +
    "\nglobalThis.__fftTest = { fillAudionmixOfflineSpectrum, AUDIONMIX_FFT_N, AUDIONMIX_FFT_HALF };";
  const context = vm.createContext({});
  vm.runInContext(helperSource, context, { timeout: 5000 });

  const { fillAudionmixOfflineSpectrum, AUDIONMIX_FFT_N, AUDIONMIX_FFT_HALF } = context.__fftTest;
  assert.equal(AUDIONMIX_FFT_N, 2048);
  assert.equal(AUDIONMIX_FFT_HALF, 1024);

  const sampleRate = 48000;
  const samples = Float32Array.from(
    { length: sampleRate },
    (_, i) => Math.sin(2 * Math.PI * 440 * i / sampleRate) * 0.05
  );
  const output = new Uint8Array(AUDIONMIX_FFT_HALF);
  for (let frame = 0; frame < 12; frame++) {
    fillAudionmixOfflineSpectrum([samples], sampleRate, 0.5 + frame / 30, output);
  }
  let peakIndex = 0;
  for (let i = 1; i < output.length; i++) {
    if (output[i] > output[peakIndex]) peakIndex = i;
  }
  const expectedBin = 440 / (sampleRate / AUDIONMIX_FFT_N);
  assert.ok(Math.abs(peakIndex - expectedBin) <= 2,
    "440 Hz tone should remain in its correct frequency region");
  assert.ok(output[peakIndex] > 100,
    "offline spectrum should preserve a visible signal level");
});
