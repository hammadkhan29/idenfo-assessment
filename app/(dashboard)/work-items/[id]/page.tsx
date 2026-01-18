'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import useSWR from 'swr';
import { workItemsApi, ApiError } from '@/lib/api';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  ArrowLeft,
  Edit,
  Trash2,
  AlertCircle,
  RefreshCw,
  Play,
  Pause,
  CheckCircle,
  XCircle,
  RotateCcw,
  Clock,
  User,
  Calendar,
  History,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { WorkItemHistory } from '@/components/work-item-history';

const STATE_COLORS: Record<string, string> = {
  Created: 'bg-slate-100 text-slate-800 border-slate-200',
  'In Progress': 'bg-blue-100 text-blue-800 border-blue-200',
  Review: 'bg-amber-100 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Completed: 'bg-green-100 text-green-800 border-green-200',
  Blocked: 'bg-red-100 text-red-800 border-red-200',
  Rework: 'bg-orange-100 text-orange-800 border-orange-200',
};

const STATE_TRANSITIONS: Record<string, string[]> = {
  Created: ['In Progress', 'Blocked'],
  'In Progress': ['Review', 'Blocked', 'Rework'],
  Review: ['Approved', 'In Progress', 'Blocked', 'Rework'],
  Approved: ['Completed', 'Blocked', 'Rework'],
  Completed: [],
  Blocked: [],
  Rework: ['In Progress', 'Blocked'],
};

