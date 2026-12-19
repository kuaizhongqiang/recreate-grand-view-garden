/**
 * Shared harness for the Stage 1 reliability and accessibility browser checks.
 * Dependency-free apart from Node built-ins and the existing Playwright helper;
 * it adds run-scenario reporting, diagnostics capture, failure artifacts and CLI
 * parsing. It performs no application changes and no network I/O of its own.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DIST = path.join(ROOT, 'dist');
export const ARTIFACTS = path.join(ROOT, 'test-results');

export function parseCli(argv = process.argv.slice(2)) {
  let channel = process.env.GVG_E2E_BROWSER ?? 'edge';
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--browser' && argv[index + 1]) {
      channel = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--browser=')) {
      channel = arg.slice('--browser='.length);
    } else if (arg === '--help' || arg === '-h') {
      return { channel: null, help: true };
    }
  }
  if (channel !== 'edge' && channel !== 'chrome') {
    throw new Error('Unsupported browser "' + channel + '". Use --browser=edge or --browser=chrome.');
  }
  return { channel, help: false };
}

export function printUsage(title) {
  process.stdout.write(
    title + '\n' +
      'Usage: node scripts/e2e/' + title + ' [--browser=edge|chrome]\n' +
      '  --browser  Installed Microsoft Edge (default) or Google Chrome. GVG_E2E_BROWSER is the fallback.\n' +
      '  Reports are written under test-results/ as JSON; failures also save PNG and HTML captures.\n',
  );
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function serializeError(error) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack ?? null,
      code: typeof error.code === 'string' ? error.code : null,
      actual: 'actual' in error ? jsonSafe(error.actual) : undefined,
      expected: 'expected' in error ? jsonSafe(error.expected) : undefined,
    };
  }
  return { name: 'Error', message: String(error), stack: null };
}

export function jsonSafe(value) {
  if (value === undefined) return null;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return String(value);
  }
}

export function writeReport(fileName, report) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const target = path.join(ARTIFACTS, fileName);
  fs.writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
  return target;
}

export async function captureFailure(page, baseName) {
  if (!page || page.isClosed()) return null;
  const result = { screenshot: null, html: null };
  try {
    const screenshotPath = path.join(ARTIFACTS, baseName + '-failure.png');
    await page.screenshot({ path: screenshotPath, fullPage: true, timeout: 8000 });
    result.screenshot = screenshotPath;
  } catch {
    // Capture is best effort; the assertion failure is still reported.
  }
  try {
    const htmlPath = path.join(ARTIFACTS, baseName + '-failure.html');
    fs.writeFileSync(htmlPath, await page.content());
    result.html = htmlPath;
  } catch {
    // Capture is best effort.
  }
  return result;
}

/**
 * Collect console, pageerror, failed-request, request and websocket facts for one
 * page. Expected, deliberately injected failures can be classified by callback;
 * everything else stays in the failure arrays asserted by assertClean().
 */
export class Diagnostics {
  constructor(page, options = {}) {
    this.consoleErrors = [];
    this.expectedConsoleErrors = [];
    this.consoleWarnings = [];
    this.pageErrors = [];
    this.failedRequests = [];
    this.expectedFailedRequests = [];
    this.requests = [];
    this.responses = [];
    this.websockets = [];
    page.on('console', (message) => {
      const entry = { type: message.type(), text: message.text(), url: message.location()?.url ?? null };
      if (message.type() === 'error') {
        if (options.allowConsoleError && options.allowConsoleError(entry)) this.expectedConsoleErrors.push(entry);
        else this.consoleErrors.push(entry);
      } else if (message.type() === 'warning') {
        this.consoleWarnings.push(entry);
      }
    });
    page.on('pageerror', (error) => {
      this.pageErrors.push({ name: error.name, message: error.message, stack: error.stack ?? null });
    });
    page.on('requestfailed', (request) => {
      const entry = {
        url: request.url(),
        method: request.method(),
        resourceType: request.resourceType(),
        errorText: request.failure()?.errorText ?? null,
      };
      if (options.allowRequestFailed && options.allowRequestFailed(entry)) this.expectedFailedRequests.push(entry);
      else this.failedRequests.push(entry);
    });
    page.on('request', (request) => {
      this.requests.push({ method: request.method(), resourceType: request.resourceType(), url: request.url() });
    });
    page.on('response', (response) => {
      this.responses.push({ status: response.status(), url: response.url() });
    });
    page.on('websocket', (socket) => this.websockets.push(socket.url()));
  }

  assertNoPageErrors(context = '') {
    assert.deepEqual(
      this.pageErrors,
      [],
      (context ? context + ': ' : '') + 'unhandled page errors: ' + JSON.stringify(this.pageErrors),
    );
  }

