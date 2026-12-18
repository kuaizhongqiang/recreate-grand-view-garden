import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

/**
 * Mount an empty Three.js viewport. This is plain JavaScript with JSDoc types;
 * tsconfig.json enables allowJs and checkJs for this file.
 *
 * @param {HTMLElement} host Element that contains the viewport.
 * @returns {() => void} Cleanup callback for the renderer and observer.
 */
export function mountViewport(host) {
  const scene = new Scene();
  scene.background = new Color(0xe9e5dc);

  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 5);

  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.append(renderer.domElement);

  /**
   * @param {number} width
   * @param {number} height
   */
  const render = (width, height) => {
    const safeWidth = Math.max(1, Math.floor(width));
    const safeHeight = Math.max(1, Math.floor(height));
    camera.aspect = safeWidth / safeHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(safeWidth, safeHeight, false);
    renderer.render(scene, camera);
  };

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const { width, height } = entry.contentRect;
    if (width > 0 && height > 0) render(width, height);
  });
  resizeObserver.observe(host);

  const initialRect = host.getBoundingClientRect();
  render(initialRect.width, initialRect.height);

  return () => {
    resizeObserver.disconnect();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
