import './styles.css';
import { mountViewport } from './viewport.js';

const stage = document.querySelector<HTMLElement>('#stage');

if (!stage) {
  throw new Error('The scaffold stage element (#stage) is missing.');
}

const disposeViewport = mountViewport(stage);

if (import.meta.hot) {
  import.meta.hot.dispose(() => disposeViewport());
}
