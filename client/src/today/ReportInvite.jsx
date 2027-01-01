import { ChevronRight, ClipboardList } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

const isEndOfWeek = (localDate) => [0, 1].includes(new Date(`${localDate}T00:00:00Z`).getUTCDay());

// On Sunday and Monday, as long as the report of the week is not there.
export function ReportInvite({ request, today }) {
  const [isDue, setIsDue] = useState(false);
  useEffect(() => {
    if (!isEndOfWeek(today)) return undefined;
    let current = true;
    request('/reports')
      .then((data) => current && setIsDue(data.isDue))
      .catch(() => {}); // The report can also be opened from the Growth page.
    return () => {
      current = false;
    };
  }, [request, today]);

  if (!isDue) return null;
  return (
    <Link
      to="/report"
      className="flex items-center gap-4 rounded-3xl bg-star p-5 text-ink transition hover:brightness-105"
    >
      <ClipboardList aria-hidden="true" className="size-8 shrink-0" strokeWidth={2.25} />
      <span>
        <span className="block text-lg font-extrabold">Your weekly report is ready to make</span>
        <span className="font-semibold">A few questions, and you see how much you improved.</span>
      </span>
      <ChevronRight aria-hidden="true" className="ml-auto size-6 shrink-0" strokeWidth={3} />
    </Link>
  );
}
