/**
 * Browser-safe Stage 1 content package loading.
 *
 * load() runs: fetch -> HTTP status check -> response text -> JSON parse ->
 * validateContentPackage. A newer load supersedes an older one and cancel()
 * aborts the active request; neither can let a stale result resolve.
 */
import { validateContentPackage } from './validate.ts';
import type { ValidationError, WorldManifest } from './types.ts';

export type ContentLoadErrorCode = 'network' | 'http' | 'json' | 'validation' | 'cancelled' | 'stale';

export interface ContentLoadErrorInfo {
  code: ContentLoadErrorCode;
  file: string;
  errors?: ValidationError[];
  status?: number;
  cause?: unknown;
}

/** Error raised for every failed, cancelled or superseded content load. */
export class ContentLoadError extends Error {
  readonly code: ContentLoadErrorCode;
  readonly file: string;
  readonly errors?: ValidationError[];
  readonly status?: number;

  constructor(message: string, info: ContentLoadErrorInfo) {
    super(message, info.cause !== undefined ? { cause: info.cause } : undefined);
    this.name = 'ContentLoadError';
    this.code = info.code;
    this.file = info.file;
    if (info.errors !== undefined) this.errors = info.errors;
    if (info.status !== undefined) this.status = info.status;
  }
}

export function isContentLoadError(value: unknown): value is ContentLoadError {
  return value instanceof ContentLoadError;
}

export const DEFAULT_CONTENT_PACKAGE_PATH = 'content/dev-sandbox/world.json';

function defaultBaseUrl(): string {
  // Resolve against the served document rather than a build-time env cast:
  // a runtime cast prevents Vite replacement and breaks subpath deployments.
  // Node contract tests have no document and keep the root-relative or explicit
  // base URL forms used by callers.
  if (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI.length > 0) {
    try {
      return new URL('./', document.baseURI).href;
    } catch {
      return '/';
    }
  }
  return '/';
}

/**
 * Join the Vite base URL with the package path. Absolute URLs, roots and
 * deployment subpaths such as "/garden/" are all supported.
 */
export function resolveContentUrl(
  baseUrl: string = defaultBaseUrl(),
  packagePath: string = DEFAULT_CONTENT_PACKAGE_PATH,
): string {
  if (new RegExp('^[a-zA-Z][a-zA-Z0-9+.-]*://').test(packagePath)) return packagePath;
  const normalizedPath = packagePath.replace(new RegExp('^/+'), '');
  if (baseUrl.length === 0) return normalizedPath;
  const withSlash = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  return withSlash + normalizedPath;
}

export interface ContentPackageLoaderOptions {
  /** Explicit package URL. When omitted it is resolved from baseUrl. */
  url?: string;
  /** Base URL used with the default package path (defaults to Vite BASE_URL). */
  baseUrl?: string;
  /** Injectable fetch implementation for tests and non-browser hosts. */
  fetchImpl?: typeof fetch;
  /** File label attached to errors; defaults to the URL or package path. */
  fileLabel?: string;
}

interface ActiveLoad {
  controller: AbortController;
  rejectWith: (code: 'stale' | 'cancelled') => void;
}

function abortMessage(code: 'stale' | 'cancelled', file: string): string {
  if (code === 'stale') return '内容包加载已被更新的请求取代（' + file + '）。';
  return '内容包加载已取消（' + file + '）。';
}

export class ContentPackageLoader {
  private readonly url: string;
  private readonly fileLabel: string;
  private readonly fetchImpl: typeof fetch | undefined;
  private active: ActiveLoad | null = null;

  constructor(options: ContentPackageLoaderOptions = {}) {
    const url = options.url;
    this.url = url !== undefined ? url : resolveContentUrl(options.baseUrl);
    this.fileLabel = options.fileLabel !== undefined
      ? options.fileLabel
      : url !== undefined ? url : DEFAULT_CONTENT_PACKAGE_PATH;
    this.fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  }

