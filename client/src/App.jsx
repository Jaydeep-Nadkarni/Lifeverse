import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { LoadFailed } from './components/LoadFailed.jsx';
import { ProfileScreen } from './components/ProfileScreen.jsx';
import { SignInScreen } from './components/SignInScreen.jsx';
import { FocusScreen } from './focus/FocusScreen.jsx';
import { HabitsScreen } from './habits/HabitsScreen.jsx';
import { RewardsScreen } from './rewards/RewardsScreen.jsx';
import { useSession } from './session/use-session.js';
import { TasksScreen } from './tasks/TasksScreen.jsx';
import { TodayScreen } from './today/TodayScreen.jsx';

export function App() {
  const { state, retry, signIn, signOut, request, updateProfile } = useSession();

  if (state.status === 'signedIn') {
    return (
      <Routes>
        <Route element={<AppLayout user={state.user} onSignOut={signOut} />}>
          <Route index element={<TodayScreen request={request} />} />
          <Route path="focus" element={<FocusScreen request={request} />} />
          <Route path="rewards" element={<RewardsScreen request={request} />} />
          <Route path="habits" element={<HabitsScreen request={request} />} />
          <Route path="tasks" element={<TasksScreen request={request} />} />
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
      {state.status === 'failed' && <LoadFailed message={state.message} onRetry={retry} />}
    </main>
  );
}
