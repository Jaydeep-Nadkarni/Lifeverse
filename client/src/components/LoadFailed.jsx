import { RotateCw } from 'lucide-react';
import { Button } from './ui.jsx';

export function LoadFailed({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 rounded-2xl bg-panel p-6 shadow-card">
      <p className="font-bold text-alert">{message}</p>
      <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
