import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ErrorScreen } from './App';
import './styles.css';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    return this.state.error
      ? <ErrorScreen error={this.state.error} />
      : this.props.children;
  }
}

const root = createRoot(document.getElementById('root')!);
let webglError: Error | null = null;
try {
  const context = document.createElement('canvas').getContext('webgl2');
  if (!context) webglError = new Error('Tarayıcı WebGL 2 bağlamı oluşturamadı.');
  else context.getExtension('WEBGL_lose_context')?.loseContext();
} catch (error) {
  webglError = error instanceof Error ? error : new Error(String(error));
}

root.render(webglError
  ? <ErrorScreen error={webglError} />
  : <ErrorBoundary><App /></ErrorBoundary>);
