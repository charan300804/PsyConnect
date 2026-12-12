import { describe, it, expect, vi } from 'vitest';
import {
  createAppointmentBooking,
  hasSlotConflict,
  listAppointments,
  updateAppointmentStatus,
  validateBookingInput,
  type AppointmentRecord,
  type CreateBookingInput,
} from '@/lib/booking-service';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

const REFERENCE_DATE = new Date('2026-06-15T09:00:00Z');

const VALID_INPUT: CreateBookingInput = {
  studentName: 'Aarav Patel',
  studentId: 'STU-2026-042',
  studentEmail: 'aarav.patel@campus.edu',
  date: '2026-06-20',
  timeSlot: '10:30 AM',
  urgency: 'Priority',
  reason: 'Experiencing exam stress and trouble sleeping for two weeks.',
  counselor: {
    id: 'dr.ananya.sharma@campus.edu',
    name: 'Dr. Ananya Sharma',
  },
};

describe('appointment booking validation & conflict checks', () => {
  it('validates a well-formed future appointment booking', () => {
    const result = validateBookingInput(VALID_INPUT, REFERENCE_DATE);
    expect(result.valid).toBe(true);
  });

  it('rejects past dates, invalid email, and short reason', () => {
    const pastResult = validateBookingInput({ ...VALID_INPUT, date: '2026-06-10' }, REFERENCE_DATE);
    expect(pastResult.valid).toBe(false);
    if (!pastResult.valid) {
      expect(pastResult.errors[0]).toContain('past');
    }

    const emailResult = validateBookingInput({ ...VALID_INPUT, studentEmail: 'not-an-email' }, REFERENCE_DATE);
    expect(emailResult.valid).toBe(false);

    const reasonResult = validateBookingInput({ ...VALID_INPUT, reason: 'Too short' }, REFERENCE_DATE);
    expect(reasonResult.valid).toBe(false);
  });

  it('detects active slot conflicts while ignoring cancelled bookings', () => {
    const existing: AppointmentRecord[] = [
      {
        id: 'appt-1',
        studentName: 'Aarav Patel',
        studentId: 'STU-1',
        studentEmail: 'aarav@campus.edu',
        date: '2026-06-20',
        timeSlot: '10:30 AM',
        reason: 'Stress and sleep concerns',
        urgency: 'Routine',
        status: 'Pending',
        counselor: VALID_INPUT.counselor,
        createdAt: '2026-06-15T09:00:00.000Z',
        persistenceSource: 'firestore',
      },
      {
        id: 'appt-2',
        studentName: 'Maya Lin',
        studentId: 'STU-2',
        studentEmail: 'maya@campus.edu',
        date: '2026-06-20',
        timeSlot: '02:00 PM',
        reason: 'Follow-up check-in',
        urgency: 'Routine',
        status: 'Cancelled',
        counselor: VALID_INPUT.counselor,
        createdAt: '2026-06-15T09:00:00.000Z',
        persistenceSource: 'firestore',
      },
    ];

    expect(hasSlotConflict(existing, VALID_INPUT.counselor.id, '2026-06-20', '10:30 AM')).toBe(true);
    expect(hasSlotConflict(existing, VALID_INPUT.counselor.id, '2026-06-20', '02:00 PM')).toBe(false);
  });
});

describe('appointment booking persistence (Firestore + local fallback)', () => {
  it('persists to Firestore when available and caches locally', async () => {
    const storage = createMemoryStorage();
    const saveToFirestore = vi.fn().mockResolvedValue({ id: 'fs-doc-123' });
    const fetchByCounselorFromFirestore = vi.fn().mockResolvedValue([]);

    const { appointment, persistedTo } = await createAppointmentBooking(VALID_INPUT, {
      storage,
      referenceDate: REFERENCE_DATE,
      saveToFirestore,
      fetchByCounselorFromFirestore,
    });

    expect(persistedTo).toBe('firestore');
    expect(appointment.id).toBe('fs-doc-123');
    expect(appointment.persistenceSource).toBe('firestore');
    expect(appointment.status).toBe('Pending');
    expect(saveToFirestore).toHaveBeenCalledTimes(1);

    const listed = await listAppointments(
      { studentEmail: VALID_INPUT.studentEmail },
      { storage, fetchAllFromFirestore: vi.fn().mockResolvedValue([]) }
    );
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe('fs-doc-123');
  });

  it('gracefully falls back to local storage when Firestore fails', async () => {
    const storage = createMemoryStorage();
    const failingSave = vi.fn().mockRejectedValue(new Error('Permission denied'));
    const failingFetch = vi.fn().mockRejectedValue(new Error('Offline'));

    const { appointment, persistedTo } = await createAppointmentBooking(VALID_INPUT, {
      storage,
      referenceDate: REFERENCE_DATE,
      saveToFirestore: failingSave,
      fetchByCounselorFromFirestore: failingFetch,
    });

    expect(persistedTo).toBe('local');
    expect(appointment.id.startsWith('local-')).toBe(true);
    expect(appointment.persistenceSource).toBe('local');

    const listed = await listAppointments(
      { counselorId: VALID_INPUT.counselor.id },
      { storage, fetchByCounselorFromFirestore: failingFetch }
    );
    expect(listed).toHaveLength(1);
    expect(listed[0].studentId).toBe(VALID_INPUT.studentId);
  });

  it('prevents double-booking the same counselor, date, and time slot', async () => {
    const storage = createMemoryStorage();
    const saveToFirestore = vi.fn().mockResolvedValue({ id: 'fs-doc-1' });
    const fetchByCounselorFromFirestore = vi.fn().mockResolvedValue([]);

    await createAppointmentBooking(VALID_INPUT, {
      storage,
      referenceDate: REFERENCE_DATE,
      saveToFirestore,
      fetchByCounselorFromFirestore,
    });

    await expect(
      createAppointmentBooking(VALID_INPUT, {
        storage,
        referenceDate: REFERENCE_DATE,
        saveToFirestore,
        fetchByCounselorFromFirestore,
      })
    ).rejects.toThrow(/already booked/i);
  });

  it('updates appointment status in both Firestore and local cache', async () => {
    const storage = createMemoryStorage();
    const saveToFirestore = vi.fn().mockResolvedValue({ id: 'fs-doc-99' });
    const updateInFirestore = vi.fn().mockResolvedValue({ id: 'fs-doc-99', status: 'Confirmed' });

    await createAppointmentBooking(VALID_INPUT, {
      storage,
      referenceDate: REFERENCE_DATE,
      saveToFirestore,
      fetchByCounselorFromFirestore: vi.fn().mockResolvedValue([]),
    });

    const result = await updateAppointmentStatus('fs-doc-99', 'Confirmed', {
      storage,
      updateInFirestore,
    });

    expect(result.status).toBe('Confirmed');
    expect(result.syncedToFirestore).toBe(true);
    expect(updateInFirestore).toHaveBeenCalledWith('fs-doc-99', { status: 'Confirmed' });

    const listed = await listAppointments(undefined, {
      storage,
      fetchAllFromFirestore: vi.fn().mockRejectedValue(new Error('offline')),
    });
    expect(listed[0].status).toBe('Confirmed');
  });
});