export default function WorkItemDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { checkPermission } = useAuth();
  const id = params.id as string;

  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [reworkDialogOpen, setReworkDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [reworkJustification, setReworkJustification] = useState('');

  const { data, isLoading, mutate } = useSWR(
    id ? `work-item-${id}` : null,
    async () => {
      const result = await workItemsApi.get(id);
      return result.workItem;
    }
  );

  const handleTransition = async (newState: string) => {
    if (!data) return;
    setActionLoading(true);
    setError(null);

    try {
      await workItemsApi.transition(id, newState, data.version);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.status === 409) {
          // Version conflict - refresh data
          await mutate();
        }
      } else {
        setError('Failed to transition work item');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleBlock = async () => {
    if (!data || !blockReason.trim()) return;
    setActionLoading(true);
    setError(null);

    try {
      await workItemsApi.block(id, blockReason, data.version);
      setBlockDialogOpen(false);
      setBlockReason('');
      await mutate();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to block work item');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnblock = async () => {
    if (!data) return;
    setActionLoading(true);
    setError(null);

    try {
      await workItemsApi.unblock(id, data.version);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to unblock work item');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRework = async () => {
    if (!data || !reworkJustification.trim()) return;
    setActionLoading(true);
    setError(null);

    try {
      await workItemsApi.rework(id, reworkJustification, data.version);
      setReworkDialogOpen(false);
      setReworkJustification('');
      await mutate();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to trigger rework');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    setActionLoading(true);
    setError(null);

    try {
      await workItemsApi.delete(id);
      router.push('/work-items');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to delete work item');
      }
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 flex flex-col gap-6">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-semibold mb-2">Work item not found</h2>
        <Link href="/work-items">
          <Button>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Work Items
          </Button>
        </Link>
      </div>
    );
  }

  const isBlocked = data.state === 'Blocked';
  const isCompleted = data.state === 'Completed';
  const canTransition = checkPermission('canTransitionState') && !isBlocked && !isCompleted;
  const canBlock = checkPermission('canBlock') && !isBlocked && !isCompleted;
  const canUnblock = checkPermission('canUnblock') && isBlocked;
  const canRework = checkPermission('canTriggerRework') && !isBlocked && !isCompleted && data.state !== 'Created';
  const canApprove = checkPermission('canApprove');
  const canDelete = checkPermission('canDeleteWorkItem');
  const canEdit = checkPermission('canUpdateWorkItem');

  const availableTransitions = STATE_TRANSITIONS[data.state] || [];
  const filteredTransitions = availableTransitions.filter((state) => {
    if (state === 'Approved' && !canApprove) return false;
    if (state === 'Blocked') return false; // Handle separately
    if (state === 'Rework') return false; // Handle separately
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link href="/work-items">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{data.title}</h1>
            <p className="text-muted-foreground">
              ID: {data._id.slice(-8).toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Link href={`/work-items/${id}/edit`}>
              <Button variant="outline">
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Button>
            </Link>
          )}
          {canDelete && (
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive bg-transparent"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Status</CardTitle>
                <Badge
                  variant="outline"
                  className={cn('text-lg px-4 py-1', STATE_COLORS[data.state])}
                >
                  {data.state}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {isBlocked && data.blockReason && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Blocked:</strong> {data.blockReason}
                  </AlertDescription>
                </Alert>
              )}

              {data.state === 'Rework' && data.reworkJustification && (
                <Alert>
                  <RotateCcw className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Rework Reason:</strong> {data.reworkJustification}
                  </AlertDescription>
                </Alert>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2">
                {canTransition &&
                  filteredTransitions.map((state) => (
                    <Button
                      key={state}
                      variant="outline"
                      onClick={() => handleTransition(state)}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : state === 'In Progress' ? (
                        <Play className="mr-2 h-4 w-4" />
                      ) : state === 'Review' ? (
                        <Clock className="mr-2 h-4 w-4" />
                      ) : state === 'Approved' ? (
                        <CheckCircle className="mr-2 h-4 w-4" />
                      ) : state === 'Completed' ? (
                        <CheckCircle className="mr-2 h-4 w-4" />
                      ) : null}
                      Move to {state}
                    </Button>
                  ))}

                {canBlock && (
                  <Button
                    variant="outline"
                    className="text-red-600 hover:text-red-700 bg-transparent"
                    onClick={() => setBlockDialogOpen(true)}
                    disabled={actionLoading}
                  >
                    <Pause className="mr-2 h-4 w-4" />
                    Block
                  </Button>
                )}

                {canUnblock && (
                  <Button
                    variant="outline"
                    onClick={handleUnblock}
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}
                    Unblock
                  </Button>
                )}

                {canRework && (
                  <Button
                    variant="outline"
                    className="text-orange-600 hover:text-orange-700 bg-transparent"
                    onClick={() => setReworkDialogOpen(true)}
                    disabled={actionLoading}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Send to Rework
                  </Button>
                )}

                {isCompleted && (
                  <p className="text-sm text-muted-foreground py-2">
                    This work item is completed. No further actions available.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Description Card */}
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{data.description}</p>
            </CardContent>
          </Card>

          {/* History Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                History
              </CardTitle>
              <CardDescription>
                Complete audit trail of all changes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WorkItemHistory history={data.history} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Assigned To</p>
                  <p className="font-medium">
                    {data.assignedTo?.name || 'Unassigned'}
                  </p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Created By</p>
                  <p className="font-medium">{data.createdBy.name}</p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p className="font-medium">
                    {new Date(data.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3">
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Last Updated</p>
                  <p className="font-medium">
                    {new Date(data.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3">
                <History className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Version</p>
                  <p className="font-medium">{data.version}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Block Dialog */}
      <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Block Work Item</DialogTitle>
            <DialogDescription>
              Provide a reason for blocking this work item. While blocked, no
              state transitions are allowed.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="block-reason">Reason</Label>
              <Textarea
                id="block-reason"
                placeholder="Enter the reason for blocking..."
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBlock}
              disabled={!blockReason.trim() || actionLoading}
            >
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rework Dialog */}
      <Dialog open={reworkDialogOpen} onOpenChange={setReworkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send to Rework</DialogTitle>
            <DialogDescription>
              Provide a justification for sending this work item back for
              rework.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="rework-justification">Justification</Label>
              <Textarea
                id="rework-justification"
                placeholder="Enter the reason for rework..."
                value={reworkJustification}
                onChange={(e) => setReworkJustification(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReworkDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRework}
              disabled={!reworkJustification.trim() || actionLoading}
            >
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Send to Rework
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Work Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this work item? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={actionLoading}
            >
              {actionLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
