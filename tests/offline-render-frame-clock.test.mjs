import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { test } from "node:test";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const workerSource = fs.readFileSync(new URL("../render-spectrum-worker.js", import.meta.url), "utf8");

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
    assert.match(source, /await updateOfflineSpectrum\(frameIdx, fps, batchFrames\)/,
      name + " must obtain visualizer data in worker batches");
    assert.match(source, /configureAudionmixVideoEncoder\(videoEncoder/,
      name + " must use the shared hardware-first encoder selection");
  }

  assert.match(combined, /totalVideoFramesEncoded \/ fps/,
    "combined video timestamps must remain continuous across tracks");
  assert.match(single, /timestamp: Math\.round\(currentTime \* 1e6\)/,
    "single-track video timestamps must remain tied to media time");
  assert.match(html, /totalAudioSamplesEncoded \+= currentFrames/,
    "the original PCM audio sample count must remain unchanged");
  assert.equal((html.match(/configureAudionmixVideoEncoder\(videoEncoder/g) || []).length, 2,
    "both render paths must share the same encoder policy");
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

test("1024-point fallback FFT retains the 1024-value visualizer input", () => {
  const helperStart = html.indexOf("// 1024-point FFT halves render-time analysis work");
  const helperEnd = html.indexOf("function forceGarbageCollection()", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "offline FFT helper block must exist");
  const helperSource = html.slice(helperStart, helperEnd) +
    "\nglobalThis.__fftTest = { fillAudionmixOfflineSpectrum, AUDIONMIX_FFT_N, AUDIONMIX_FFT_HALF, AUDIONMIX_FFT_OUTPUT_BINS };";
  const context = vm.createContext({});
  vm.runInContext(helperSource, context, { timeout: 5000 });

  const { fillAudionmixOfflineSpectrum, AUDIONMIX_FFT_N, AUDIONMIX_FFT_HALF, AUDIONMIX_FFT_OUTPUT_BINS } = context.__fftTest;
  assert.equal(AUDIONMIX_FFT_N, 1024);
  assert.equal(AUDIONMIX_FFT_HALF, 512);
  assert.equal(AUDIONMIX_FFT_OUTPUT_BINS, 1024);

  const sampleRate = 48000;
  const samples = Float32Array.from(
    { length: sampleRate },
    (_, i) => Math.sin(2 * Math.PI * 440 * i / sampleRate) * 0.05
  );
  const output = new Uint8Array(AUDIONMIX_FFT_OUTPUT_BINS);
  for (let frame = 0; frame < 12; frame++) {
    fillAudionmixOfflineSpectrum([samples], sampleRate, 0.5 + frame / 30, output);
  }
  let peakIndex = 0;
  for (let i = 1; i < output.length; i++) {
    if (output[i] > output[peakIndex]) peakIndex = i;
  }
  const fftBin = 440 / (sampleRate / AUDIONMIX_FFT_N);
  const expectedOutputBin = fftBin * (AUDIONMIX_FFT_OUTPUT_BINS - 1) / (AUDIONMIX_FFT_HALF - 1);
  assert.ok(Math.abs(peakIndex - expectedOutputBin) <= 4,
    "440 Hz tone should remain in its correct interpolated frequency region");
  assert.ok(output[peakIndex] > 100,
    "offline spectrum should preserve a visible signal level");
});

test("spectrum worker calculates batched 440 Hz spectra without copying the full track", () => {
  let posted = null;
  const workerScope = {
    postMessage(message) {
      posted = message;
    }
  };
  const context = vm.createContext({ self: workerScope });
  vm.runInContext(workerSource, context, { timeout: 5000 });
  assert.equal(typeof workerScope.onmessage, "function");

  const sampleRate = 48000;
  const samples = Float32Array.from(
    { length: sampleRate },
    (_, i) => Math.sin(2 * Math.PI * 440 * i / sampleRate) * 0.05
  );
  workerScope.onmessage({
    data: {
      id: 7,
      startFrame: 24,
      fps: 30,
      frameCount: 3,
      sampleRate,
      totalSamples: samples.length,
      sourceStartSample: 0,
      channels: [samples]
    }
  });

  assert.equal(posted.id, 7);
  assert.equal(posted.outputBins, 1024);
  const output = new Uint8Array(posted.spectra);
  assert.equal(output.length, 3 * 1024, "worker must return one full spectrum for each requested frame");
  const lastFrame = output.subarray(2 * 1024);
  let peakIndex = 0;
  for (let i = 1; i < lastFrame.length; i++) {
    if (lastFrame[i] > lastFrame[peakIndex]) peakIndex = i;
  }
  const expected = (440 / (sampleRate / 1024)) * (1023 / 511);
  assert.ok(Math.abs(peakIndex - expected) <= 4, "worker must retain the source tone's frequency region");
  assert.ok(lastFrame[peakIndex] > 100, "worker spectrum should retain a visible signal level after smoothing");
});

test("single and combined renderers share real-time, hardware-preferred H.264 selection", async () => {
  const helperStart = html.indexOf("async function configureAudionmixVideoEncoder");
  const helperEnd = html.indexOf("function forceGarbageCollection()", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "shared encoder selector must exist");
  const helperSource = html.slice(helperStart, helperEnd) +
    "\nglobalThis.__selectEncoder = configureAudionmixVideoEncoder;";
  const context = vm.createContext({
    navigator: {
      mediaCapabilities: {
        encodingInfo: async () => ({ supported: true, powerEfficient: true, smooth: true })
      }
    },
    VideoEncoder: {
      isConfigSupported: async config => ({ supported: true, config })
    },
    performance: { now: () => 0 },
    console: { info() {} }
  });
  vm.runInContext(helperSource, context, { timeout: 5000 });
  const encoder = { configure(config) { this.config = config; } };
  const selected = await context.__selectEncoder(encoder, {
    width: 1920, height: 1080, fps: 30, bitrate: 5000000, bitrateMode: "variable"
  });
  assert.equal(selected.powerEfficient, true);
  assert.equal(encoder.config.hardwareAcceleration, "prefer-hardware");
  assert.equal(encoder.config.latencyMode, "realtime");
  assert.equal(selected.encoderPath, "hardware-preferred");
  assert.equal(helperSource.includes('hardwareAcceleration: "prefer-software"'), false,
    "the optimized engine must not explicitly choose software encoding");
});

test("render viewport stays black and single-track MP4 finalization avoids an in-memory fast-start rewrite", () => {
  const singleStart = html.indexOf("async function renderSingleTrack(trackIndex)");
  const singleEnd = html.indexOf("function cleanupRecordingState()", singleStart);
  assert.ok(singleStart >= 0 && singleEnd > singleStart, "single-track render function must exist");
  const single = html.slice(singleStart, singleEnd);

  assert.match(html, /#canvas-wrapper\.rendering-black-screen\s*\{\s*background:\s*#000\s*!important;/,
    "the preview viewport must be pure black during rendering");
  assert.match(html, /wrapper\.classList\.add\('rendering-black-screen'\)/,
    "render start must activate the black preview state");
  assert.match(html, /wrapper\.classList\.remove\('rendering-black-screen'\)/,
    "render cleanup must restore the normal preview state");
  assert.match(single, /new Mp4Muxer\.FileSystemWritableFileStreamTarget\(singleWritableStream\)/,
    "single-track output should stream directly to the selected folder when supported");
  assert.match(single, /fastStart:\s*false/,
    "single-track rendering must avoid the extra in-memory fast-start rewrite");
  assert.match(single, /await videoEncoder\.flush\(\)/,
    "video encoder output must be fully flushed before MP4 finalization");
  assert.match(single, /await audioEncoder\.flush\(\)/,
    "audio encoder output must be fully flushed before MP4 finalization");
  assert.match(single, /await singleWritableStream\.close\(\)/,
    "streamed MP4 file must be closed before reporting completion");
  assert.doesNotMatch(single, /await new Promise\(r => setTimeout\(r, (?:800|1000)\)\)/,
    "single-track finishing must not wait on artificial 0.8/1 second delays");
});

test("render completion status replaces MP4 finishing label as soon as the file is saved or download starts", () => {
  const combinedStart = html.indexOf("async function startCombinedRenderProcess()");
  const combinedEnd = html.indexOf("async function createAudionmixAudioEncoder", combinedStart);
  assert.ok(combinedStart >= 0 && combinedEnd > combinedStart, "combined renderer must exist");
  const combined = html.slice(combinedStart, combinedEnd);

  const singleStart = html.indexOf("async function renderSingleTrack(trackIndex)");
  const singleEnd = html.indexOf("function cleanupRecordingState()", singleStart);
  assert.ok(singleStart >= 0 && singleEnd > singleStart, "single renderer must exist");
  const single = html.slice(singleStart, singleEnd);

  const combinedDone = combined.indexOf("statusIndicator.textContent = 'RENDER SELESAI — UNDUHAN DIMULAI'");
  const combinedReport = combined.indexOf("await reportStudioRenderedBlob");
  assert.ok(combinedDone >= 0 && combinedReport > combinedDone, "combined download must show completed before proof hashing/reporting");

  const singleDone = single.indexOf("indicator.textContent = 'RENDER SELESAI — UNDUHAN DIMULAI'");
  const singleReport = single.lastIndexOf("await reportStudioRenderedBlob");
  assert.ok(singleDone >= 0 && singleReport > singleDone, "single-track download must show completed before proof hashing/reporting");

  const combinedClose = combined.lastIndexOf("await writableStream.close()");
  const combinedCloseStatus = combined.lastIndexOf("MP4 SELESAI — MENUTUP FILE...", combinedClose);
  const combinedSaved = combined.indexOf("Tersimpan:", combinedClose);
  assert.ok(combinedClose >= 0 && combinedCloseStatus >= 0 && combinedCloseStatus < combinedClose,
    "combined folder output must leave the MP4 muxing state before waiting for the file stream to close");
  assert.ok(combinedSaved > combinedClose, "combined folder output must display saved status after the stream closes");

  const singleClose = single.indexOf("await singleWritableStream.close()");
  const singleSaved = single.indexOf("Tersimpan:", singleClose);
  assert.ok(singleClose >= 0 && singleSaved > singleClose, "single-track folder output must display saved status after the stream closes");

  const combinedFolderHide = combined.indexOf("setRecordingIndicatorVisible(false)", combinedClose);
  assert.ok(combinedFolderHide > combinedClose,
    "combined folder output must hide the finishing overlay as soon as the file stream closes");
  const combinedDownload = combined.indexOf("statusIndicator.textContent = 'RENDER SELESAI — UNDUHAN DIMULAI'");
  const combinedDownloadHide = combined.indexOf("setRecordingIndicatorVisible(false)", combinedDownload);
  const combinedDownloadReport = combined.indexOf("await reportStudioRenderedBlob", combinedDownload);
  assert.ok(combinedDownload >= 0 && combinedDownloadHide > combinedDownload &&
    (combinedDownloadReport < 0 || combinedDownloadHide < combinedDownloadReport),
    "combined download must hide the overlay before proof reporting");

  const singleStreamHide = single.indexOf("setRecordingIndicatorVisible(false)", singleClose);
  const singleStreamReport = single.indexOf("await reportStudioRenderedBlob", singleClose);
  assert.ok(singleStreamHide > singleClose && singleStreamHide < singleStreamReport,
    "single-track streamed output must hide the overlay after close and before proof reporting");
  const singleProofReport = single.lastIndexOf("await reportStudioRenderedBlob");
  const singleHideBeforeReport = single.lastIndexOf("setRecordingIndicatorVisible(false)", singleProofReport);
  assert.ok(singleHideBeforeReport >= 0 && singleHideBeforeReport < singleProofReport,
    "single-track file output must hide the overlay before proof hashing/reporting");
});

test("render status overlay is forcibly hidden after cleanup and can be shown again for the next render", () => {
  const helperStart = html.indexOf("function setRecordingIndicatorVisible(visible)");
  const helperEnd = html.indexOf("function cleanupRecordingState()", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "shared render-indicator visibility helper must exist");
  const helper = html.slice(helperStart, helperEnd) + "\nglobalThis.__setRecordingIndicatorVisible = setRecordingIndicatorVisible;";
  const indicatorMarkup = html.match(/<div id="recording-indicator" class="([^"]*)"/);
  assert.ok(indicatorMarkup, "render indicator markup must exist");
  assert.equal(indicatorMarkup[1].split(/\s+/).includes("flex"), false,
    "the hidden render indicator must not also carry the conflicting flex display utility");

  const classNames = new Set(["hidden", "flex"]);
  const inlineStyles = {};
  const attributes = {};
  const indicator = {
    classList: {
      add(name) { classNames.add(name); },
      remove(name) { classNames.delete(name); },
      contains(name) { return classNames.has(name); }
    },
    style: {
      setProperty(name, value, priority) { inlineStyles[name] = { value, priority }; }
    },
    setAttribute(name, value) { attributes[name] = value; }
  };
  const context = vm.createContext({ document: { getElementById: id => id === "recording-indicator" ? indicator : null } });
  vm.runInContext(helper, context, { timeout: 5000 });

  context.__setRecordingIndicatorVisible(false);
  assert.equal(classNames.has("hidden"), true, "cleanup must restore the hidden utility");
  assert.deepEqual(inlineStyles.display, { value: "none", priority: "important" },
    "inline !important display:none must win over any stylesheet display rule");
  assert.deepEqual(inlineStyles.visibility, { value: "hidden", priority: "important" });
  assert.equal(attributes["aria-hidden"], "true");

  context.__setRecordingIndicatorVisible(true);
  assert.equal(classNames.has("hidden"), false, "the next render must remove the hidden utility");
  assert.deepEqual(inlineStyles.display, { value: "flex", priority: "important" },
    "the next render must explicitly restore the overlay display");
  assert.deepEqual(inlineStyles.visibility, { value: "visible", priority: "important" });
  assert.equal(attributes["aria-hidden"], "false");

  const cleanup = html.slice(helperEnd, html.indexOf("document.getElementById('btnRekam').addEventListener", helperEnd));
  assert.ok(cleanup.indexOf("setRecordingIndicatorVisible(false)") >= 0 &&
    cleanup.indexOf("setRecordingIndicatorVisible(false)") < cleanup.indexOf("disposeAudionmixOfflineSpectrumReader()"),
    "cleanup must hide the overlay before any other cleanup operation can fail");

  const batchStart = html.indexOf("async function startBatchRenderProcess()");
  const combinedStart = html.indexOf("async function startCombinedRenderProcess()");
  assert.match(html.slice(batchStart, combinedStart),
    /setRecordingIndicatorVisible\(true\)/, "separate rendering must explicitly show the overlay");
  const combinedEnd = html.indexOf("async function createAudionmixAudioEncoder", combinedStart);
  assert.match(html.slice(combinedStart, combinedEnd),
    /setRecordingIndicatorVisible\(true\)/, "combined rendering must explicitly show the overlay");
});

