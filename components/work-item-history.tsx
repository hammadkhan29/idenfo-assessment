'use client';

import { Badge } from '@/components/ui/badge';
import {
  Clock,
  Edit,
  ArrowRight,
  Lock,
  Unlock,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface HistoryEntry {
  _id: string;
  action: string;
  fromState?: string;
  toState?: string;
  reason?: string;
  changes?: Record<string, { from: string; to: string }>;
  performedBy: {
    _id: string;
    name: string;
    email: string;
  };
  performedAt: string;
}

interface WorkItemHistoryProps {
  history: HistoryEntry[];
}

const ACTION_ICONS: Record<string, typeof Clock> = {
  created: Plus,
  updated: Edit,
  state_changed: ArrowRight,
  blocked: Lock,
  unblocked: Unlock,
  rework: RotateCcw,
};

const ACTION_COLORS: Record<string, string> = {
  created: 'bg-green-100 text-green-800',
  updated: 'bg-blue-100 text-blue-800',
  state_changed: 'bg-purple-100 text-purple-800',
  blocked: 'bg-red-100 text-red-800',
  unblocked: 'bg-emerald-100 text-emerald-800',
  rework: 'bg-orange-100 text-orange-800',
};

const ACTION_LABELS: Record<string, string> = {
  created: 'Created',
  updated: 'Updated',
  state_changed: 'State Changed',
  blocked: 'Blocked',
  unblocked: 'Unblocked',
  rework: 'Sent to Rework',
};

export function WorkItemHistory({ history }: WorkItemHistoryProps) {
  if (!history || history.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No history available</p>
    );
  }

  // Sort history by date, most recent first
  const sortedHistory = [...history].sort(
    (a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
  );

  return (
    <div className="relative">
      {/* Timeline line */}
      <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

      <div className="flex flex-col gap-4">
        {sortedHistory.map((entry, index) => {
          const Icon = ACTION_ICONS[entry.action] || Clock;
          const colorClass = ACTION_COLORS[entry.action] || 'bg-gray-100 text-gray-800';
          const label = ACTION_LABELS[entry.action] || entry.action;

          return (
            <div key={entry._id || index} className="relative flex gap-4 pl-10">
              {/* Timeline dot */}
              <div
                className={cn(
                  'absolute left-2 w-5 h-5 rounded-full flex items-center justify-center -translate-x-1/2',
                  colorClass
                )}
              >
                <Icon className="h-3 w-3" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <Badge variant="outline" className={cn('w-fit', colorClass)}>
                    {label}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    by {entry.performedBy?.name || 'Unknown'}
                  </span>
                </div>

                {/* State transition */}
                {entry.action === 'state_changed' && entry.fromState && entry.toState && (
                  <p className="text-sm mt-1">
                    <span className="font-medium">{entry.fromState}</span>
                    <ArrowRight className="inline h-3 w-3 mx-1" />
                    <span className="font-medium">{entry.toState}</span>
                  </p>
                )}

                {/* Created state */}
                {entry.action === 'created' && entry.toState && (
                  <p className="text-sm mt-1">
                    Initial state: <span className="font-medium">{entry.toState}</span>
                  </p>
                )}

                {/* Block/Unblock */}
                {(entry.action === 'blocked' || entry.action === 'unblocked') && (
                  <p className="text-sm mt-1">
                    {entry.fromState && entry.toState && (
                      <>
                        <span className="font-medium">{entry.fromState}</span>
                        <ArrowRight className="inline h-3 w-3 mx-1" />
                        <span className="font-medium">{entry.toState}</span>
                      </>
                    )}
                  </p>
                )}

                {/* Reason */}
                {entry.reason && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Reason: {entry.reason}
                  </p>
                )}

                {/* Changes for updates */}
                {entry.action === 'updated' && entry.changes && (
                  <div className="text-sm mt-1">
                    {Object.entries(entry.changes).map(([field, change]) => (
                      <p key={field} className="text-muted-foreground">
                        <span className="capitalize">{field}</span> changed
                        {change.from && change.to && (
                          <>
                            {' '}from &quot;{String(change.from).substring(0, 50)}
                            {String(change.from).length > 50 ? '...' : ''}&quot; to &quot;
                            {String(change.to).substring(0, 50)}
                            {String(change.to).length > 50 ? '...' : ''}&quot;
                          </>
                        )}
                      </p>
                    ))}
                  </div>
                )}

                {/* Timestamp */}
                <p className="text-xs text-muted-foreground mt-1">
                  {new Date(entry.performedAt).toLocaleString()}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