  assertClean(context = '') {
    assert.deepEqual(
      this.pageErrors,
      [],
      (context ? context + ': ' : '') + 'unhandled page errors: ' + JSON.stringify(this.pageErrors),
    );
    assert.deepEqual(
      this.consoleErrors,
      [],
      (context ? context + ': ' : '') + 'unexpected console errors: ' + JSON.stringify(this.consoleErrors),
    );
    assert.deepEqual(
      this.failedRequests,
      [],
      (context ? context + ': ' : '') + 'unexpected failed requests: ' + JSON.stringify(this.failedRequests),
    );
    assert.deepEqual(this.websockets, [], (context ? context + ': ' : '') + 'unexpected websocket connections');
  }

  summary() {
    return {
      consoleErrors: this.consoleErrors,
      expectedConsoleErrors: this.expectedConsoleErrors,
      consoleWarnings: this.consoleWarnings,
      pageErrors: this.pageErrors,
      failedRequests: this.failedRequests,
      expectedFailedRequests: this.expectedFailedRequests,
      websockets: this.websockets,
      requests: this.requests,
      responses: this.responses,
    };
  }
}

/**
 * Run one named scenario with timed steps. A thrown assertion fails that scenario
 * (capturing a screenshot and HTML when a page is attached) and is re-thrown so
 * later scenarios can still run; finalizeSuite() decides the process exit code.
 */
export async function runScenario(suite, name, fn, options = {}) {
  const scenario = {
    name,
    status: 'running',
    steps: [],
    evidence: {},
    durationMs: 0,
    failure: null,
  };
  const startedAt = performance.now();
  const state = {
    page: null,
    failureBase: options.failureBase ?? name.replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
    contexts: [],
    cleanups: [],
    failed: false,
    track(context) {
      state.contexts.push(context);
      return context;
    },
    onCleanup(cleanup) {
      state.cleanups.push(cleanup);
    },
  };
  const step = async (label, body) => {
    const stepStarted = performance.now();
    try {
      const evidence = await body();
      scenario.steps.push({
        name: label,
        status: 'passed',
        durationMs: round(performance.now() - stepStarted, 1),
        evidence: jsonSafe(evidence),
      });
      process.stdout.write('  ok  ' + label + ' (' + round(performance.now() - stepStarted, 1) + ' ms)\n');
      return evidence;
    } catch (error) {
      scenario.steps.push({
        name: label,
        status: 'failed',
        durationMs: round(performance.now() - stepStarted, 1),
        error: serializeError(error),
      });
      state.failed = true;
      if (error && typeof error === 'object' && !error.stepName) error.stepName = label;
      throw error;
    }
  };
  try {
    await fn({ step, evidence: scenario.evidence, state });
    scenario.status = 'passed';
    process.stdout.write('PASS ' + name + '\n');
  } catch (error) {
    scenario.status = 'failed';
    scenario.failure = { step: error?.stepName ?? null, ...serializeError(error) };
    // Capture before cleanup closes the page/context so failures always leave evidence.
    scenario.artifacts = await captureFailure(state.page, state.failureBase);
    process.stdout.write('FAIL ' + name + (scenario.failure.step ? ' > ' + scenario.failure.step : '') + ': ' + scenario.failure.message + '\n');
  } finally {
    for (const cleanup of state.cleanups.reverse()) {
      try {
        await cleanup();
      } catch {
        // Cleanup is best effort; the scenario result is already recorded.
      }
    }
    for (const context of state.contexts) {
      try {
        await context.close();
      } catch {
        // Cleanup is best effort.
      }
    }
  }
  scenario.durationMs = round(performance.now() - startedAt, 1);
  suite.scenarios.push(scenario);
  return scenario;
}

export function suiteSummary(suite) {
  const failedScenarios = suite.scenarios.filter((scenario) => scenario.status !== 'passed');
  const passedSteps = suite.scenarios.reduce(
    (total, scenario) => total + scenario.steps.filter((step) => step.status === 'passed').length,
    0,
  );
  const failedSteps = suite.scenarios.reduce(
    (total, scenario) => total + scenario.steps.filter((step) => step.status === 'failed').length,
    0,
  );
  return {
    passed: failedScenarios.length === 0,
    scenarios: { total: suite.scenarios.length, passed: suite.scenarios.length - failedScenarios.length, failed: failedScenarios.length },
    steps: { passed: passedSteps, failed: failedSteps },
    failedScenarios: failedScenarios.map((scenario) => ({
      name: scenario.name,
      step: scenario.failure?.step ?? null,
      error: scenario.failure ? { name: scenario.failure.name, message: scenario.failure.message } : null,
    })),
  };
}

export function printFailureDetails(suite) {
  for (const scenario of suite.scenarios) {
    if (scenario.status === 'passed') continue;
    process.stderr.write('\nFAILED ' + scenario.name + (scenario.failure?.step ? ' > ' + scenario.failure.step : '') + '\n');
    process.stderr.write((scenario.failure?.stack ?? scenario.failure?.message ?? 'unknown failure') + '\n');
    if (scenario.artifacts) {
      process.stderr.write('artifacts: ' + JSON.stringify(scenario.artifacts) + '\n');
    }
  }
}

export function assertDistBuilt() {
  assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'dist/index.html is missing. Run npm run build before the browser checks.');
}

export function formatBytes(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2) + ' MiB';
}
