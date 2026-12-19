import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const COMMON_PATHS = {
  edge: [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ],
  chrome: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ],
};

export function findInstalledBrowser(channel) {
  if (process.env.GVG_BROWSER_PATH) return process.env.GVG_BROWSER_PATH;
  const localAppData = process.env.LOCALAPPDATA;
  const candidates = [...(COMMON_PATHS[channel] ?? [])];
  if (channel === 'chrome' && localAppData) {
    candidates.unshift(path.join(localAppData, 'Google/Chrome/Application/chrome.exe'));
  }
  if (channel === 'edge' && localAppData) {
    candidates.unshift(path.join(localAppData, 'Microsoft/Edge/Application/msedge.exe'));
  }
  if (channel === 'chromium') {
    candidates.push(chromium.executablePath());
  }
  return candidates.find((candidate) => {
    try {
      return fs.existsSync(candidate);
    } catch {
      return false;
    }
  }) ?? null;
}

export async function launchInstalledBrowser(channel = 'edge', options = {}) {
  const executablePath = findInstalledBrowser(channel);
  if (!executablePath) {
    throw new Error('No installed ' + channel + ' browser was found. Set GVG_BROWSER_PATH to its executable.');
  }
  const browser = await chromium.launch({
    executablePath,
    headless: options.headless !== false,
    args: [
      '--disable-dev-shm-usage',
      '--ignore-gpu-blocklist',
      ...(options.software || process.env.GVG_E2E_SOFTWARE === '1'
        ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
        : []),
      ...(options.args ?? []),
    ],
  });
  const version = browser.version();
  return { browser, executablePath, version, channel };
}

export function describeHost() {
  return {
    platform: process.platform,
    release: process.getBuiltinModule?.('node:os')?.release?.() ?? undefined,
    node: process.version,
    cpus: process.getBuiltinModule?.('node:os')?.cpus?.().length ?? undefined,
    totalMemory: process.getBuiltinModule?.('node:os')?.totalmem?.() ?? undefined,
  };
}
