import { ServiceStatus } from './components/ServiceStatus.jsx';

export function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-12 text-slate-900">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">LIFEVERSE</h1>
        <p className="mt-2 text-slate-600">
          The foundation is running. Sign-in, habits and tasks arrive in the next milestone.
        </p>
      </header>
      <ServiceStatus />
    </main>
  );
}
