'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/context/language-context';
import { useEffect, useState } from 'react';
import { Skeleton } from '../ui/skeleton';
import { listAppointments, type AppointmentRecord } from '@/lib/booking-service';

export function AppointmentsTable() {
  const { t } = useTranslation();
  const [requests, setRequests] = useState<AppointmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchRequests() {
      try {
        const data = await listAppointments();
        setRequests(data);
      } catch (error) {
        console.error('Failed to fetch appointment requests:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchRequests();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('appointments_table_title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            {t('appointments_table_no_requests')}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('table_student_name')}</TableHead>
                <TableHead>{t('table_student_id')}</TableHead>
                <TableHead>{t('table_counselor')}</TableHead>
                <TableHead>{t('table_requested_date')}</TableHead>
                <TableHead>{t('table_reason')}</TableHead>
                <TableHead>{t('table_status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">{request.studentName}</TableCell>
                  <TableCell>{request.studentId}</TableCell>
                  <TableCell>{request.counselor.name}</TableCell>
                  <TableCell>
                    {request.date} {request.timeSlot ? `(${request.timeSlot})` : ''}
                  </TableCell>
                  <TableCell className="max-w-xs truncate">{request.reason}</TableCell>
                  <TableCell>
                    <Badge
                      className={cn({
                        'bg-yellow-400 text-yellow-900': request.status === 'Pending',
                        'bg-green-400 text-green-900': request.status === 'Confirmed',
                        'bg-gray-400 text-gray-900': request.status === 'Completed',
                        'bg-red-200 text-red-900': request.status === 'Cancelled',
                      })}
                    >
                      {request.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
