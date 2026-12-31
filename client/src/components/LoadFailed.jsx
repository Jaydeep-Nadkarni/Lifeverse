export function LoadFailed({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p className="text-red-700">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
      >
        Try again
      </button>
    </div>
  );
}
