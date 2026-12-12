'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { CalendarIcon, Clock, Loader2 } from 'lucide-react';
import { Calendar } from '../ui/calendar';
import { format, startOfDay } from 'date-fns';
import { Textarea } from '../ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { getAvailableCounselors, Counselor } from '@/lib/counselor-data';
import {
  APPOINTMENT_TIME_SLOTS,
  createAppointmentBooking,
  type AppointmentRecord,
  type AppointmentTimeSlot,
  type AppointmentUrgency,
} from '@/lib/booking-service';
import { detectCrisisSignals } from '@/lib/crisis-support';
import CrisisEscalationBanner from '@/components/safety/crisis-escalation-banner';
import { useTranslation } from '@/context/language-context';
import { useAuth } from '@/context/auth-context';
import { useState, useEffect, useMemo } from 'react';

const formSchema = z.object({
  name: z.string().trim().min(2, { message: 'Name must be at least 2 characters.' }),
  studentId: z.string().trim().min(1, { message: 'Student ID is required.' }),
  email: z.string().trim().email({ message: 'Please enter a valid email address.' }),
  counselorId: z.string({ required_error: 'Please select a counselor.' }).min(1, 'Please select a counselor.'),
  date: z.date({
    required_error: 'A date for the appointment is required.',
  }),
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS, {
    required_error: 'Please select a preferred time slot.',
  }),
  urgency: z.enum(['Routine', 'Priority', 'Urgent']).default('Routine'),
  reason: z.string().trim().min(10, { message: 'Please provide a brief reason for your visit (at least 10 characters).' }),
});

export type BookingFormValues = z.infer<typeof formSchema>;

interface BookingFormProps {
  onBookingCreated?: (appointment: AppointmentRecord) => void;
}

export default function BookingForm({ onBookingCreated }: BookingFormProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { authState } = useAuth();
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setCounselors(getAvailableCounselors());
  }, []);

  const form = useForm<BookingFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: authState.userName || '',
      studentId: '',
      email: '',
      counselorId: '',
      timeSlot: '10:30 AM',
      urgency: 'Routine',
      reason: '',
    },
  });

  const reasonValue = form.watch('reason');
  const reasonCrisisSignal = useMemo(() => detectCrisisSignals(reasonValue || ''), [reasonValue]);

  const onSubmit = async (data: BookingFormValues) => {
    const selectedCounselor = counselors.find((c) => c.id === data.counselorId);

    if (!selectedCounselor) {
      toast({
        title: t('toast_error_title'),
        description: t('toast_counselor_not_found_description'),
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const { appointment, persistedTo } = await createAppointmentBooking({
        studentName: data.name,
        studentId: data.studentId,
        studentEmail: data.email,
        date: format(data.date, 'yyyy-MM-dd'),
        timeSlot: data.timeSlot as AppointmentTimeSlot,
        urgency: data.urgency as AppointmentUrgency,
        reason: data.reason,
        counselor: selectedCounselor,
      });

      toast({
        title: t('toast_appointment_booked_title'),
        description:
          persistedTo === 'firestore'
            ? `${t('toast_appointment_booked_description', { date: format(data.date, 'PPP') })} (${data.timeSlot} — synced to cloud).`
            : `${t('toast_appointment_booked_description', { date: format(data.date, 'PPP') })} (${data.timeSlot} — saved locally).`,
      });

      onBookingCreated?.(appointment);
      form.reset({
        name: data.name,
        studentId: data.studentId,
        email: data.email,
        counselorId: '',
        timeSlot: '10:30 AM',
        urgency: 'Routine',
        reason: '',
      });
    } catch (error) {
      toast({
        title: t('toast_error_title'),
        description: error instanceof Error ? error.message : 'Failed to book appointment. Please try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const todayStart = startOfDay(new Date());

  return (
    <Card className="max-w-3xl mx-auto glass border-white/20 dark:border-white/10 shadow-2xl backdrop-blur-md bg-white/40 dark:bg-black/20">
      <CardHeader className="text-center pb-8 border-b border-white/10 dark:border-white/5">
        <CardTitle className="text-3xl font-bold font-headline bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
          {t('booking_form_title')}
        </CardTitle>
        <p className="text-muted-foreground mt-2">
          Schedule a confidential session with our campus counselors.
        </p>
      </CardHeader>
      <CardContent className="pt-8 space-y-6">
        {reasonCrisisSignal.requiresEscalation && reasonCrisisSignal.severity !== 'none' && (
          <CrisisEscalationBanner
            severity={reasonCrisisSignal.severity}
            helplines={reasonCrisisSignal.helplines}
            compact
          />
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">{t('form_full_name')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t('form_full_name')}
                        {...field}
                        className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20 transition-all duration-200"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="studentId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">{t('form_student_id')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t('form_student_id')}
                        {...field}
                        className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20 transition-all duration-200"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">{t('form_email')}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder={t('form_email')}
                        {...field}
                        className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20 transition-all duration-200"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="urgency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">Session Priority</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20">
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Routine">Routine Check-in</SelectItem>
                        <SelectItem value="Priority">Priority (Within 48 hrs)</SelectItem>
                        <SelectItem value="Urgent">Urgent Support Needed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <FormField
                control={form.control}
                name="counselorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">{t('form_select_counselor')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20">
                          <SelectValue placeholder={t('form_select_counselor_placeholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {counselors.map((counselor) => (
                          <SelectItem key={counselor.id} value={counselor.id}>
                            {counselor.name}
                            {counselor.specialty ? ` — ${counselor.specialty}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="text-foreground/80 font-medium">{t('form_preferred_date')}</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant="outline"
                            className={cn(
                              'w-full h-12 pl-3 text-left font-normal bg-white/40 border-white/20 hover:bg-white/60',
                              !field.value && 'text-muted-foreground'
                            )}
                          >
                            {field.value ? format(field.value, 'PPP') : <span>{t('form_pick_date')}</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) => date < todayStart || date < new Date('1900-01-01')}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timeSlot"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground/80 font-medium">Preferred Time</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20">
                          <Clock className="w-4 h-4 mr-2 opacity-60" />
                          <SelectValue placeholder="Select time" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {APPOINTMENT_TIME_SLOTS.map((slot) => (
                          <SelectItem key={slot} value={slot}>
                            {slot}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-foreground/80 font-medium">{t('form_reason_for_appointment')}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={t('form_reason_placeholder')}
                      className="resize-none min-h-[120px] bg-white/40 border-white/20 focus:border-primary/50 focus:ring-primary/20 transition-all duration-200"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              disabled={isSubmitting || counselors.length === 0}
              className="w-full h-12 text-lg font-medium shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all duration-300 mt-4"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Booking Appointment...
                </>
              ) : (
                t('book_appointment_button')
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
