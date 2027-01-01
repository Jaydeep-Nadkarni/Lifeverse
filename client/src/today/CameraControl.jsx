import { Camera } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui.jsx';
import { Trainer } from '../exercise/Trainer.jsx';

export function CameraControl({ goal, isToday, actions }) {
  const [open, setOpen] = useState(false);
  const before = goal.record?.value ?? 0;
  if (!isToday) return null;
  return (
    <>
      <Button
        variant="secondary"
        icon={Camera}
        aria-label={`${goal.title}: start the camera`}
        onClick={() => setOpen(true)}
        className="w-full"
      >
        {before > 0 ? 'Do more' : 'Start with the camera'}
      </Button>
      {open && (
        <Trainer
          goal={goal}
          onClose={() => setOpen(false)}
          onSave={async (reps) => {
            await actions.save(goal.id, { value: before + reps, source: 'camera' });
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
