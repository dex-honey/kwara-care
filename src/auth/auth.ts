import { useCallback, useState } from 'react';
import { UserRole } from '../types';

/*
  Demo sign-in only. There is no server, so accounts and PINs live in the browser
  and nothing here protects data. A real deployment must verify staff on a server.
*/

export interface StaffUser {
  id: string;
  staffId: string;
  name: string;
  title: string;
  role: UserRole;
  clinicId?: string;
  /** Officers-in-charge also approve restock requests for their facility. */
  access: 'nurse' | 'oic' | 'coordinator';
  pin: string;
}

export const DEMO_USERS: StaffUser[] = [
  { id: 'u-okelele', staffId: 'KW-1001', name: 'Aishat Yusuf', title: 'CHEW, Okelele PHC', role: 'health_worker', clinicId: 'phc-okelele', access: 'nurse', pin: '1234' },
  { id: 'u-okelele-oic', staffId: 'KW-2001', name: 'Kehinde Afolabi', title: 'Officer-in-charge, Okelele PHC', role: 'health_worker', clinicId: 'phc-okelele', access: 'oic', pin: '1234' },
  { id: 'u-kosubosu', staffId: 'KW-1002', name: 'Ibrahim Bio', title: 'CHO, Kosubosu PHC', role: 'health_worker', clinicId: 'phc-kosubosu', access: 'nurse', pin: '1234' },
  { id: 'u-share', staffId: 'KW-1003', name: 'Funmilayo Adeyemi', title: 'Nurse, Share PHC', role: 'health_worker', clinicId: 'phc-share', access: 'nurse', pin: '1234' },
  { id: 'u-lafiagi', staffId: 'KW-1004', name: 'Ndagi Mohammed', title: 'Nurse, Lafiagi PHC', role: 'health_worker', clinicId: 'phc-lafiagi', access: 'nurse', pin: '1234' },
  { id: 'u-offa', staffId: 'KW-1005', name: 'Bukola Olanrewaju', title: 'Nurse, Offa Model PHC', role: 'health_worker', clinicId: 'phc-offa', access: 'nurse', pin: '1234' },
  { id: 'u-state', staffId: 'KW-9001', name: 'State Coordinator', title: 'State Health Coordinator', role: 'coordinator', access: 'coordinator', pin: '1234' },
];

const SESSION_KEY = 'kwaracare-session';

export function findStaff(staffId: string): StaffUser | undefined {
  const q = staffId.trim().toUpperCase().replace(/\s+/g, '');
  const normalised = /^\d+$/.test(q) ? `KW-${q}` : q.startsWith('KW') && !q.includes('-') ? `KW-${q.slice(2)}` : q;
  return DEMO_USERS.find((u) => u.staffId === normalised);
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function useAuth() {
  const [user, setUser] = useState<StaffUser | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const { userId } = JSON.parse(raw) as { userId: string };
      return DEMO_USERS.find((u) => u.id === userId) ?? null;
    } catch {
      return null;
    }
  });

  const signIn = useCallback((u: StaffUser) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: u.id, signedInAt: new Date().toISOString() }));
    setUser(u);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  return { user, signIn, signOut };
}
