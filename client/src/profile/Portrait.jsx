import { Camera } from 'lucide-react';
import { useAction } from '../lib/use-action.js';
import { ErrorText } from '../components/ui.jsx';
import { AVATARS } from './looks.js';
import { toPhoto } from './photo.js';

// The user's own picture, or the sign they chose. Pressing it chooses a picture.
export function Portrait({ user, onSave }) {
  const { busy, error, run } = useAction();
  const Avatar = AVATARS[user.avatar] ?? AVATARS.planet;
  function choose({ target }) {
    const [file] = target.files;
    target.value = ''; // So that the same file can be chosen again.
    if (file) run(async () => onSave({ photo: await toPhoto(file) }));
  }
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <label className="group relative block cursor-pointer rounded-full focus-within:ring-3 focus-within:ring-paper">
        {user.photo ? (
          <img src={user.photo} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-24 place-items-center rounded-full bg-star text-ink"
          >
            <Avatar className="size-12" strokeWidth={2} />
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-2 border-dusk bg-paper text-ink transition group-hover:scale-110"
        >
          <Camera className={`size-4.5 ${busy ? 'animate-pulse' : ''}`} strokeWidth={2.5} />
        </span>
        <input
          type="file"
          accept="image/*"
          aria-label={user.photo ? 'Change your picture' : 'Upload your picture'}
          disabled={busy}
          onChange={choose}
          className="sr-only"
        />
      </label>
      {user.photo && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => onSave({ photo: null }))}
          className="text-sm text-muted underline"
        >
          Remove
        </button>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
