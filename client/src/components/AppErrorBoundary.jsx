import { Component } from 'react';

// Last line of defence: a crash in one screen shows a friendly page instead of
// a blank white screen.
export default class AppErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) console.error('[ui] crashed', error, info);
    if (typeof window !== 'undefined' && window.__eatlyReportError) {
      window.__eatlyReportError(error);
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <p className="text-4xl">😵</p>
          <h1 className="mt-3 text-xl font-extrabold">Something went wrong</h1>
          <p className="mt-1 text-sm text-gray-500">
            The screen could not load. Your orders are safe.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white"
            >
              Reload
            </button>
            <a
              href="/"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700"
            >
              Go home
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
