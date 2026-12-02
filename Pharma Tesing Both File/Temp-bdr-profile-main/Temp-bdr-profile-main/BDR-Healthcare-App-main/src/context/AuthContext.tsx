import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';

import { supabase } from '@/src/lib/supabase';

type UserRole = 'user' | 'doctor' | null;

// Row from public.users for the signed-in patient/user. This is the ONLY source
// of "who is logged in" for user screens (the app has no Supabase Auth session
// yet), so every user screen must load data by userProfile.id.
export type UserProfile = {
  id: number;
  name: string | null;
  mobile: string | null;
  email: string | null;
};

type AuthContextType = {
  role: UserRole;
  setRole: (role: UserRole) => void;

  session: Session | null;
  setSession: (session: Session | null) => void;

  doctorId: string | null;
  setDoctorId: (id: string | null) => void;

  userProfile: UserProfile | null;
  setUserProfile: (profile: UserProfile | null) => void;

  /** True once the saved identity has been restored from storage (after app refresh). */
  profileLoaded: boolean;

  logout: () => Promise<void>;
};

const USER_PROFILE_KEY = 'bdr_user_profile';
const DOCTOR_ID_KEY = 'bdr_doctor_id';

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [role, setRole] = useState<UserRole>(null);

  const [session, setSession] =
    useState<Session | null>(null);

  const [doctorId, setDoctorIdState] =
    useState<string | null>(null);

  const [userProfile, setUserProfileState] =
    useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Restore the signed-in identity after an app reload.
  useEffect(() => {
    AsyncStorage.multiGet([USER_PROFILE_KEY, DOCTOR_ID_KEY])
      .then((pairs) => {
        const rawProfile = pairs[0]?.[1];
        const rawDoctorId = pairs[1]?.[1];

        if (rawDoctorId) {
          setDoctorIdState(rawDoctorId);
          setRole('doctor');
          return;
        }

        if (rawProfile) {
          const saved = JSON.parse(rawProfile) as UserProfile;
          if (saved?.id) {
            setUserProfileState(saved);
            setRole('user');
          }
        }
      })
      .catch(() => {})
      .finally(() => setProfileLoaded(true));
  }, []);

  // Setting one identity always clears the other, so a previous account's
  // id can never leak into the next login.
  const setUserProfile = (profile: UserProfile | null) => {
    setUserProfileState(profile);
    if (profile) {
      setDoctorIdState(null);
      AsyncStorage.multiRemove([DOCTOR_ID_KEY]).catch(() => {});
      AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile)).catch(() => {});
    } else {
      AsyncStorage.removeItem(USER_PROFILE_KEY).catch(() => {});
    }
  };

  const setDoctorId = (id: string | null) => {
    setDoctorIdState(id);
    if (id) {
      setUserProfileState(null);
      AsyncStorage.multiRemove([USER_PROFILE_KEY]).catch(() => {});
      AsyncStorage.setItem(DOCTOR_ID_KEY, id).catch(() => {});
    } else {
      AsyncStorage.removeItem(DOCTOR_ID_KEY).catch(() => {});
    }
  };

  const logout = async () => {
    setSession(null);
    setRole(null);
    setDoctorIdState(null);
    setUserProfileState(null);
    await AsyncStorage.multiRemove([USER_PROFILE_KEY, DOCTOR_ID_KEY]).catch(() => {});
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        role,
        setRole,
        session,
        setSession,
        doctorId,
        setDoctorId,
        userProfile,
        setUserProfile,
        profileLoaded,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuthContext must be used inside AuthProvider'
    );
  }

  return context;
}
