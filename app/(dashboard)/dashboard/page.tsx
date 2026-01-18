'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { workItemsApi, WorkItem } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const STATE_COLORS: Record<string, string> = {
  Created: 'bg-slate-100 text-slate-800 border-slate-200',
  'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
  Review: 'bg-amber-100 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Completed: 'bg-green-100 text-green-800 border-green-200',
  Blocked: 'bg-red-100 text-red-800 border-red-200',
  Rework: 'bg-orange-100 text-orange-800 border-orange-200',
};

export default function DashboardPage() {
  const { user, checkPermission } = useAuth();
  const [stateCounts, setStateCounts] = useState<Record<string, number>>({});

  const { data, isLoading, error } = useSWR(
    'dashboard-work-items',
    async () => {
      const result = await workItemsApi.list({ limit: 100 });
      return result;
    }
  );

  useEffect(() => {
    if (data?.workItems) {
      const counts: Record<string, number> = {};
      data.workItems.forEach((item) => {
        counts[item.state] = (counts[item.state] || 0) + 1;
      });
      setStateCounts(counts);
    }
  }, [data]);

  const recentItems = data?.workItems.slice(0, 5) || [];
  const totalItems = data?.pagination.total || 0;
  const completedCount = stateCounts['Completed'] || 0;
  const blockedCount = stateCounts['Blocked'] || 0;
  const inProgressCount = stateCounts['In Progress'] || 0;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-semibold mb-2">Failed to load dashboard</h2>
        <p className="text-muted-foreground mb-4">{error.message}</p>
        <Button onClick={() => window.location.reload()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome Section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-muted-foreground">
            {"Here's an overview of your work items"}
          </p>
        </div>
        {checkPermission('canCreateWorkItem') && (
          <Link href="/work-items/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              New Work Item
            </Button>
          </Link>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Items</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{totalItems}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{inProgressCount}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{completedCount}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Blocked</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{blockedCount}</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* State Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Work Items by State</CardTitle>
          <CardDescription>
            Distribution of work items across different states
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex gap-2 flex-wrap">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-8 w-24" />
              ))}
            </div>
          ) : (
            <div className="flex gap-2 flex-wrap">
              {Object.entries(stateCounts).map(([state, count]) => (
                <Badge
                  key={state}
                  variant="outline"
                  className={cn('text-sm px-3 py-1', STATE_COLORS[state])}
                >
                  {state}: {count}
                </Badge>
              ))}
              {Object.keys(stateCounts).length === 0 && (
                <p className="text-muted-foreground">No work items found</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Work Items */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Work Items</CardTitle>
            <CardDescription>
              Your most recently updated work items
            </CardDescription>
          </div>
          <Link href="/work-items">
            <Button variant="outline" size="sm">
              View all
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <Skeleton className="h-6 w-20" />
                </div>
              ))}
            </div>
          ) : recentItems.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recentItems.map((item: WorkItem) => (
                <Link
                  key={item._id}
                  href={`/work-items/${item._id}`}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-medium truncate">{item.title}</span>
                    <span className="text-sm text-muted-foreground">
                      Updated{' '}
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn('shrink-0 ml-2', STATE_COLORS[item.state])}
                  >
                    {item.state}
                  </Badge>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-2 text-muted-foreground">No work items yet</p>
              {checkPermission('canCreateWorkItem') && (
                <Link href="/work-items/new">
                  <Button variant="outline" className="mt-4 bg-transparent">
                    <Plus className="mr-2 h-4 w-4" />
                    Create your first work item
                  </Button>
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