test("live preview returns immediately after MP4 muxing and before stream close completes", () => {
  const helperStart = html.indexOf("function setRecordingIndicatorVisible(visible)");
  const helperEnd = html.indexOf("function cleanupRecordingState()", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "render visibility and preview restoration helpers must exist");
  const helperSource = html.slice(helperStart, helperEnd) +
    "\nglobalThis.__restoreAudionmixPreview = restoreAudionmixPreviewAfterEncoding;";

  const indicatorClasses = new Set(["hidden"]);
  const indicatorStyles = {};
  const indicator = {
    classList: {
      add(name) { indicatorClasses.add(name); },
      remove(name) { indicatorClasses.delete(name); }
    },
    style: {
      setProperty(name, value, priority) { indicatorStyles[name] = { value, priority }; }
    },
    setAttribute() {}
  };
  const wrapperClasses = new Set(["rendering-black-screen"]);
  const previewCalls = [];
  const context = vm.createContext({
    canvas: { offscreen: true },
    ctx: { offscreen: true },
    isOfflineRendering: true,
    isRecording: true,
    realtimeAnalyser: { frequencyBinCount: 1024 },
    analyser: null,
    dataArray: null,
    wrapper: {
      classList: {
        remove(name) { wrapperClasses.delete(name); previewCalls.push("remove:" + name); }
      }
    },
    document: { getElementById: id => id === "recording-indicator" ? indicator : null },
    Uint8Array
  });
  vm.runInContext(helperSource, context, { timeout: 5000 });
  const previewCanvas = { style: { display: "none" } };
  const previewContext = { preview: true };
  context.__restoreAudionmixPreview(previewCanvas, previewContext);

  assert.equal(context.canvas, previewCanvas, "the visible HTML canvas must be restored");
  assert.equal(context.ctx, previewContext, "the visible canvas context must be restored");
  assert.equal(previewCanvas.style.display, "block", "the preview canvas must be displayed again");
  assert.equal(wrapperClasses.has("rendering-black-screen"), false, "the black render backdrop must be removed");
  assert.equal(context.isOfflineRendering, false, "the preview frame loop must resume");
  assert.equal(context.isRecording, false, "the offline recording flag must be cleared");
  assert.equal(context.dataArray.length, 1024, "the live analyser buffer must be restored");
  assert.equal(indicatorClasses.has("hidden"), true, "the blocking render status must be hidden");
  assert.deepEqual(indicatorStyles.display, { value: "none", priority: "important" });

  const combinedStart = html.indexOf("async function startCombinedRenderProcess()");
  const singleStart = html.indexOf("async function renderSingleTrack(trackIndex)");
  const combinedEnd = html.indexOf("async function createAudionmixAudioEncoder", combinedStart);
  const singleEnd = html.indexOf("function setRecordingIndicatorVisible(visible)", singleStart);
  const combined = html.slice(combinedStart, singleStart);
  const single = html.slice(singleStart, singleEnd);

  const combinedFinalize = combined.indexOf("muxer.finalize()");
  const combinedRestore = combined.indexOf("restoreAudionmixPreviewAfterEncoding(originalCanvas, originalCtx)", combinedFinalize);
  const combinedClose = combined.lastIndexOf("await writableStream.close()");
  assert.ok(combinedFinalize >= 0 && combinedRestore > combinedFinalize && combinedClose > combinedRestore,
    "combined preview must return after muxer finalization and before waiting for folder close");

  const singleFinalize = single.indexOf("muxer.finalize()");
  const singleRestore = single.indexOf("restoreAudionmixPreviewAfterEncoding(originalCanvas, originalCtx)", singleFinalize);
  const singleClose = single.indexOf("await singleWritableStream.close()");
  assert.ok(singleFinalize >= 0 && singleRestore > singleFinalize && singleClose > singleRestore,
    "single-track preview must return after muxer finalization and before waiting for folder close");
});
