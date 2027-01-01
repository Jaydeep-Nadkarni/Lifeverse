import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { CityScreen } from './city/CityScreen.jsx';
import { CoachScreen } from './coach/CoachScreen.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { MenuScreen } from './components/MenuScreen.jsx';
import { LoadFailed } from './components/LoadFailed.jsx';
import { SignInScreen } from './components/SignInScreen.jsx';
import { FocusScreen } from './focus/FocusScreen.jsx';
import { GoalsScreen } from './goals/GoalsScreen.jsx';
import { InviteScreen } from './invites/InviteScreen.jsx';
import { inApp } from './phone/bridge.js';
import { Connection } from './phone/Connection.jsx';
import { UpdateNotice } from './phone/UpdateNotice.jsx';
import { SignOutCheck } from './phone/SignOutCheck.jsx';
import { usePhone } from './phone/use-phone.js';
import { useAccent } from './profile/looks.js';
import { ProfileScreen } from './profile/ProfileScreen.jsx';
import { ProgressScreen } from './progress/ProgressScreen.jsx';
import { ReelsScreen } from './reels/ReelsScreen.jsx';
import { Reminders } from './reminders/Reminders.jsx';
import { useReminders } from './reminders/use-reminders.js';
import { GymScreen } from './gym/GymScreen.jsx';
import { ReportScreen } from './report/ReportScreen.jsx';
import { RewardsScreen } from './rewards/RewardsScreen.jsx';
import { CoinPop } from './rewards/CoinPop.jsx';
import { useWallet } from './rewards/use-wallet.js';
import { useSession } from './session/use-session.js';
import { PageSkeleton } from './skeletons/pages.jsx';
import { TasksScreen } from './tasks/TasksScreen.jsx';
import { TodayScreen } from './today/TodayScreen.jsx';
import { WelcomeScreen } from './welcome/WelcomeScreen.jsx';

function SignedIn({ session, banner }) {
  const { user } = session.state;
  const weightUnit = user.weightUnit ?? 'kg';
  useAccent(user.accent);
  const reminders = useReminders(session.request);
  const { wallet, gain, dismissGain, request } = useWallet(reminders.request);
  return (
    <>
      <Reminders due={reminders.due} onDismiss={reminders.dismiss} />
      <CoinPop gain={gain} onDone={dismissGain} />
      <Routes>
        <Route element={<AppLayout wallet={wallet} onSignOut={session.signOut} banner={banner} />}>
          <Route
            index
            element={<TodayScreen request={request} user={user} onSave={session.updateProfile} />}
          />
          <Route path="focus" element={<FocusScreen request={request} />} />
          <Route path="rewards" element={<RewardsScreen request={request} />} />
          <Route path="tasks" element={<TasksScreen request={request} />} />
          <Route path="goals" element={<GoalsScreen request={request} />} />
          <Route path="progress" element={<ProgressScreen request={request} unit={weightUnit} />} />
          <Route path="report" element={<ReportScreen request={request} unit={weightUnit} />} />
          <Route path="gym" element={<GymScreen request={request} />} />
          <Route path="invite" element={<InviteScreen request={request} />} />
          <Route
            path="menu"
            element={<MenuScreen user={user} wallet={wallet} onSignOut={session.signOut} />}
          />
          <Route path="city" element={<CityScreen request={request} />} />
          <Route path="coach" element={<CoachScreen request={request} />} />
          <Route
            path="profile"
            element={
              <ProfileScreen
                user={user}
                onSave={session.updateProfile}
                request={request}
                accountRequest={session.request}
                onDeleted={session.forget}
              />
            }
          />
          {inApp() && <Route path="reels" element={<ReelsScreen request={request} />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

function Pages({ session, banner }) {
  const { state, retry, signIn, signOut } = session;
  const { pathname } = useLocation();
  const [skipped, setSkipped] = useState(false);

  // Not for users saved on a phone by an older version, who have no `welcomed` yet.
  if (state.status === 'signedIn' && state.user.welcomed === false && !skipped) {
    return (
      <WelcomeScreen
        key={state.user.id}
        user={state.user}
        request={session.request}
        onSave={session.updateProfile}
        onSkip={() => setSkipped(true)}
      />
    );
  }
  if (state.status === 'signedIn') {
    return <SignedIn key={state.user.id} session={session} banner={banner} />;
  }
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

const WebApp = () => <Pages session={useSession()} />;

function PhoneApp() {
  const phone = usePhone();
  const { connection, notice, signOut } = phone;
  const [asking, setAsking] = useState(false);
  const session = {
    ...phone,
    signOut: () => (connection.waiting > 0 ? setAsking(true) : signOut()),
  };
  return (
    <>
      <Pages
        session={session}
        banner={
          <>
            <UpdateNotice />
            <Connection connection={connection} notice={notice} onDismiss={phone.dismissNotice} />
          </>
        }
      />
      {asking && (
        <SignOutCheck
          waiting={connection.waiting}
          onClose={() => setAsking(false)}
          onSignOut={() => {
            setAsking(false);
            signOut();
          }}
        />
      )}
    </>
  );
}

export const App = () => (inApp() ? <PhoneApp /> : <WebApp />);
