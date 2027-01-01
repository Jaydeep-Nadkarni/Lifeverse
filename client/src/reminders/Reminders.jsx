import { AlarmClock, X } from 'lucide-react';

export function Reminders({ due, onDismiss }) {
  return (
    <div
      role="status"
      className="fixed inset-x-4 top-[calc(1rem+var(--space-top))] z-30 flex flex-col items-end gap-2 sm:left-auto sm:w-80"
    >
      {due.map(({ id, title, dueTime }) => (
        <div
          key={id}
          className="flex w-full animate-pop items-center gap-3 rounded-2xl bg-popup p-4 shadow-card"
        >
          <AlarmClock aria-hidden="true" className="size-6 shrink-0 text-star" />
          <p className="min-w-0 flex-1 font-extrabold break-words">
            {title}
            <span className="block text-sm font-semibold text-paper">
              Planned for {dueTime}
            </span>
          </p>
          <button
            type="button"
            aria-label={`Dismiss the reminder for ${title}`}
            onClick={() => onDismiss(id)}
            className="grid size-9 place-items-center rounded-full hover:bg-line"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      ))}
    </div>
  );
}
