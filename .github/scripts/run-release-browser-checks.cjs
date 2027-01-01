'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const evidenceDirectory = path.resolve(__dirname, '../../browser-smoke-artifacts');
const appearanceAndRevenue = [
  'article-css-smoke.cjs',
  'article-design-smoke.cjs',
  'mobile-region-layout-smoke.cjs',
  'browser-revenue-smoke.cjs',
  'embed-widget-smoke.cjs',
];

// Normal successful production runs take about 2–3 minutes altogether. Keep
// generous per-process deadlines, while reserving time for the existing
// in-job rollback before the overall 50-minute job timeout. No suite is skipped.
const coreDeadlineMs = 8 * 60 * 1000;
const secondaryDeadlineMs = 5 * 60 * 1000;

function runBrowserProcess(filename, args, {
  timeoutMs,
  label = path.basename(filename),
  evidence = evidenceDirectory,
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError('A positive browser deadline is required');
  const started = Date.now();
  const group = process.platform !== 'win32';
  console.log(`[browser] start ${label} (deadline ${timeoutMs / 1000}s)`);
  return new Promise((resolve, reject) => {
    // The production runner is Linux. An independent process group lets a
    // timeout stop the actual Chromium descendants too, not merely Node.
    const child = spawn(process.execPath, [filename, ...args], { stdio: 'inherit', detached: group });
    let timedOut = false;
    let timer;
    const clearDeadline = () => clearTimeout(timer);
    child.once('error', error => { clearDeadline(); reject(error); });
    child.once('close', (code, signal) => {
      clearDeadline();
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`[browser] ${label} ${seconds}s (${signal || code})`);
      // Even a zero exit racing a fired deadline is not a verified result.
      if (timedOut) reject(new Error(`${label} exceeded its ${timeoutMs / 1000}s deadline (BROWSER_TIMEOUT)`));
      else if (code === 0) resolve();
      else reject(new Error(`${label} failed (${signal || code})`));
    });
    timer = setTimeout(() => {
      timedOut = true;
      console.error(`[browser] BROWSER_TIMEOUT ${label}; stopping its process group before recovery`);
      try {
        fs.mkdirSync(evidence, { recursive: true });
        fs.writeFileSync(path.join(evidence, `timeout-${path.basename(label)}.json`), JSON.stringify({
          script: label, timeoutMs, elapsedMs: Date.now() - started, classification: 'BROWSER_TIMEOUT'
        }, null, 2) + '\n');
      } catch (error) {
        console.error(`[browser] could not write timeout evidence: ${error.message}`);
      }
      // No retry and no pass on timeout. Wait for child close as usual, while
      // the existing allSettled waits for the other independent suite.
      try {
        if (group && child.pid) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') {
          console.error(`[browser] group stop failed: ${error.message}`);
          child.kill('SIGKILL');
        }
      }
    }, timeoutMs);
  });
}

function runScript(script, args = []) {
  return runBrowserProcess(path.join(__dirname, script), args, {
    label: script,
    timeoutMs: script === 'browser-smoke.cjs' ? coreDeadlineMs : secondaryDeadlineMs,
  });
}

async function runReleaseChecks(directory = evidenceDirectory, run = runScript) {
  // 各検査は固有のファイル名で出力する。並行起動の前に一度だけ前回の証跡を消す。
  fs.rmSync(directory, { recursive: true, force: true });
  fs.mkdirSync(directory, { recursive: true });
  async function runAppearanceAndRevenue() {
    for (const script of appearanceAndRevenue) await run(script);
  }
  const results = await Promise.allSettled([
    run('browser-smoke.cjs', ['--release']),
    runAppearanceAndRevenue(),
  ]);
  // 失敗時も相手のChromiumが終了してから証跡の保管・復旧へ進む。
  const errors = results.filter(result => result.status === 'rejected').map(result => result.reason);
  if (errors.length) throw new AggregateError(errors, 'Production browser checks failed');
}

if (require.main === module) {
  runReleaseChecks().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { runReleaseChecks, runBrowserProcess, coreDeadlineMs, secondaryDeadlineMs };
