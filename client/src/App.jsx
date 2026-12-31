import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { ProfileScreen } from './components/ProfileScreen.jsx';
import { SignInScreen } from './components/SignInScreen.jsx';
import { HabitsScreen } from './habits/HabitsScreen.jsx';
import { useSession } from './session/use-session.js';

export function App() {
  const { state, retry, signIn, signOut, request, updateProfile } = useSession();

  if (state.status === 'signedIn') {
    return (
      <Routes>
        <Route element={<AppLayout user={state.user} onSignOut={signOut} />}>
          <Route index element={<HabitsScreen request={request} />} />
          <Route
            path="profile"
            element={<ProfileScreen user={state.user} onSave={updateProfile} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-slate-900">
      {state.status === 'loading' && <p role="status">Loading your profile…</p>}
      {state.status === 'signedOut' && <SignInScreen onSignIn={signIn} />}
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
