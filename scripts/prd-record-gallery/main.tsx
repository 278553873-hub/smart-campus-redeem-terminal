import React from 'react';
import { createRoot } from 'react-dom/client';
import './prd.css';
import RecordPrdApp from './RecordPrdApp';

class PrdErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: 'monospace', color: '#D62D2A' }}>
          <h3>页面渲染异常</h3>
          <pre>{this.state.error.message}{'\n'}{this.state.error.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <PrdErrorBoundary>
      <RecordPrdApp />
    </PrdErrorBoundary>,
  );
}
