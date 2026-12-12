import { z } from 'zod';
import { addDocument, getCollection, getCollectionWhere, updateDocument } from './firestore-service';
import type { Counselor } from './counselor-data';

export const APPOINTMENT_TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
] as const;

export type AppointmentTimeSlot = (typeof APPOINTMENT_TIME_SLOTS)[number];
export type AppointmentUrgency = 'Routine' | 'Priority' | 'Urgent';
export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface AppointmentRecord {
  id: string;
  studentName: string;
  studentId: string;
  studentEmail: string;
  date: string; // YYYY-MM-DD
  timeSlot: AppointmentTimeSlot;
  reason: string;
  urgency: AppointmentUrgency;
  status: AppointmentStatus;
  counselor: Counselor;
  createdAt: string;
  persistenceSource: 'firestore' | 'local';
}

export const bookingInputSchema = z.object({
  studentName: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  studentId: z.string().trim().min(1, 'Student ID is required.'),
  studentEmail: z.string().trim().email('Please enter a valid email address.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.'),
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS, {
    errorMap: () => ({ message: 'Please select a valid appointment time slot.' }),
  }),
  reason: z.string().trim().min(10, 'Please provide a brief reason (at least 10 characters).'),
  urgency: z.enum(['Routine', 'Priority', 'Urgent']).default('Routine'),
  counselor: z.object({
    id: z.string().trim().min(1, 'Counselor ID is required.'),
    name: z.string().trim().min(1, 'Counselor name is required.'),
    specialty: z.string().optional(),
  }),
});

export type CreateBookingInput = z.input<typeof bookingInputSchema>;
export type ValidatedBookingInput = z.infer<typeof bookingInputSchema>;

export interface BookingFilter {
  studentEmail?: string;
  studentId?: string;
  counselorId?: string;
}

export interface BookingPersistenceDeps {
  saveToFirestore?: (data: Omit<AppointmentRecord, 'id' | 'persistenceSource'>) => Promise<{ id: string }>;
  fetchAllFromFirestore?: () => Promise<AppointmentRecord[]>;
  fetchByCounselorFromFirestore?: (counselorId: string) => Promise<AppointmentRecord[]>;
  updateInFirestore?: (id: string, updates: Partial<AppointmentRecord>) => Promise<unknown>;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  referenceDate?: Date;
}

export const LOCAL_APPOINTMENTS_STORAGE_KEY = 'psyconnect_appointments_v1';

function getTodayDateString(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateBookingInput(
  input: CreateBookingInput,
  referenceDate: Date = new Date()
): { valid: true; data: ValidatedBookingInput } | { valid: false; errors: string[] } {
  const parsed = bookingInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((issue) => issue.message),
    };
  }

  const todayStr = getTodayDateString(referenceDate);
  if (parsed.data.date < todayStr) {
    return {
      valid: false,
      errors: ['Appointment date cannot be in the past.'],
    };
  }

  return { valid: true, data: parsed.data };
}

export function hasSlotConflict(
  existingAppointments: AppointmentRecord[],
  counselorId: string,
  date: string,
  timeSlot: string
): boolean {
  return existingAppointments.some(
    (appt) =>
      appt.status !== 'Cancelled' &&
      appt.counselor.id.toLowerCase() === counselorId.toLowerCase() &&
      appt.date === date &&
      appt.timeSlot === timeSlot
  );
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  return window.localStorage;
}

