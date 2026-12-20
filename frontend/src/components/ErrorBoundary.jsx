import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Keep the failure visible in the console for debugging; the user
    // sees the friendly fallback below instead of a blank page.
    console.error('FitTrack render error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="loading-screen" role="alert">
        <h1>Something went wrong</h1>
        <p>FitTrack hit a display problem. Your saved data is safe — reload the page to continue.</p>
        <button
          className="primary-button compact"
          type="button"
          onClick={() => window.location.reload()}
        >
          Reload FitTrack
        </button>
      </main>
    );
  }
}
