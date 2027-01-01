import { Dialog } from '../components/Dialog.jsx';
import { Button } from '../components/ui.jsx';
import { plural } from '../lib/options.js';

// Signing out removes everything from the phone, also what the server does not have yet.
export function SignOutCheck({ waiting, onSignOut, onClose }) {
  return (
    <Dialog label="Sign out?" onClose={onClose} className="w-[min(28rem,calc(100vw-1.5rem))]">
      <h2 className="text-2xl font-extrabold">Sign out?</h2>
      <p className="mt-2 font-semibold text-muted">
        {plural(waiting, 'change')} on this phone {waiting === 1 ? 'is' : 'are'} not sent yet, and
        would be lost. Connect to the internet first to keep {waiting === 1 ? 'it' : 'them'}.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={onClose}>Stay</Button>
        <Button variant="danger" onClick={onSignOut}>
          Sign out anyway
        </Button>
      </div>
    </Dialog>
  );
}
