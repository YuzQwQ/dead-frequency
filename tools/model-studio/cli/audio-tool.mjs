#!/usr/bin/env node
/**
 * 音频分析与转换（无 ffmpeg）。
 *
 *   node tools/model-studio/cli/audio-tool.mjs analyze a.mp3 b.wav [--segments]
 *   node tools/model-studio/cli/audio-tool.mjs convert in.mp3 --out out.wav \
 *        [--gain 2.0] [--from 0.0] [--to 1.2] [--mono]
 *
 * 为什么不用 ffmpeg：项目只装了 playwright。这里借 headless Chromium 的
 * Web Audio 做解码，在页面里完成裁剪 / 增益 / 单声道混合 / 16-bit 编码，
 * node 只负责读写文件。
 *
 * analyze 会打印峰值、RMS、20ms 包络柱状图；--segments 还会按静音切段，
 * 方便定位换弹录音里「弹匣插入 / 拉栓」各在哪一段。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const mode = args[0];
const flags = {};
const positional = [];
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--segments' || args[i] === '--mono') { flags[args[i].slice(2)] = true; continue; }
  if (args[i].startsWith('--')) { flags[args[i].slice(2)] = args[i + 1]; i += 1; }
  else positional.push(args[i]);
}
if (!mode || (mode !== 'analyze' && mode !== 'convert') || !positional.length) {
  console.error('用法：\n  audio-tool.mjs analyze <in...> [--segments]\n  audio-tool.mjs convert <in> --out <out.wav> [--gain 2] [--from 0] [--to 1.2] [--mono]');
  process.exit(1);
}

const cache = resolve('.browser');
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(cache)) process.env.PLAYWRIGHT_BROWSERS_PATH = cache;
/* 必须动态 import：Playwright 在模块加载时就把浏览器路径固定下来了 */
const { chromium } = await import('playwright');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');

const read = file => readFileSync(file).toString('base64');

const analyse = (file, segments) => page.evaluate(async ({ b64, segments }) => {
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const ctx = new OfflineAudioContext(1, 1, 44100);
  const buf = await ctx.decodeAudioData(bin.buffer);
  const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  let peak = 0, sum = 0, n = 0, clipped = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) {
    const v = ch[i], a = Math.abs(v);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    sum += v * v; n++;
  }
  const win = Math.max(1, Math.round(buf.sampleRate * .01));
  const env = [];
  for (let start = 0; start < buf.length; start += win) {
    let s = 0, c = 0;
    for (let i = start; i < Math.min(buf.length, start + win); i++)
      for (const ch of channels) { s += ch[i] * ch[i]; c++; }
    env.push(Math.sqrt(s / Math.max(1, c)));
  }
  return { duration: buf.duration, sampleRate: buf.sampleRate, channels: buf.numberOfChannels,
    peak, rms: Math.sqrt(sum / Math.max(1, n)), clipped, env, segments: !!segments };
}, { b64: read(file), segments });

const db = v => (v <= 0 ? '-inf' : (20 * Math.log10(v)).toFixed(1)).padStart(6);

const spark = (env) => {
  const chars = ' ▁▂▃▄▅▆▇█';
  const max = Math.max(...env, 1e-6);
  /* 压缩动态：开方后映射，尾部的小声音也能看见 */
  return env.map(v => chars[Math.min(8, Math.round(Math.sqrt(v / max) * 8))]).join('');
};

const cutSegments = (env, step) => {
  const max = Math.max(...env, 1e-9);
  const gate = max * .06;
  const out = [];
  let start = -1;
  for (let i = 0; i < env.length; i++) {
    const loud = env[i] >= gate;
    if (loud && start < 0) start = i;
    if (!loud && start >= 0) {
      if ((i - start) * step >= .03) out.push([start * step, i * step]);
      start = -1;
    }
  }
  if (start >= 0) out.push([start * step, env.length * step]);
  return out;
};

