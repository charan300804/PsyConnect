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
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/context/language-context';
import { useEffect, useState } from 'react';
import { Skeleton } from '../ui/skeleton';
import {
  listAppointments,
  updateAppointmentStatus,
  type AppointmentRecord,
  type AppointmentStatus,
} from '@/lib/booking-service';

type CounselorAppointmentsTableProps = {
  counselorId: string;
};

export default function CounselorAppointmentsTable({ counselorId }: CounselorAppointmentsTableProps) {
  const { t } = useTranslation();
  const [filteredAppointments, setFilteredAppointments] = useState<AppointmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchAppointments() {
      if (!counselorId) return;
      try {
        const data = await listAppointments({ counselorId });
        setFilteredAppointments(data);
      } catch (error) {
        console.error('Failed to fetch counselor appointments:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchAppointments();
  }, [counselorId]);

  const handleStatusChange = async (id: string, status: AppointmentStatus) => {
    await updateAppointmentStatus(id, status);
    setFilteredAppointments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('counselor_appointments_table_title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            {t('counselor_appointments_table_no_requests')}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('table_student_name')}</TableHead>
                <TableHead>{t('table_student_id')}</TableHead>
                <TableHead>{t('table_requested_date')}</TableHead>
                <TableHead>{t('table_reason')}</TableHead>
                <TableHead>{t('table_status')}</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAppointments.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">{request.studentName}</TableCell>
                  <TableCell>{request.studentId}</TableCell>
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
                  <TableCell className="text-right space-x-2">
                    {request.status === 'Pending' && (
                      <Button size="sm" variant="outline" onClick={() => handleStatusChange(request.id, 'Confirmed')}>
                        Confirm
                      </Button>
                    )}
                    {request.status === 'Confirmed' && (
                      <Button size="sm" variant="secondary" onClick={() => handleStatusChange(request.id, 'Completed')}>
                        Complete
                      </Button>
                    )}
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
