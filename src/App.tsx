import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { GlobalToastContainer } from './components/GlobalToastContainer';
import { GLOBAL_TOAST_DURATION } from './utils/toastConfig';
import { clearVerificationTalukasCache } from './hooks/useVerificationTalukas';
import { useLiveSyncConnection, useLiveSync } from './hooks/useLiveSync';
import { dispatchDashboardDataChanged } from './utils/dailyIncome';
import { CheckCircle2, Loader2 } from 'lucide-react';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  moduleKey: string
) {
  return lazy(async () => {
    const retryDelays = [150, 450];
    let lastError: unknown;

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        const mod = await importer();
        try {
          sessionStorage.removeItem(`om_lazy_reload_${moduleKey}`);
        } catch {
          // ignore storage errors
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (attempt < retryDelays.length) {
          await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        }
      }
    }

    // If a stale chunk/dep hash persists after retries, reload once automatically
    try {
      const reloadFlag = `om_lazy_reload_${moduleKey}`;
      if (!sessionStorage.getItem(reloadFlag)) {
        sessionStorage.setItem(reloadFlag, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    } catch {
      // ignore storage errors
    }

    throw lastError;
  });
}

const RegistrationModule = lazyWithRetry(
  () => import('./components/RegistrationModule').then((m) => ({ default: m.RegistrationModule })),
  'RegistrationModule'
);
const RenewalModule = lazyWithRetry(
  () => import('./components/RenewalModule').then((m) => ({ default: m.RenewalModule })),
  'RenewalModule'
);
const ClaimModule = lazyWithRetry(
  () => import('./components/ClaimModule').then((m) => ({ default: m.ClaimModule })),
  'ClaimModule'
);
const SearchModule = lazyWithRetry(
  () => import('./components/SearchModule').then((m) => ({ default: m.SearchModule })),
  'SearchModule'
);
const ReportsModule = lazyWithRetry(
  () => import('./components/ReportsModule').then((m) => ({ default: m.ReportsModule })),
  'ReportsModule'
);
const UserManagementModule = lazyWithRetry(
  () => import('./components/UserManagementModule').then((m) => ({ default: m.UserManagementModule })),
  'UserManagementModule'
);
const SettingsModule = lazyWithRetry(
  () => import('./components/SettingsModule').then((m) => ({ default: m.SettingsModule })),
  'SettingsModule'
);
const ActivityLogModule = lazyWithRetry(
  () => import('./components/ActivityLogModule').then((m) => ({ default: m.ActivityLogModule })),
  'ActivityLogModule'
);
const ProfileModule = lazyWithRetry(
  () => import('./components/ProfileModule').then((m) => ({ default: m.ProfileModule })),
  'ProfileModule'
);
const MasterExcelSyncModule = lazyWithRetry(
  () => import('./components/MasterExcelSyncModule').then((m) => ({ default: m.MasterExcelSyncModule })),
  'MasterExcelSyncModule'
);
const BotVerifierModule = lazyWithRetry(
  () => import('./components/BotVerifierModule').then((m) => ({ default: m.BotVerifierModule })),
  'BotVerifierModule'
);
const PendingVerificationModule = lazyWithRetry(
  () => import('./components/PendingVerificationModule').then((m) => ({ default: m.PendingVerificationModule })),
  'PendingVerificationModule'
);
const MaterialDistributionModule = lazyWithRetry(
  () => import('./components/MaterialDistributionModule').then((m) => ({ default: m.MaterialDistributionModule })),
  'MaterialDistributionModule'
);
const WhatsappGroupPendingModule = lazyWithRetry(
  () => import('./components/WhatsappGroupPendingModule').then((m) => ({ default: m.WhatsappGroupPendingModule })),
  'WhatsappGroupPendingModule'
);
const IwbmsCheckerModule = lazyWithRetry(
  () => import('./components/IwbmsCheckerModule').then((m) => ({ default: m.IwbmsCheckerModule })),
  'IwbmsCheckerModule'
);
const SubAgentManagementModule = lazyWithRetry(
  () => import('./components/SubAgentManagementModule').then((m) => ({ default: m.SubAgentManagementModule })),
  'SubAgentManagementModule'
);
const SubAgentEntriesModule = lazyWithRetry(
  () => import('./components/SubAgentEntriesModule').then((m) => ({ default: m.SubAgentEntriesModule })),
  'SubAgentEntriesModule'
);
const PdfEditorModule = lazyWithRetry(
  () => import('./modules/pdf-editor/PdfEditorModule').then((m) => ({ default: m.PdfEditorModule })),
  'PdfEditorModule'
);
const ClaimPaymentsModule = lazyWithRetry(
  () => import('./components/ClaimPaymentsModule').then((m) => ({ default: m.ClaimPaymentsModule })),
  'ClaimPaymentsModule'
);
const RenewalVerificationModule = lazyWithRetry(
  () => import('./components/RenewalVerificationModule').then((m) => ({ default: m.RenewalVerificationModule })),
  'RenewalVerificationModule'
);
const PrintSlipModal = lazyWithRetry(
  () => import('./components/PrintSlipModal').then((m) => ({ default: m.PrintSlipModal })),
  'PrintSlipModal'
);
const FutureFeaturesModal = lazyWithRetry(
  () => import('./components/FutureFeaturesModal').then((m) => ({ default: m.FutureFeaturesModal })),
  'FutureFeaturesModal'
);
const DailyStaffAttendanceModule = lazyWithRetry(
  () => import('./components/DailyStaffAttendanceModule').then((m) => ({ default: m.DailyStaffAttendanceModule })),
  'DailyStaffAttendanceModule'
);

const ModuleLoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center py-20">
    <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border border-slate-200/90 shadow-sm text-slate-600 text-sm font-semibold">
      <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
      <span>Loading module...</span>
    </div>
  </div>
);


