import { Clock } from 'lucide-react';
import type { ActivityLog } from '../../types/hms';

export function ActivityFeed({ items }: { items: ActivityLog[] }) {
  if (items.length === 0) {
    return (
      <div className="px-5 py-8 text-center text-xs text-slate-500">
        No clinical activity recorded yet.
      </div>
    );
  }

  return (
    <ol className="divide-y divide-slate-100">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-4 px-5 py-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800">{item.summary}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {item.actor_name} ·{' '}
                <span className="capitalize">{item.action_type.replace(/_/g, ' ')}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
            <Clock className="h-3 w-3" />
            <span>{new Date(item.created_at).toLocaleString()}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