  /** Load and validate the package. Supersedes any load already in flight. */
  load(signal?: AbortSignal): Promise<WorldManifest> {
    this.supersedeActive();

    const controller = new AbortController();
    const active: ActiveLoad = {
      controller,
      rejectWith: () => {},
    };

    return new Promise<WorldManifest>((resolve, reject) => {
      let done = false;
      let removeExternalAbort: (() => void) | null = null;

      const finalize = (): void => {
        done = true;
        if (removeExternalAbort !== null) {
          removeExternalAbort();
          removeExternalAbort = null;
        }
        if (this.active === active) this.active = null;
      };

      const failWith = (error: ContentLoadError): void => {
        if (done) return;
        finalize();
        reject(error);
      };

      active.rejectWith = (code: 'stale' | 'cancelled'): void => {
        if (done) return;
        controller.abort();
        failWith(new ContentLoadError(abortMessage(code, this.fileLabel), { code, file: this.fileLabel }));
      };

      this.active = active;

      if (signal !== undefined) {
        if (signal.aborted) {
          active.rejectWith('cancelled');
          return;
        }
        const onExternalAbort = (): void => {
          active.rejectWith('cancelled');
        };
        signal.addEventListener('abort', onExternalAbort, { once: true });
        removeExternalAbort = () => {
          signal.removeEventListener('abort', onExternalAbort);
        };
      }

      const succeedWith = (value: WorldManifest): void => {
        if (done) return;
        finalize();
        resolve(value);
      };

      void this.run(active, succeedWith, failWith);
    });
  }

  /** Cancel the active load, if any. Its promise rejects with code "cancelled". */
  cancel(): void {
    const active = this.active;
    if (active === null) return;
    this.active = null;
    active.controller.abort();
    active.rejectWith('cancelled');
  }

  private supersedeActive(): void {
    const active = this.active;
    if (active === null) return;
    this.active = null;
    active.controller.abort();
    active.rejectWith('stale');
  }

  private async run(
    active: ActiveLoad,
    onSuccess: (value: WorldManifest) => void,
    onError: (error: ContentLoadError) => void,
  ): Promise<void> {
    const fetchImpl = this.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
    if (fetchImpl === undefined) {
      onError(new ContentLoadError('无法加载内容包：当前环境不支持网络请求（' + this.fileLabel + '）。', { code: 'network', file: this.fileLabel }));
      return;
    }

    let response: Response;
    try {
      response = await fetchImpl(this.url, {
        signal: active.controller.signal,
        headers: { Accept: 'application/json' },
      });
    } catch (cause) {
      if (active.controller.signal.aborted) return;
      onError(new ContentLoadError('无法加载内容包：网络请求失败（' + this.fileLabel + '）。请检查连接后重试。', {
        code: 'network',
        file: this.fileLabel,
        cause,
      }));
      return;
    }
    if (active.controller.signal.aborted) return;

    if (!response.ok) {
      onError(new ContentLoadError('内容包请求失败：' + this.fileLabel + ' 返回 HTTP ' + response.status + '。', {
        code: 'http',
        file: this.fileLabel,
        status: response.status,
      }));
      return;
    }

    let text: string;
    try {
      text = await response.text();
    } catch (cause) {
      if (active.controller.signal.aborted) return;
      onError(new ContentLoadError('无法读取内容包响应正文（' + this.fileLabel + '）。请重试。', {
        code: 'network',
        file: this.fileLabel,
        cause,
      }));
      return;
    }
    if (active.controller.signal.aborted) return;

    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (cause) {
      onError(new ContentLoadError('内容包不是有效的 JSON 文本（' + this.fileLabel + '）。', {
        code: 'json',
        file: this.fileLabel,
        cause,
      }));
      return;
    }
    if (active.controller.signal.aborted) return;

    const result = validateContentPackage(data, { file: this.fileLabel });
    if (!result.ok) {
      onError(new ContentLoadError('内容包未通过校验（' + this.fileLabel + '），共 ' + result.errors.length + ' 项错误。', {
        code: 'validation',
        file: this.fileLabel,
        errors: result.errors,
      }));
      return;
    }
    onSuccess(result.value);
  }
}

export interface LoadContentPackageOptions extends ContentPackageLoaderOptions {
  signal?: AbortSignal;
}

/** Convenience one-shot loader: loadContentPackage(options, signal?) or loadContentPackage(url, signal?). */
export function loadContentPackage(
  optionsOrUrl: LoadContentPackageOptions | string = {},
  signal?: AbortSignal,
): Promise<WorldManifest> {
  if (typeof optionsOrUrl === 'string') {
    return new ContentPackageLoader({ url: optionsOrUrl }).load(signal);
  }
  const optionSignal = optionsOrUrl.signal;
  const loaderOptions: ContentPackageLoaderOptions = {};
  if (optionsOrUrl.url !== undefined) loaderOptions.url = optionsOrUrl.url;
  if (optionsOrUrl.baseUrl !== undefined) loaderOptions.baseUrl = optionsOrUrl.baseUrl;
  if (optionsOrUrl.fetchImpl !== undefined) loaderOptions.fetchImpl = optionsOrUrl.fetchImpl;
  if (optionsOrUrl.fileLabel !== undefined) loaderOptions.fileLabel = optionsOrUrl.fileLabel;
  return new ContentPackageLoader(loaderOptions).load(signal ?? optionSignal);
}
