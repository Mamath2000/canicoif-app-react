import { Component, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';

// A display error must not leave a blank screen
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <Alert severity="error" action={<Button size="small" onClick={() => window.location.reload()}>Recharger</Button>}>L'affichage a rencontré une erreur.</Alert>;
  }
}
