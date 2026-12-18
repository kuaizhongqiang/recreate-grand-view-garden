import './styles.css';
import { mountMockup } from './ui/app';
import { isShaderPreviewRequest } from './shader-preview/request.js';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('The application root (#app) is missing.');
}

async function boot(): Promise<void> {
  if (isShaderPreviewRequest(window.location.search)) {
    const { mountShaderPreview } = await import('./shader-preview/mount');
    const disposePreview = mountShaderPreview(app as HTMLElement);
    if (import.meta.hot) {
      import.meta.hot.dispose(() => disposePreview());
    }
    return;
  }

  const disposeMockup = mountMockup(app as HTMLElement);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => disposeMockup());
  }
}

void boot();
