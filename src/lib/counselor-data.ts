import { getUsers, User } from './user-store';

export type Counselor = {
  id: string;
  name: string;
  specialty?: string;
};

export const DEFAULT_CAMPUS_COUNSELORS: Counselor[] = [
  {
    id: 'dr.ananya.sharma@campus.edu',
    name: 'Dr. Ananya Sharma',
    specialty: 'Anxiety, Stress & Academic Pressure',
  },
  {
    id: 'dr.marcus.chen@campus.edu',
    name: 'Dr. Marcus Chen',
    specialty: 'Depression, Mood & Sleep Support',
  },
  {
    id: 'priya.nair.lcsw@campus.edu',
    name: 'Priya Nair, LCSW',
    specialty: 'Crisis Support, Relationships & Transition',
  },
];

// Fetches counselors registered via localStorage (for counselor login/dashboard).
export function getRegisteredCounselors(): Counselor[] {
  const counselorUsers: User[] = getUsers('counselor');
  return counselorUsers.map((user) => ({
    id: user.email,
    name: user.fullName,
  }));
}

// Returns registered counselors combined with default verified campus counselors (deduplicated by ID).
export function getAvailableCounselors(): Counselor[] {
  const registered = getRegisteredCounselors();
  const seen = new Set(registered.map((c) => c.id.toLowerCase()));
  const merged = [...registered];

  for (const fallback of DEFAULT_CAMPUS_COUNSELORS) {
    if (!seen.has(fallback.id.toLowerCase())) {
      merged.push(fallback);
    }
  }

  return merged;
}
