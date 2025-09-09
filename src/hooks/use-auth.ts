
'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

type AuthHook = (options?: { redirectOn?: 'loggedIn' | 'loggedOut' }) => {
  loading: boolean;
  userLoggedIn: boolean;
};

const createAuthHook = (
  storageKey: string,
  loginPath: string,
  dashboardPath: string
): AuthHook => {
  return (options = {}) => {
    const { redirectOn = 'loggedOut' } = options;
    const router = useRouter();
    const pathname = usePathname();
    const [loading, setLoading] = useState(true);
    const [userLoggedIn, setUserLoggedIn] = useState(false);

    useEffect(() => {
      // Ensure this runs only on the client
      if (typeof window !== 'undefined') {
        const session = localStorage.getItem(storageKey);
        const isLoggedIn = !!session;
        setUserLoggedIn(isLoggedIn);

        // Determine if we are on a login page
        const isOnLoginPage = pathname.startsWith(loginPath);

        // Redirect if user is not logged in and trying to access a protected page
        if (redirectOn === 'loggedOut' && !isLoggedIn && !isOnLoginPage) {
          router.replace(loginPath);
        }
        // Redirect if user is logged in and trying to access the login page
        else if (redirectOn === 'loggedIn' && isLoggedIn && isOnLoginPage) {
          router.replace(dashboardPath);
        } else {
          setLoading(false);
        }
      }
    }, [pathname, router, redirectOn]);

    return { loading, userLoggedIn };
  };
};

export const useAdminAuth = createAuthHook('adminLoggedIn', '/login/admin', '/admin/dashboard');
export const useDoctorAuth = createAuthHook('loggedInDoctorId', '/login/doctor', '/doctor/dashboard');
export const useReceptionistAuth = createAuthHook('receptionistLoggedIn', '/login/receptionist', '/receptionist/dashboard');