import {
  User,
  WorkerRegistration,
  WorkerRenewal,
  WorkerClaim,
  WorkerFollowup,
  VerificationReminder,
  ActivityLog,
  OfficeSettings,
  Scheme,
} from './types';
import {
  INITIAL_SETTINGS,
  SCHEMES_LIST,
} from './data/mockData';

import { getStoredAccessToken } from './lib/googleAuth';

export default function App() {
  // Current logged in user (null = show Login page)
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      // Clear any stale localStorage session entries so closing a tab always logs out
      localStorage.removeItem('om_eseva_user');
      localStorage.removeItem('om_eseva_token');
      const sessionSaved = sessionStorage.getItem('om_eseva_user');
      return sessionSaved ? JSON.parse(sessionSaved) : null;
    } catch {
      sessionStorage.removeItem('om_eseva_user');
      sessionStorage.removeItem('om_eseva_token');
      localStorage.removeItem('om_eseva_user');
      localStorage.removeItem('om_eseva_token');
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Core Data Stores (loaded exclusively from TiDB / MySQL database)
  const [users, setUsers] = useState<User[]>([]);
  const [registrations, setRegistrations] = useState<WorkerRegistration[]>([]);
  const [renewals, setRenewals] = useState<WorkerRenewal[]>([]);
  const [claims, setClaims] = useState<WorkerClaim[]>([]);
  const [followups, setFollowups] = useState<WorkerFollowup[]>([]);
  const [reminders, setReminders] = useState<VerificationReminder[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<OfficeSettings>(INITIAL_SETTINGS);
  const [schemes, setSchemes] = useState<Scheme[]>(SCHEMES_LIST);
  const [customerHistoryQuery, setCustomerHistoryQuery] = useState<string>('');
  const [subAgentEntriesFilter, setSubAgentEntriesFilter] = useState<string>('all');
  const [attendanceSuccessMessage, setAttendanceSuccessMessage] = useState<string | null>(null);

  // Modals state
  const [printModalInfo, setPrintModalInfo] = useState<{
    type: 'registration' | 'renewal' | 'claim';
    data: any;
  } | null>(null);

  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);

  const getAuthHeaders = (userOverride?: User) => {
    const u = userOverride || currentUser;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const jwtToken = sessionStorage.getItem('om_eseva_token');
    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }
    if (u) {
      headers['x-user-id'] = u.id;
      headers['x-user-username'] = u.username;
      headers['x-user-role'] = u.role;
    }
    return headers;
  };

  const checkAdminTodayAttendance = async (userToAuth?: User): Promise<boolean> => {
    try {
      const headers = getAuthHeaders(userToAuth);
      const res = await fetch('/api/staff-attendance/today-status', { headers });
      if (res.ok) {
        const data = await res.json();
        if (!data.isCompleted && !data.isOfficeHoliday && (data.totalActiveStaff ?? 0) > 0) {
          setActiveTab('daily-staff-attendance');
          return true;
        }
      }
    } catch (err) {
      console.error('Error checking today attendance status:', err);
    }
    return false;
  };

  const loadRegistrations = () => {
    if (!currentUser) return;
    const headers = getAuthHeaders();
    if (currentUser.role === 'admin' || currentUser.permissions?.canRegister) {
      fetch('/api/registrations', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setRegistrations(data);
        })
        .catch(() => {});
    }
  };

  const loadRenewals = () => {
    if (!currentUser) return;
    const headers = getAuthHeaders();
    if (currentUser.role === 'admin' || currentUser.permissions?.canRenew) {
      fetch('/api/renewals', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setRenewals(data);
        })
        .catch(() => {});
    }
  };

  const loadClaims = () => {
    if (!currentUser) return;
    const headers = getAuthHeaders();
    if (currentUser.role === 'admin' || currentUser.permissions?.canClaim) {
      fetch('/api/claims', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setClaims(data);
        })
        .catch(() => {});
    }
  };

  const loadReminders = () => {
    if (!currentUser) return;
    const headers = getAuthHeaders();
    fetch('/api/verification-reminders', { headers })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setReminders(data);
      })
      .catch(() => {});
  };

  const handleUpdateReminder = async (item: VerificationReminder) => {
    try {
      const res = await fetch('/api/verification-reminders', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(item),
      });
      const updated = await res.json();
      if (res.ok) {
        setReminders((prev) => {
          const idx = prev.findIndex((r) => r.id === updated.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = updated;
            return next;
          }
          return [updated, ...prev];
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadFollowups = () => {
    if (!currentUser) return;
    const headers = getAuthHeaders();
    fetch('/api/followups', { headers })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setFollowups(data);
      })
      .catch(() => {});
  };

  const handleAddFollowup = async (data: Partial<WorkerFollowup>) => {
    try {
      const res = await fetch('/api/followups', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });
      const created = await res.json();
      if (res.ok) {
        setFollowups((prev) => [created, ...prev]);
      } else {
        alert(created.error || 'Failed to create follow-up');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCompleteFollowup = async (
    id: string,
    completedBy: string,
    completedDate?: string,
    nextFollowupData?: Partial<WorkerFollowup>
  ) => {
    try {
      const res = await fetch(`/api/followups/${id}/complete`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          completedBy,
          completedDate,
          ...(nextFollowupData
            ? {
                nextFollowupDate: (nextFollowupData as any).nextFollowupDate,
                nextFollowupTime: (nextFollowupData as any).nextFollowupTime,
                nextFollowupNote: (nextFollowupData as any).nextFollowupNote,
                nextAssignedUser: (nextFollowupData as any).nextAssignedUser,
              }
            : {}),
        }),
      });
      const updated = await res.json();
      if (res.ok) {
        loadFollowups();
      } else {
        alert(updated.error || 'Failed to complete follow-up');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateFollowup = async (id: string, updates: Partial<WorkerFollowup>) => {
    try {
      const res = await fetch(`/api/followups/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updates),
      });
      const updated = await res.json();
      if (res.ok) {
        setFollowups((prev) => prev.map((f) => (f.id === id ? updated : f)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteFollowup = async (id: string) => {
    try {
      const res = await fetch(`/api/followups/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setFollowups((prev) => prev.filter((f) => f.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenCustomerHistory = (query: string) => {
    setCustomerHistoryQuery(query);
    setActiveTab('customer-history');
  };

  // Fetch initial data & sync permissions from server APIs
  useEffect(() => {
    if (!currentUser) return;

    const headers = getAuthHeaders();

    // Sync current user profile and permissions directly from MySQL database
    fetch('/api/auth/me', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403 || res.status === 404) {
          handleLogout();
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        if (data.id && !data.error) {
          setCurrentUser(data);
          sessionStorage.setItem('om_eseva_user', JSON.stringify(data));
          localStorage.removeItem('om_eseva_user');
        } else if (data.error) {
          handleLogout();
        }
      })
      .catch(() => {});

    loadRegistrations();
    loadRenewals();
    loadClaims();
    loadFollowups();
    loadReminders();

    // Fetch Admin-only datasets
    if (currentUser.role === 'admin') {
      fetch('/api/users', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setUsers(data);
        })
        .catch(() => {});

      fetch('/api/activity-logs', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setLogs(data);
        })
        .catch(() => {});
    }

    fetch('/api/settings', { headers })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.officeName) setSettings(data);
      })
      .catch(() => {});

    const onRefreshClaimsEvent = () => {
      loadClaims();
    };
    window.addEventListener('refreshClaims', onRefreshClaimsEvent);

    return () => {
      window.removeEventListener('refreshClaims', onRefreshClaimsEvent);
    };
  }, [currentUser?.id]);

  // Single shared SSE connection for real-time cross-client synchronization
  useLiveSyncConnection(Boolean(currentUser));

  const isAuthenticated = Boolean(currentUser);
  const isAdminUser = currentUser?.role === 'admin';

  useLiveSync(['registrations'], loadRegistrations, 250, isAuthenticated);
  useLiveSync(['renewals'], loadRenewals, 250, isAuthenticated);
  useLiveSync(['claims'], loadClaims, 250, isAuthenticated);
  useLiveSync(['followups'], loadFollowups, 250, isAuthenticated);
  useLiveSync(['verification-reminders'], loadReminders, 250, isAuthenticated);
  useLiveSync(
    ['users'],
    () => {
      if (!currentUser || currentUser.role !== 'admin') return;
      fetch('/api/users', { headers: getAuthHeaders() })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setUsers(data);
        })
        .catch(() => {});
    },
    300,
    isAuthenticated && isAdminUser
  );
  useLiveSync(
    ['settings'],
    () => {
      if (!currentUser) return;
      fetch('/api/settings', { headers: getAuthHeaders() })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.officeName) setSettings(data);
        })
        .catch(() => {});
    },
    300,
    isAuthenticated
  );
  useLiveSync(
    ['activity-logs'],
    () => {
      if (!currentUser || currentUser.role !== 'admin') return;
      fetch('/api/activity-logs', { headers: getAuthHeaders() })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setLogs(data);
        })
        .catch(() => {});
    },
    400,
    isAuthenticated && isAdminUser
  );

  // Login & Logout Handlers
  const handleLoginSuccess = async (user: User, _rememberMe: boolean = false) => {
    setCurrentUser(user);
    sessionStorage.setItem('om_eseva_user', JSON.stringify(user));
    localStorage.removeItem('om_eseva_user');
    localStorage.removeItem('om_eseva_token');

    if (user.role === 'admin') {
      const redirected = await checkAdminTodayAttendance(user);
      if (!redirected) {
        setActiveTab('dashboard');
      }
    } else {
      setActiveTab('dashboard');
    }
  };

  const handleLogout = () => {
    if (currentUser) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ username: currentUser.username, role: currentUser.role }),
      }).catch(() => {});
    }

    setCurrentUser(null);
    clearVerificationTalukasCache();
    sessionStorage.removeItem('om_eseva_user');
    localStorage.removeItem('om_eseva_user');
    sessionStorage.removeItem('om_eseva_token');
    localStorage.removeItem('om_eseva_token');
  };

  // Registration CRUD
  const handleAddRegistration = async (newRegData: Omit<WorkerRegistration, 'id'>) => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'x-google-access-token': token || '',
        },
        body: JSON.stringify(newRegData),
      });
      const created = await res.json();
      if (res.ok) {
        setRegistrations((prev) => [created, ...prev]);
        dispatchDashboardDataChanged();
      } else {
        alert(created.error || 'Failed to add registration');
        throw new Error(created.error || 'Failed to add registration');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleAddRegistrationsBulk = async (records: Omit<WorkerRegistration, 'id'>[]) => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/registrations/bulk', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
          'x-google-access-token': token || '',
        },
        body: JSON.stringify({ records }),
      });
      const data = await res.json();
      if (res.ok && data.data) {
        setRegistrations((prev) => {
          const incomingIds = new Set(data.data.map((d: any) => String(d.id)));
          const filteredPrev = prev.filter((p) => !incomingIds.has(String(p.id)));
          return [...data.data, ...filteredPrev];
        });
        dispatchDashboardDataChanged();
        return data.data;
      } else {
        throw new Error(data.error || 'Failed to bulk import registrations');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleUpdateRegistration = async (id: string, updatedFields: Partial<WorkerRegistration>) => {
    try {
      const res = await fetch(`/api/registrations/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updatedFields),
      });
      const updated = await res.json();
      if (res.ok) {
        setRegistrations((prev) => prev.map((r) => (r.id === id ? updated : r)));
        dispatchDashboardDataChanged();
      } else {
        alert(updated.error || 'Failed to update registration');
        throw new Error(updated.error || 'Failed to update registration');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteRegistration = async (id: string) => {
    try {
      const res = await fetch(`/api/registrations/${id}?operator=${currentUser?.username}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setRegistrations((prev) => prev.filter((r) => r.id !== id));
        dispatchDashboardDataChanged();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete registration');
        throw new Error(data.error || 'Failed to delete registration');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteRegistrationsBulk = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    try {
      const res = await fetch(`/api/registrations/bulk-delete?operator=${encodeURIComponent(currentUser?.username || 'Operator')}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const idSet = new Set(ids);
        setRegistrations((prev) => prev.filter((r) => !idSet.has(r.id)));
        dispatchDashboardDataChanged();
      } else {
        alert(data.error || 'Failed to bulk delete registrations');
        throw new Error(data.error || 'Failed to bulk delete registrations');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  // Renewal CRUD
  const handleAddRenewal = async (newRenData: Omit<WorkerRenewal, 'id'>) => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/renewals', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'x-google-access-token': token || '',
        },
        body: JSON.stringify(newRenData),
      });
      const created = await res.json();
      if (res.ok) {
        if (created.secondRenewal) {
          setRenewals((prev) => [created.secondRenewal, created, ...prev]);
        } else {
          setRenewals((prev) => [created, ...prev]);
        }
        dispatchDashboardDataChanged();
      } else {
        alert(created.error || 'Failed to add renewal');
        throw new Error(created.error || 'Failed to add renewal');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleAddRenewalsBulk = async (records: Omit<WorkerRenewal, 'id'>[]) => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/renewals/bulk', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
          'x-google-access-token': token || '',
        },
        body: JSON.stringify({ records }),
      });
      const data = await res.json();
      if (res.ok && data.data) {
        setRenewals((prev) => [...data.data, ...prev]);
        dispatchDashboardDataChanged();
        return data.data;
      } else {
        throw new Error(data.error || 'Failed to bulk import renewals');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleUpdateRenewal = async (id: string, updatedFields: Partial<WorkerRenewal>) => {
    try {
      const res = await fetch(`/api/renewals/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...updatedFields, updatedAt: new Date().toISOString() }),
      });
      const updated = await res.json();
      if (res.ok) {
        setRenewals((prev) => prev.map((r) => (r.id === id ? updated : r)));
        dispatchDashboardDataChanged();
      } else {
        alert(updated.error || 'Failed to update renewal status');
        throw new Error(updated.error || 'Failed to update renewal status');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteRenewal = async (id: string) => {
    try {
      const res = await fetch(`/api/renewals/${id}?operator=${currentUser?.username}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setRenewals((prev) => prev.filter((r) => r.id !== id));
        dispatchDashboardDataChanged();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete renewal');
        throw new Error(data.error || 'Failed to delete renewal');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteRenewalsBulk = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    try {
      const res = await fetch(`/api/renewals/bulk-delete?operator=${encodeURIComponent(currentUser?.username || 'Operator')}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const idSet = new Set(ids);
        setRenewals((prev) => prev.filter((r) => !idSet.has(r.id)));
        dispatchDashboardDataChanged();
      } else {
        alert(data.error || 'नूतनीकरण डिलीट करण्यात त्रुटी आली (Failed to bulk delete renewals)');
        throw new Error(data.error || 'Failed to bulk delete renewals');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  // Claim CRUD
  const handleAddClaim = async (newClaimData: Omit<WorkerClaim, 'id'>) => {
    try {
      const res = await fetch('/api/claims', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newClaimData),
      });
      const created = await res.json();
      if (res.ok) {
        setClaims((prev) => [created, ...prev]);
        dispatchDashboardDataChanged();
        return created;
      } else {
        throw new Error(created.error || 'Failed to create claim');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleUpdateClaimStatus = async (
    id: string,
    status: WorkerClaim['status'],
    remarks?: string,
    listNumber?: string,
    extraUpdates?: Partial<WorkerClaim> & { confirmPaymentHistoryChange?: boolean }
  ) => {
    try {
      const res = await fetch(`/api/claims/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status,
          remarks,
          listNumber: status === 'Approved' ? (listNumber || undefined) : undefined,
          operatorName: currentUser?.name,
          ...extraUpdates,
        }),
      });
      const updated = await res.json();
      if (res.ok) {
        setClaims((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
        dispatchDashboardDataChanged();
      } else {
        const err: any = new Error(updated.error || 'Failed to update claim status');
        err.status = res.status;
        err.requiresConfirmation = updated.requiresConfirmation;
        err.paymentHistory = updated.paymentHistory;
        throw err;
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteClaim = async (id: string) => {
    try {
      const res = await fetch(`/api/claims/${id}?operator=${currentUser?.username}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setClaims((prev) => prev.filter((c) => c.id !== id));
        dispatchDashboardDataChanged();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete claim');
        throw new Error(data.error || 'Failed to delete claim');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteClaimsBulk = async (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    try {
      const res = await fetch(`/api/claims/bulk-delete?operator=${encodeURIComponent(currentUser?.username || 'Operator')}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const idSet = new Set(ids);
        setClaims((prev) => prev.filter((c) => !idSet.has(c.id)));
        dispatchDashboardDataChanged();
      } else {
        alert(data.error || 'दावे डिलीट करण्यात त्रुटी आली (Failed to bulk delete claims)');
        throw new Error(data.error || 'Failed to bulk delete claims');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleResetClaims = async () => {
    if (!window.confirm('तुम्हाला सर्व क्लेम नोंदी रीसेट करायच्या आहेत का? (Are you sure you want to reset all claims data to 0?)')) {
      return;
    }
    try {
      await fetch('/api/claims', { method: 'DELETE', headers: getAuthHeaders() });
      setClaims([]);
      dispatchDashboardDataChanged();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearRegistrations = async () => {
    if (!window.confirm('तुम्हाला नोंदणी मधील सर्व नोंदी हटवायच्या आहेत का? (Are you sure you want to clear all registration entries?)')) {
      return;
    }
    try {
      await fetch('/api/registrations', { method: 'DELETE', headers: getAuthHeaders() });
      setRegistrations([]);
      dispatchDashboardDataChanged();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearRenewals = async () => {
    if (!window.confirm('तुम्हाला नूतनीकरण मधील सर्व नोंदी हटवायच्या आहेत का? (Are you sure you want to clear all renewal entries?)')) {
      return;
    }
    try {
      await fetch('/api/renewals', { method: 'DELETE', headers: getAuthHeaders() });
      setRenewals([]);
      dispatchDashboardDataChanged();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearLogs = async () => {
    if (!window.confirm('तुम्हाला सर्व अॅक्टिव्हिटी लॉग्स हटवायचे आहेत का? (Are you sure you want to clear all activity logs?)')) {
      return;
    }
    try {
      await fetch('/api/activity-logs', { method: 'DELETE', headers: getAuthHeaders() });
      setLogs([]);
    } catch (err) {
      console.error(err);
    }
  };

  // User Management
  const handleAddUser = async (newUserData: Omit<User, 'id' | 'createdAt'>) => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newUserData),
      });
      const created = await res.json();
      if (res.ok) {
        setUsers((prev) => [...prev, created]);
      } else {
        alert(created.error || 'Failed to create user');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateUser = async (id: string, updatedFields: Partial<User>) => {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updatedFields),
      });
      const updated = await res.json();
      if (res.ok) {
        setUsers((prev) => prev.map((u) => (u.id === id || u.username === id ? updated : u)));
        if (currentUser && (currentUser.id === id || currentUser.username === id)) {
          setCurrentUser(updated);
          sessionStorage.setItem('om_eseva_user', JSON.stringify(updated));
          localStorage.removeItem('om_eseva_user');
        }
        return updated;
      } else {
        const errorMsg = updated.error || 'वापरकर्ता माहिती अपडेट करण्यात अडचण आली (Failed to update user)';
        alert(errorMsg);
        throw new Error(errorMsg);
      }
    } catch (err: any) {
      console.error('Failed to update user:', err);
      throw err;
    }
  };

  const handleResetPassword = async (id: string) => {
    try {
      const res = await fetch(`/api/users/${id}/reset-password`, { method: 'POST', headers: getAuthHeaders() });
      const data = await res.json();
      alert(data.message || 'Password reset successfully');
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers((prev) => prev.filter((u) => u.id !== id && u.username !== id));
      } else {
        const errorMsg = data.error || 'ऑपरेटर हटवण्यात अडचण आली (Failed to delete operator)';
        alert(errorMsg);
      }
    } catch (err: any) {
      console.error('Failed to delete operator:', err);
      alert('ऑपरेटर हटवण्यात अडचण आली: ' + (err?.message || 'नेटवर्क त्रुटी'));
    }
  };

  // Settings
  const handleUpdateSettings = async (newSettings: Partial<OfficeSettings>) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(newSettings),
      });
      const updated = await res.json();
      if (res.ok) {
        setSettings((prev) => ({ ...prev, ...updated }));
      } else {
        throw new Error(updated.error || 'Failed to update settings');
      }
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  // Backup & Restore
  const handleBackupDatabase = () => {
    window.open('/api/backup', '_blank');
  };

  const handleRestoreDatabase = async (file: File) => {
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      const res = await fetch('/api/restore', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ data: parsed }),
      });
      if (res.ok) {
        window.location.reload();
      }
    } catch (e) {
      console.error('Invalid JSON file format', e);
    }
  };

  // If user is not logged in, render single Login Page
  if (!currentUser) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        officeLogo={settings.officeLogo || '/src/assets/images/om_eseva_logo_1789048080482.jpg'}
        officeName={settings.officeName || 'OM DIGITAL E-SEVA KENDRA'}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Navigation Bar */}
      <Navbar
        currentUser={currentUser}
        settings={settings}
        onLogout={handleLogout}
        onOpenSearch={() => setActiveTab('search')}
        onOpenOcrModal={() => setIsOcrModalOpen(true)}
        toggleSidebarMobile={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        onSelectTab={(tab) => setActiveTab(tab)}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          userRole={currentUser.role}
          currentUser={currentUser}
          onLogout={handleLogout}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Content View Container */}
        <main
          className={
            activeTab === 'pdf-editor'
              ? 'flex-1 h-[calc(100vh-4rem)] min-h-0 overflow-hidden bg-slate-100 flex flex-col'
              : 'flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-gradient-to-br from-slate-50 via-slate-100/80 to-blue-50/30'
          }
        >
          <div
            className={
              activeTab === 'pdf-editor'
                ? 'h-full w-full flex flex-col min-h-0 overflow-hidden'
                : 'max-w-7xl mx-auto'
            }
          >
            {/* Today Attendance Saved Success Banner */}
            {attendanceSuccessMessage && (
              <div className="mb-4 p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 shadow-md flex items-center justify-between animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-emerald-500 text-white shrink-0 shadow-xs">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-emerald-900">
                      {attendanceSuccessMessage}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium">
                      कर्मचारी उपस्थिती यशस्वीरीत्या डेटाबेसमध्ये नोंदवली गेली आहे.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttendanceSuccessMessage(null)}
                  className="text-xs font-bold text-emerald-800 hover:text-emerald-950 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition-colors"
                >
                  ✕ बंद करा
                </button>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <DashboardView
                currentUser={currentUser}
                registrations={registrations}
                renewals={renewals}
                claims={claims}
                logs={logs}
                onSelectTab={(tab) => setActiveTab(tab)}
                onOpenOcrModal={() => setIsOcrModalOpen(true)}
                onOpenSearch={() => setActiveTab('search')}
              />
            )}

            <Suspense fallback={<ModuleLoadingFallback />}>
            {activeTab === 'registration' && (
              <RegistrationModule
                registrations={registrations}
                currentUser={currentUser}
                users={users}
                onAddRegistration={handleAddRegistration}
                onAddRegistrationsBulk={handleAddRegistrationsBulk}
                onUpdateRegistration={handleUpdateRegistration}
                onDeleteRegistration={handleDeleteRegistration}
                onDeleteRegistrationsBulk={handleDeleteRegistrationsBulk}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
                onClearRegistrations={currentUser.role === 'admin' ? handleClearRegistrations : undefined}
              />
            )}

            {activeTab === 'pending-verification' && (
              <PendingVerificationModule
                registrations={registrations}
                renewals={renewals}
                claims={claims}
                reminders={reminders}
                currentUser={currentUser}
                users={users}
                settings={settings}
                onUpdateReminder={handleUpdateReminder}
                onUpdateRegistrationStatus={async (id, status) => {
                  await handleUpdateRegistration(id, { status: status as any, appStatus: status as any });
                  loadRegistrations();
                }}
                onUpdateRenewalStatus={async (id, status) => {
                  await handleUpdateRenewal(id, { status: status as any });
                  loadRenewals();
                }}
                onUpdateClaimStatus={async (id, status) => {
                  await handleUpdateClaimStatus(id, status as any);
                  loadClaims();
                }}
                onUpdateSettings={handleUpdateSettings}
                onAddRegistration={async (data) => {
                  await handleAddRegistration(data);
                  loadRegistrations();
                }}
                onAddRenewal={async (data) => {
                  await handleAddRenewal(data);
                  loadRenewals();
                }}
                onAddClaim={async (data) => {
                  await handleAddClaim(data);
                  loadClaims();
                }}
              />
            )}

            {activeTab === 'material-distribution' && (
              <MaterialDistributionModule currentUser={currentUser} />
            )}

            {activeTab === 'whatsapp-group-pending' && (
              <WhatsappGroupPendingModule currentUser={currentUser} />
            )}

            {activeTab === 'master-excel-sync' && (
              <MasterExcelSyncModule
                currentUser={currentUser}
                registrations={registrations}
                renewals={renewals}
                onRefreshRegistrations={loadRegistrations}
                onRefreshRenewals={loadRenewals}
              />
            )}

            {activeTab === 'bot-verifier' && (
              <BotVerifierModule
                currentUser={currentUser}
                registrations={registrations}
                renewals={renewals}
                onRefreshRegistrations={loadRegistrations}
                onRefreshRenewals={loadRenewals}
              />
            )}

            {activeTab === 'iwbms-checker' && (
              <IwbmsCheckerModule
                currentUser={currentUser}
                registrations={registrations}
                renewals={renewals}
                claims={claims}
                onRefreshRegistrations={loadRegistrations}
                onRefreshRenewals={loadRenewals}
                onRefreshClaims={loadClaims}
              />
            )}

            {activeTab === 'renewal' && (
              <RenewalModule
                renewals={renewals}
                registrations={registrations}
                currentUser={currentUser}
                users={users}
                onAddRenewal={handleAddRenewal}
                onAddRenewalsBulk={handleAddRenewalsBulk}
                onUpdateRenewal={handleUpdateRenewal}
                onDeleteRenewal={handleDeleteRenewal}
                onDeleteRenewalsBulk={handleDeleteRenewalsBulk}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
                onClearRenewals={currentUser.role === 'admin' ? handleClearRenewals : undefined}
              />
            )}

            {activeTab === 'renewal-verification' && (
              <RenewalVerificationModule
                currentUser={currentUser}
                users={users}
                onRefreshRenewals={loadRenewals}
              />
            )}

            {activeTab === 'claim' && (
              <ClaimModule
                claims={claims}
                registrations={registrations}
                schemes={schemes}
                currentUser={currentUser}
                users={users}
                onAddClaim={handleAddClaim}
                onUpdateClaimStatus={handleUpdateClaimStatus}
                onDeleteClaim={handleDeleteClaim}
                onDeleteClaimsBulk={handleDeleteClaimsBulk}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
                onResetClaims={currentUser.role === 'admin' ? handleResetClaims : undefined}
                onRefreshClaims={loadClaims}
              />
            )}

            {activeTab === 'claim-payments' && (
              <ClaimPaymentsModule
                currentUser={currentUser}
              />
            )}

            {activeTab === 'search' && (
              <SearchModule
                registrations={registrations}
                renewals={renewals}
                claims={claims}
                currentUser={currentUser}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
                onDeleteRegistration={handleDeleteRegistration}
                onDeleteRenewal={handleDeleteRenewal}
                onDeleteClaim={handleDeleteClaim}
              />
            )}

            {activeTab === 'reports' && currentUser.role === 'admin' && (
              <ReportsModule
                registrations={registrations}
                renewals={renewals}
                claims={claims}
                users={users}
                currentUser={currentUser}
              />
            )}

            {activeTab === 'sub-agent-management' && currentUser.role === 'admin' && (
              <SubAgentManagementModule
                currentUser={currentUser}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
                onViewSubAgentEntries={(subAgentId) => {
                  setSubAgentEntriesFilter(subAgentId || 'all');
                  setActiveTab('sub-agent-entries');
                }}
              />
            )}

            {activeTab === 'sub-agent-entries' && (
              <SubAgentEntriesModule
                currentUser={currentUser}
                initialSubAgentFilter={subAgentEntriesFilter}
                onOpenPrintSlip={(type, data) => setPrintModalInfo({ type, data })}
              />
            )}

            {activeTab === 'user-management' && currentUser.role === 'admin' && (
              <UserManagementModule
                users={users}
                currentUser={currentUser}
                onAddUser={handleAddUser}
                onUpdateUser={handleUpdateUser}
                onResetPassword={handleResetPassword}
                onDeleteUser={handleDeleteUser}
              />
            )}

            {activeTab === 'settings' && currentUser.role === 'admin' && (
              <SettingsModule
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onBackupDatabase={handleBackupDatabase}
                onRestoreDatabase={handleRestoreDatabase}
              />
            )}

            {activeTab === 'activity-log' && currentUser.role === 'admin' && (
              <ActivityLogModule logs={logs} currentUser={currentUser} onClearLogs={handleClearLogs} />
            )}

            {activeTab === 'profile' && (
              <ProfileModule
                currentUser={currentUser}
                onUpdateProfile={async (id, fields) => {
                  const updated = await handleUpdateUser(id, fields);
                  if (updated) {
                    setCurrentUser(updated);
                    sessionStorage.setItem('om_eseva_user', JSON.stringify(updated));
                    localStorage.removeItem('om_eseva_user');
                  }
                }}
              />
            )}

            {activeTab === 'daily-staff-attendance' && currentUser.role === 'admin' && (
              <DailyStaffAttendanceModule
                currentUser={currentUser}
                onSuccessSaved={() => {
                  setAttendanceSuccessMessage('आजची Attendance यशस्वीरीत्या सेव्ह झाली आहे.');
                  setActiveTab('dashboard');
                  setTimeout(() => {
                    setAttendanceSuccessMessage(null);
                  }, GLOBAL_TOAST_DURATION);
                }}
                onSkipToDashboard={() => setActiveTab('dashboard')}
                getAuthHeaders={getAuthHeaders}
              />
            )}

            {activeTab === 'pdf-editor' && (
              <PdfEditorModule onBack={() => setActiveTab('dashboard')} />
            )}

            </Suspense>
          </div>
        </main>
      </div>

      {/* Global Toast Notification System */}
      <GlobalToastContainer />

      {/* Print Slip Modal */}
      <Suspense fallback={null}>
        {printModalInfo && (
          <PrintSlipModal
            type={printModalInfo.type}
            data={printModalInfo.data}
            settings={settings}
            onClose={() => setPrintModalInfo(null)}
          />
        )}

        {/* AI OCR & Utility Modal */}
        {isOcrModalOpen && (
          <FutureFeaturesModal onClose={() => setIsOcrModalOpen(false)} />
        )}
      </Suspense>
    </div>
  );
}
