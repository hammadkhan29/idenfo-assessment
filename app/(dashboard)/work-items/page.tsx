'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { workItemsApi, WorkItem } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSearchParams } from 'next/navigation';
import Loading from './loading';

const STATE_COLORS: Record<string, string> = {
  Created: 'bg-slate-100 text-slate-800 border-slate-200',
  'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
  Review: 'bg-amber-100 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Completed: 'bg-green-100 text-green-800 border-green-200',
  Blocked: 'bg-red-100 text-red-800 border-red-200',
  Rework: 'bg-orange-100 text-orange-800 border-orange-200',
};

const STATES = [
  'Created',
  'In Progress',
  'Review',
  'Approved',
  'Completed',
  'Blocked',
  'Rework',
];

export default function WorkItemsPage() {
  const { checkPermission } = useAuth();
  const searchParams = useSearchParams();
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data, isLoading, error, mutate } = useSWR(
    ['work-items', stateFilter, page],
    async () => {
      const params: { state?: string; page: number; limit: number } = {
        page,
        limit,
      };
      if (stateFilter && stateFilter !== 'all') {
        params.state = stateFilter;
      }
      return workItemsApi.list(params);
    }
  );

  const filteredItems =
    data?.workItems.filter(
      (item) =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  const totalPages = data?.pagination.pages || 1;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-semibold mb-2">Failed to load work items</h2>
        <p className="text-muted-foreground mb-4">{error.message}</p>
        <Button onClick={() => mutate()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Work Items</h1>
          <p className="text-muted-foreground">
            Manage and track your work items through their lifecycle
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

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search work items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={stateFilter} onValueChange={(val) => { setStateFilter(val); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by state" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All States</SelectItem>
            {STATES.map((state) => (
              <SelectItem key={state} value={state}>
                {state}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={() => mutate()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead className="hidden md:table-cell">State</TableHead>
              <TableHead className="hidden lg:table-cell">Assigned To</TableHead>
              <TableHead className="hidden sm:table-cell">Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="h-5 w-48" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-6 w-24" />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Skeleton className="h-5 w-32" />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Skeleton className="h-5 w-24" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="h-9 w-16 ml-auto" />
                  </TableCell>
                </TableRow>
              ))
            ) : filteredItems.length > 0 ? (
              filteredItems.map((item: WorkItem) => (
                <TableRow key={item._id}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Link
                        href={`/work-items/${item._id}`}
                        className="font-medium hover:underline"
                      >
                        {item.title}
                      </Link>
                      <span className="text-sm text-muted-foreground line-clamp-1 md:hidden">
                        <Badge
                          variant="outline"
                          className={cn('text-xs', STATE_COLORS[item.state])}
                        >
                          {item.state}
                        </Badge>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Badge
                      variant="outline"
                      className={cn(STATE_COLORS[item.state])}
                    >
                      {item.state}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {item.assignedTo?.name || (
                      <span className="text-muted-foreground">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/work-items/${item._id}`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <p className="text-muted-foreground">No work items found</p>
                  {checkPermission('canCreateWorkItem') && (
                    <Link href="/work-items/new">
                      <Button variant="outline" className="mt-4 bg-transparent">
                        <Plus className="mr-2 h-4 w-4" />
                        Create Work Item
                      </Button>
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages} ({data?.pagination.total} items)
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// loading.tsx
// export default function Loading() {
//   return null;
// }
