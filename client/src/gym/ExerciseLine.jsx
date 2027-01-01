// One thing done at the gym: what, how much, and what the user wrote about it.
export const ExerciseLine = ({ exercise: { name, quantity, unit, notes } }) => (
  <div className="min-w-0 flex-1">
    <p className="flex items-baseline justify-between gap-3 font-bold">
      <span className="min-w-0 break-words">{name}</span>
      <span className="shrink-0 text-muted">
        {quantity.toLocaleString()} {unit}
      </span>
    </p>
    {notes && <p className="text-sm break-words text-muted">{notes}</p>}
  </div>
);
