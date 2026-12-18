import './styles.css';
import { mountMockup } from './ui/app';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('The application root (#app) is missing.');
}

const disposeMockup = mountMockup(app);

if (import.meta.hot) {
  import.meta.hot.dispose(() => disposeMockup());
}
