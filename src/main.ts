import './styles/main.css';
import { RagSceneController } from './scene/RagSceneController';
import { WalkthroughStore } from './state/walkthroughStore';
import { WalkthroughUI } from './ui/WalkthroughUI';

function bootstrap(): void {
  const canvas = document.getElementById('rag-canvas') as HTMLCanvasElement | null;
  const viewport = document.getElementById('scene-viewport') as HTMLElement | null;
  if (!canvas || !viewport) {
    return;
  }

  const store = new WalkthroughStore();
  let sceneController: RagSceneController | null = null;

  const ui = new WalkthroughUI(store, {
    onRetryWebGL: () => {
      sceneController?.retryInitialize();
    }
  });

  sceneController = new RagSceneController(canvas, viewport, store, {
    onRenderError: (message) => ui.showWebGLError(message),
    onRenderRecovered: () => ui.hideWebGLError(),
    onObjectSelect: (partId) => ui.showObjectDetails(partId)
  });

  window.addEventListener('beforeunload', () => {
    ui.dispose();
    sceneController?.dispose();
  });
}

bootstrap();
