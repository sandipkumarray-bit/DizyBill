import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'No data', description, action, icon: Icon = Inbox }) {
  return (
    <div className="text-center py-12">
      <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 grid place-items-center text-slate-400">
        <Icon size={22} />
      </div>
      <div className="mt-3 text-sm font-medium text-slate-700">{title}</div>
      {description && <div className="mt-1 text-sm text-slate-500">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
