import { Component } from 'react';
import { inApp } from '../phone/bridge.js';
import { askScreens } from '../phone/use-screens.js';
import { Button, Card } from './ui.jsx';

// Without this, one mistake on a page would leave the whole screen empty. React offers it only for
// classes.
export class ErrorBoundary extends Component {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  componentDidCatch() {
    // If these screens are new, the app goes back to the version before.
    if (inApp()) askScreens('broke').catch(() => {});
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <Card role="alert" className="flex flex-col items-start gap-3">
        <h1 className="text-xl font-extrabold">This page could not be shown</h1>
        <p className="text-muted">
          Your data is safe. Load the page again. If that does not help, LIFEVERSE may need an
          update.
        </p>
        <Button onClick={() => window.location.reload()}>Load again</Button>
      </Card>
    );
  }
}
