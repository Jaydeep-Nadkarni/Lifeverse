import { useState } from 'react';
import { useBackStep } from '../phone/bridge.js';
import { useAccent } from '../profile/looks.js';
import { Scene3D } from '../scenes/Scene3D.jsx';
import { loadPlant } from '../scenes/load-plant.js';
import { AboutYou } from './AboutYou.jsx';
import { CreatorNote } from './CreatorNote.jsx';

// The first thing after signing in, once: who the user is, and a note from the creator.
export function WelcomeScreen({ user, request, onSave, onSkip }) {
  const [isNote, setIsNote] = useState(false);
  useAccent(user.accent);
  useBackStep(isNote, () => setIsNote(false));
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 pt-[calc(1rem+var(--space-top))] pb-[calc(2rem+var(--space-bottom))]">
      <Scene3D load={loadPlant} className="h-52 w-full shrink-0 sm:h-64" />
      {isNote ? (
        <CreatorNote onSave={onSave} onSkip={onSkip} />
      ) : (
        <AboutYou user={user} request={request} onSave={onSave} onDone={() => setIsNote(true)} />
      )}
    </main>
  );
}
