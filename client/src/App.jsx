import { Navigate, Route, Routes, useLocation } from 'react-router';
import { CityScreen } from './city/CityScreen.jsx';
import { CoachScreen } from './coach/CoachScreen.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { LoadFailed } from './components/LoadFailed.jsx';
import { ProfileScreen } from './components/ProfileScreen.jsx';
import { SignInScreen } from './components/SignInScreen.jsx';
import { FocusScreen } from './focus/FocusScreen.jsx';
import { GoalsScreen } from './goals/GoalsScreen.jsx';
import { ProgressScreen } from './progress/ProgressScreen.jsx';
import { Reminders } from './reminders/Reminders.jsx';
import { useReminders } from './reminders/use-reminders.js';
import { RewardsScreen } from './rewards/RewardsScreen.jsx';
import { useWallet } from './rewards/use-wallet.js';
import { useSession } from './session/use-session.js';
import { PageSkeleton } from './skeletons/pages.jsx';
import { TasksScreen } from './tasks/TasksScreen.jsx';
import { TodayScreen } from './today/TodayScreen.jsx';

function SignedIn({ session }) {
  const { user } = session.state;
  const reminders = useReminders(session.request);
  const { wallet, request } = useWallet(reminders.request);
  return (
    <>
      <Reminders due={reminders.due} onDismiss={reminders.dismiss} />
      <Routes>
        <Route element={<AppLayout wallet={wallet} onSignOut={session.signOut} />}>
          <Route index element={<TodayScreen request={request} user={user} />} />
          <Route path="focus" element={<FocusScreen request={request} />} />
          <Route path="rewards" element={<RewardsScreen request={request} />} />
          <Route path="tasks" element={<TasksScreen request={request} />} />
          <Route path="goals" element={<GoalsScreen request={request} />} />
          <Route path="progress" element={<ProgressScreen request={request} />} />
          <Route path="city" element={<CityScreen request={request} />} />
          <Route path="coach" element={<CoachScreen request={request} />} />
          <Route
            path="profile"
            element={
              <ProfileScreen
                user={user}
                onSave={session.updateProfile}
                request={session.request}
                onDeleted={session.forget}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export function App() {
  const session = useSession();
  const { state, retry, signIn, signOut } = session;
  const { pathname } = useLocation();

  if (state.status === 'signedIn') return <SignedIn key={state.user.id} session={session} />;
  if (state.status === 'signedOut') return <SignInScreen onSignIn={signIn} />;
  if (state.status === 'loading') {
    return (
      <Routes>
        <Route element={<AppLayout onSignOut={signOut} />}>
          <Route path="*" element={<PageSkeleton path={pathname} />} />
        </Route>
      </Routes>
    );
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12">
      <LoadFailed message={state.message} onRetry={retry} />
    </main>
  );
}
