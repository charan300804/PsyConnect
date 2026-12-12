'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, Cloud, HardDrive, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  listAppointments,
  updateAppointmentStatus,
  type AppointmentRecord,
} from '@/lib/booking-service';
import { useToast } from '@/hooks/use-toast';

interface BookingHistoryProps {
  refreshTrigger?: number;
}

export default function BookingHistory({ refreshTrigger = 0 }: BookingHistoryProps) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const { toast } = useToast();

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await listAppointments();
      setAppointments(items);
    } catch (error) {
      console.error('Failed to load appointment history:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshTrigger]);

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    try {
      await updateAppointmentStatus(id, 'Cancelled');
      setAppointments((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'Cancelled' } : item))
      );
      toast({
        title: 'Appointment Cancelled',
        description: 'Your appointment request has been cancelled.',
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Unable to cancel appointment. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <Card className="max-w-3xl mx-auto mt-8 glass border-white/20 dark:border-white/10 shadow-xl backdrop-blur-md bg-white/40 dark:bg-black/20">
      <CardHeader className="border-b border-white/10 dark:border-white/5">
        <CardTitle className="text-xl font-bold font-headline">Your Appointment History</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : appointments.length === 0 ? (
          <p className="text-center text-muted-foreground py-8 text-sm">
            No appointments scheduled yet. Use the form above to request a session with a counselor.
          </p>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="p-4 rounded-xl bg-white/60 dark:bg-white/5 border border-white/30 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-base">{appt.counselor.name}</span>
                    <Badge
                      className={cn({
                        'bg-yellow-400 text-yellow-950': appt.status === 'Pending',
                        'bg-green-500 text-white': appt.status === 'Confirmed',
                        'bg-slate-400 text-slate-950': appt.status === 'Completed',
                        'bg-red-200 text-red-900': appt.status === 'Cancelled',
                      })}
                    >
                      {appt.status}
                    </Badge>
                    {appt.urgency !== 'Routine' && (
                      <Badge variant={appt.urgency === 'Urgent' ? 'destructive' : 'secondary'}>
                        {appt.urgency}
                      </Badge>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      {appt.persistenceSource === 'firestore' ? (
                        <>
                          <Cloud className="w-3 h-3" /> Cloud Synced
                        </>
                      ) : (
                        <>
                          <HardDrive className="w-3 h-3" /> Local Fallback
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {appt.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {appt.timeSlot}
                    </span>
                    <span>Student: {appt.studentName} ({appt.studentId})</span>
                  </div>
                  <p className="text-sm text-foreground/80 line-clamp-2">{appt.reason}</p>
                </div>

                {appt.status === 'Pending' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCancel(appt.id)}
                    disabled={cancellingId === appt.id}
                    className="self-start sm:self-center text-destructive hover:text-destructive"
                  >
                    <XCircle className="w-4 h-4 mr-1.5" />
                    Cancel
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