if (mode === 'analyze') {
  for (const file of positional) {
    try {
      const a = await analyse(file, flags.segments);
      const bar = spark(a.env);
      console.log(`\n${file}`);
      console.log(`  时长 ${a.duration.toFixed(3)}s · ${a.sampleRate}Hz · ${a.channels}ch · 峰值 ${db(a.peak)}dBFS · RMS ${db(a.rms)}dBFS${a.clipped ? ` · 削波 ${a.clipped}` : ''}`);
      /* 10ms 一格，每行 100 格（约 1 秒），长文件自动换行 */
      for (let i = 0; i < bar.length; i += 100) console.log('  ' + bar.slice(i, i + 100));
      if (a.segments) {
        const segs = cutSegments(a.env, .01);
        console.log(`  静音切段（门限峰值 6%，共 ${segs.length} 段）：`);
        for (const [s, e] of segs) {
          /* 段内峰值与 RMS：用来判断哪一段是「拉栓」这种短促金属声 */
          const i0 = Math.floor(s / .01), i1 = Math.ceil(e / .01);
          const slice = a.env.slice(i0, i1);
          console.log(`    ${s.toFixed(3)} – ${e.toFixed(3)}s  (${(e - s).toFixed(3)}s)  峰值段 ${db(Math.max(...slice))}dBFS`);
        }
      }
    } catch (error) {
      console.error(`${file}: ${error.message}`);
    }
  }
}

if (mode === 'convert') {
  if (!flags.out) { console.error('convert 需要 --out'); process.exit(1); }
  const gain = Number(flags.gain ?? 1);
  const from = Number(flags.from ?? 0);
  const to = flags.to === undefined ? null : Number(flags.to);
  const mono = !!flags.mono;
  const result = await page.evaluate(async ({ b64, gain, from, to, mono }) => {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const buf = await ctx.decodeAudioData(bin.buffer);
    const start = Math.max(0, Math.floor(from * buf.sampleRate));
    const end = Math.min(buf.length, to === null ? buf.length : Math.floor(to * buf.sampleRate));
    const length = Math.max(0, end - start);
    const outCh = mono ? 1 : buf.numberOfChannels;
    const channels = Array.from({ length: outCh }, () => new Float32Array(length));
    for (let i = 0; i < length; i++) {
      if (mono) {
        let sum = 0;
        for (let c = 0; c < buf.numberOfChannels; c++) sum += buf.getChannelData(c)[start + i];
        channels[0][i] = sum / buf.numberOfChannels;
      } else {
        for (let c = 0; c < outCh; c++) channels[c][i] = buf.getChannelData(c)[start + i];
      }
    }
    /* 先整体乘增益，再做过零峰值检测；若超 0.999 就整体回缩，宁可少给也不削波 */
    let peak = 0;
    for (const ch of channels) for (let i = 0; i < length; i++) {
      ch[i] *= gain;
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
    const trim = peak > .999 ? .999 / peak : 1;
    let clipped = 0;
    const data = new DataView(new ArrayBuffer(44 + length * outCh * 2));
    const writeText = (offset, text) => { for (let i = 0; i < text.length; i++) data.setUint8(offset + i, text.charCodeAt(i)); };
    writeText(0, 'RIFF'); data.setUint32(4, 36 + length * outCh * 2, true); writeText(8, 'WAVE');
    writeText(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true);
    data.setUint16(22, outCh, true); data.setUint32(24, buf.sampleRate, true);
    data.setUint32(28, buf.sampleRate * outCh * 2, true); data.setUint16(32, outCh * 2, true); data.setUint16(34, 16, true);
    writeText(36, 'data'); data.setUint32(40, length * outCh * 2, true);
    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < outCh; c++) {
        let v = channels[c][i] * trim;
        if (v > 1) { v = 1; clipped++; } else if (v < -1) { v = -1; clipped++; }
        data.setInt16(offset, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        offset += 2;
      }
    }
    const bytes = new Uint8Array(data.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { b64: btoa(text), duration: length / buf.sampleRate, sampleRate: buf.sampleRate,
      channels: outCh, peak: Math.min(peak, .999), gainApplied: gain * trim, clipped };
  }, { b64: read(positional[0]), gain, from, to, mono });
  writeFileSync(flags.out, Buffer.from(result.b64, 'base64'));
  console.log(`${flags.out}  ${result.duration.toFixed(3)}s · ${result.sampleRate}Hz · ${result.channels}ch · ` +
    `实际增益 ×${result.gainApplied.toFixed(2)} · 峰值 ${db(result.peak)}dBFS${result.clipped ? ` · 削波 ${result.clipped}` : ''}`);
}

await browser.close();
