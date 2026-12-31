import { ProfileScreen } from './components/ProfileScreen.jsx';
import { SignInScreen } from './components/SignInScreen.jsx';
import { useSession } from './session/use-session.js';

export function App() {
  const { state, retry, signIn, signOut, updateProfile } = useSession();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-slate-900">
      {state.status === 'loading' && <p role="status">Loading your profile…</p>}
      {state.status === 'signedOut' && <SignInScreen onSignIn={signIn} />}
      {state.status === 'signedIn' && (
        <ProfileScreen user={state.user} onSave={updateProfile} onSignOut={signOut} />
      )}
      {state.status === 'failed' && (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-red-700">{state.message}</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      )}
    </main>
  );
}
