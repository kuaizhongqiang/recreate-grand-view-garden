import './styles.css';
import { mountMockup } from './ui/app';
import { isMeasurePreviewRequest } from './measure/request.js';
import { isShaderPreviewRequest } from './shader-preview/request.js';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('The application root (#app) is missing.');
}

async function boot(): Promise<void> {
  if (isMeasurePreviewRequest(window.location.search)) {
    const { mountMeasurePreview } = await import('./measure/mount');
    const disposeMeasure = mountMeasurePreview(app as HTMLElement);
    if (import.meta.hot) {
      import.meta.hot.dispose(() => disposeMeasure());
    }
    return;
  }

  if (isShaderPreviewRequest(window.location.search)) {
    const { mountShaderPreview } = await import('./shader-preview/mount');
    const disposePreview = mountShaderPreview(app as HTMLElement);
    if (import.meta.hot) {
      import.meta.hot.dispose(() => disposePreview());
    }
    return;
  }

  const preview = new URLSearchParams(window.location.search).get('preview')?.trim().toLowerCase();
  if (preview === 'mockup') {
    const disposeMockup = mountMockup(app as HTMLElement);
    if (import.meta.hot) {
      import.meta.hot.dispose(() => disposeMockup());
    }
    return;
  }

  const { mountStage1App } = await import('./stage1/main');
  const disposeStage1 = await mountStage1App(app as HTMLElement);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => disposeStage1());
  }
}

void boot();