export function readLocalAppointments(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getDefaultStorage()
): AppointmentRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_APPOINTMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AppointmentRecord[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalAppointments(
  appointments: AppointmentRecord[],
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCAL_APPOINTMENTS_STORAGE_KEY, JSON.stringify(appointments));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

function normalizeRemoteAppointment(raw: Record<string, any>): AppointmentRecord {
  const createdAt =
    typeof raw.createdAt === 'string'
      ? raw.createdAt
      : raw.createdAt?.toDate
        ? raw.createdAt.toDate().toISOString()
        : new Date().toISOString();

  return {
    id: String(raw.id),
    studentName: String(raw.studentName || ''),
    studentId: String(raw.studentId || ''),
    studentEmail: String(raw.studentEmail || ''),
    date: String(raw.date || ''),
    timeSlot: (APPOINTMENT_TIME_SLOTS.includes(raw.timeSlot) ? raw.timeSlot : '10:30 AM') as AppointmentTimeSlot,
    reason: String(raw.reason || ''),
    urgency: (['Routine', 'Priority', 'Urgent'].includes(raw.urgency) ? raw.urgency : 'Routine') as AppointmentUrgency,
    status: (['Pending', 'Confirmed', 'Completed', 'Cancelled'].includes(raw.status)
      ? raw.status
      : 'Pending') as AppointmentStatus,
    counselor: {
      id: String(raw.counselor?.id || ''),
      name: String(raw.counselor?.name || 'Campus Counselor'),
      specialty: raw.counselor?.specialty,
    },
    createdAt,
    persistenceSource: 'firestore',
  };
}

function mergeAppointments(remote: AppointmentRecord[], local: AppointmentRecord[]): AppointmentRecord[] {
  const byId = new Map<string, AppointmentRecord>();
  for (const item of local) {
    byId.set(item.id, item);
  }
  for (const item of remote) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function applyBookingFilter(items: AppointmentRecord[], filter?: BookingFilter): AppointmentRecord[] {
  if (!filter) return items;
  return items.filter((item) => {
    if (filter.counselorId && item.counselor.id.toLowerCase() !== filter.counselorId.toLowerCase()) {
      return false;
    }
    if (filter.studentEmail && item.studentEmail.toLowerCase() !== filter.studentEmail.toLowerCase()) {
      return false;
    }
    if (filter.studentId && item.studentId.toLowerCase() !== filter.studentId.toLowerCase()) {
      return false;
    }
    return true;
  });
}

export async function listAppointments(
  filter?: BookingFilter,
  deps: BookingPersistenceDeps = {}
): Promise<AppointmentRecord[]> {
  const storage = deps.storage !== undefined ? deps.storage : getDefaultStorage();
  const localRecords = readLocalAppointments(storage);

  let remoteRecords: AppointmentRecord[] = [];
  try {
    if (filter?.counselorId) {
      const fetcher =
        deps.fetchByCounselorFromFirestore ??
        ((cId: string) => getCollectionWhere<Record<string, any>>('appointmentRequests', 'counselor.id', '==', cId));
      const raw = await fetcher(filter.counselorId);
      remoteRecords = raw.map((r) => normalizeRemoteAppointment(r as Record<string, any>));
    } else {
      const fetcher =
        deps.fetchAllFromFirestore ??
        (() => getCollection<Record<string, any>>('appointmentRequests'));
      const raw = await fetcher();
      remoteRecords = raw.map((r) => normalizeRemoteAppointment(r as Record<string, any>));
    }
  } catch {
    // Gracefully fall back to local records when Firestore is unreachable or unauthenticated
  }

  const merged = mergeAppointments(remoteRecords, localRecords);
  return applyBookingFilter(merged, filter);
}

export async function createAppointmentBooking(
  input: CreateBookingInput,
  deps: BookingPersistenceDeps = {}
): Promise<{ appointment: AppointmentRecord; persistedTo: 'firestore' | 'local' }> {
  const validation = validateBookingInput(input, deps.referenceDate);
  if (!validation.valid) {
    throw new Error(validation.errors[0]);
  }

  const data = validation.data;
  const storage = deps.storage !== undefined ? deps.storage : getDefaultStorage();
  const existing = await listAppointments({ counselorId: data.counselor.id }, deps);

  if (hasSlotConflict(existing, data.counselor.id, data.date, data.timeSlot)) {
    throw new Error(
      `${data.counselor.name} is already booked on ${data.date} at ${data.timeSlot}. Please pick another time slot.`
    );
  }

  const createdAt = (deps.referenceDate ?? new Date()).toISOString();
  const basePayload: Omit<AppointmentRecord, 'id' | 'persistenceSource'> = {
    studentName: data.studentName,
    studentId: data.studentId,
    studentEmail: data.studentEmail,
    date: data.date,
    timeSlot: data.timeSlot,
    reason: data.reason,
    urgency: data.urgency,
    status: 'Pending',
    counselor: data.counselor,
    createdAt,
  };

  const saver =
    deps.saveToFirestore ??
    ((payload: Omit<AppointmentRecord, 'id' | 'persistenceSource'>) =>
      addDocument('appointmentRequests', payload));

  let appointment: AppointmentRecord;
  let persistedTo: 'firestore' | 'local';

  try {
    const saved = await saver(basePayload);
    appointment = {
      ...basePayload,
      id: saved.id,
      persistenceSource: 'firestore',
    };
    persistedTo = 'firestore';
  } catch {
    appointment = {
      ...basePayload,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      persistenceSource: 'local',
    };
    persistedTo = 'local';
  }

  // Always cache locally so booking history works immediately even across refreshes/offline states
  const currentLocal = readLocalAppointments(storage);
  writeLocalAppointments([appointment, ...currentLocal.filter((a) => a.id !== appointment.id)], storage);

  return { appointment, persistedTo };
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  deps: BookingPersistenceDeps = {}
): Promise<{ id: string; status: AppointmentStatus; syncedToFirestore: boolean }> {
  const storage = deps.storage !== undefined ? deps.storage : getDefaultStorage();
  let syncedToFirestore = false;

  if (!appointmentId.startsWith('local-')) {
    const updater =
      deps.updateInFirestore ??
      ((id: string, updates: Partial<AppointmentRecord>) =>
        updateDocument('appointmentRequests', id, updates));
    try {
      await updater(appointmentId, { status });
      syncedToFirestore = true;
    } catch {
      syncedToFirestore = false;
    }
  }

  const currentLocal = readLocalAppointments(storage);
  const updatedLocal = currentLocal.map((item) =>
    item.id === appointmentId ? { ...item, status } : item
  );
  writeLocalAppointments(updatedLocal, storage);

  return { id: appointmentId, status, syncedToFirestore };
}
