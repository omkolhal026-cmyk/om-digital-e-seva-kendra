import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  AlertCircle,
  Loader2,
  CalendarOff,
  Users,
  ArrowLeft,
  Calendar,
} from 'lucide-react';
import { User, AttendanceStatus, StaffAttendanceRecord } from '../types';
import { getTodayIST } from '../utils/dateUtils';
import { toast } from '../utils/toastConfig';
import { useLiveSync } from '../hooks/useLiveSync';

interface ActiveStaffProfile {
  userId: string;
  username: string;
  name: string;
  mobile: string;
}

interface StaffAttendanceItem extends ActiveStaffProfile {
  isMarked: boolean;
  status: AttendanceStatus;
  inTime: string;
  outTime: string;
  notes: string;
}

interface DailyStaffAttendanceModuleProps {
  currentUser: User;
  onSuccessSaved: () => void;
  onSkipToDashboard: () => void;
  getAuthHeaders: () => Record<string, string>;
}

const MARATHI_MONTHS = [
  'जानेवारी',
  'फेब्रुवारी',
  'मार्च',
  'एप्रिल',
  'मे',
  'जून',
  'जुलै',
  'ऑगस्ट',
  'सप्टेंबर',
  'ऑक्टोबर',
  'नोव्हेंबर',
  'डिसेंबर',
];

const MARATHI_DAYS = [
  'रविवार',
  'सोमवार',
  'मंगळवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार',
];

const ENGLISH_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  matchValues: AttendanceStatus[];
  activeClasses: string;
  inactiveHover: string;
  title: string;
}> = [
  {
    value: 'Present',
    label: 'हजर',
    matchValues: ['Present'],
    activeClasses: 'bg-emerald-600 text-white border-emerald-600 shadow-2xs',
    inactiveHover: 'hover:text-emerald-700 hover:bg-emerald-50/70',
    title: 'हजर (Present)',
  },
  {
    value: 'Absent',
    label: 'गैरहजर',
    matchValues: ['Absent'],
    activeClasses: 'bg-rose-600 text-white border-rose-600 shadow-2xs',
    inactiveHover: 'hover:text-rose-700 hover:bg-rose-50/70',
    title: 'गैरहजर (Absent — वेतन कपात लागू)',
  },
  {
    value: 'Half Day',
    label: 'अर्धा दिवस',
    matchValues: ['Half Day'],
    activeClasses: 'bg-amber-500 text-white border-amber-500 shadow-2xs',
    inactiveHover: 'hover:text-amber-700 hover:bg-amber-50/70',
    title: 'अर्धा दिवस (Half Day)',
  },
  {
    value: 'Office Holiday',
    label: 'सुट्टी',
    matchValues: ['Office Holiday', 'Sunday'],
    activeClasses: 'bg-indigo-600 text-white border-indigo-600 shadow-2xs',
    inactiveHover: 'hover:text-indigo-700 hover:bg-indigo-50/70',
    title: 'कार्यालयीन सुट्टी (Office Holiday — वेतन कपात नाही)',
  },
  {
    value: 'Paid Leave',
    label: 'रजा',
    matchValues: ['Paid Leave', 'Compensatory Off'],
    activeClasses: 'bg-violet-600 text-white border-violet-600 shadow-2xs',
    inactiveHover: 'hover:text-violet-700 hover:bg-violet-50/70',
    title: 'सशुल्क रजा (Paid Leave — वेतन कपात नाही)',
  },
];

const getInitials = (name: string): string => {
  const parts = (name || 'S').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const isTimeDisabledStatus = (status: AttendanceStatus): boolean =>
  status === 'Absent' || status === 'Office Holiday';

export const DailyStaffAttendanceModule: React.FC<DailyStaffAttendanceModuleProps> = ({
  onSuccessSaved,
  onSkipToDashboard,
  getAuthHeaders,
}) => {
  const fallbackToday = useMemo(() => getTodayIST(), []);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadingDate, setLoadingDate] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [todayDate, setTodayDate] = useState<string>(fallbackToday);
  const [selectedDate, setSelectedDate] = useState<string>(fallbackToday);
  const [activeStaffDirectory, setActiveStaffDirectory] = useState<ActiveStaffProfile[]>([]);
  const [staffList, setStaffList] = useState<StaffAttendanceItem[]>([]);
  const [isCompletedForDate, setIsCompletedForDate] = useState<boolean>(false);
  const isDirtyRef = useRef<boolean>(false);

  // Merge active staff with saved attendance records for any selected date
  const buildMergedList = useCallback(
    (directory: ActiveStaffProfile[], savedRecords: StaffAttendanceRecord[]) => {
      const byUserId = new Map<string, StaffAttendanceRecord>();
      for (const r of savedRecords) {
        if (r.userId) byUserId.set(String(r.userId), r);
      }

      const merged: StaffAttendanceItem[] = directory.map((staff) => {
        const rec = byUserId.get(String(staff.userId));
        return {
          ...staff,
          isMarked: Boolean(rec && rec.status),
          status: (rec?.status as AttendanceStatus) || 'Present',
          inTime: rec?.inTime || '09:30',
          outTime: rec?.outTime || '18:30',
          notes: rec?.notes || '',
        };
      });

      const completed = directory.length > 0 && merged.every((s) => s.isMarked);
      setStaffList(merged);
      setIsCompletedForDate(completed);
    },
    []
  );

  // Load initial today-status (active staff directory + today's saved records)
  const fetchInitialStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/staff-attendance/today-status', {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'आजची उपस्थिती स्थिती तपासण्यात अडचण आली.');
      }
      const data = await res.json();
      const serverToday = data.date || fallbackToday;
      setTodayDate(serverToday);
      setSelectedDate(serverToday);

      const rawStaff: any[] = Array.isArray(data.staff) ? data.staff : [];
      const directory: ActiveStaffProfile[] = rawStaff.map((s) => ({
        userId: String(s.userId),
        username: String(s.username || ''),
        name: String(s.name || s.username || 'Staff'),
        mobile: String(s.mobile || ''),
      }));
      setActiveStaffDirectory(directory);

      const items: StaffAttendanceItem[] = rawStaff.map((s) => ({
        userId: String(s.userId),
        username: String(s.username || ''),
        name: String(s.name || s.username || 'Staff'),
        mobile: String(s.mobile || ''),
        isMarked: Boolean(s.isMarked),
        status: (s.status as AttendanceStatus) || 'Present',
        inTime: s.inTime || '09:30',
        outTime: s.outTime || '18:30',
        notes: s.notes || '',
      }));

      setStaffList(items);
      setIsCompletedForDate(Boolean(data.isCompleted) && directory.length > 0);
    } catch (err: any) {
      const msg = err?.message || 'माहिती लोड करण्यात त्रुटी आली.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [fallbackToday, getAuthHeaders]);

  useEffect(() => {
    fetchInitialStatus();
  }, [fetchInitialStatus]);

  // Silent background sync for the currently selected date (skipped if admin has unsaved edits or is saving)
  const silentSyncSelectedDate = useCallback(async () => {
    if (isDirtyRef.current || saving || loading) return;
    try {
      if (selectedDate === todayDate) {
        const res = await fetch('/api/staff-attendance/today-status', {
          headers: getAuthHeaders(),
        });
        if (!res.ok || isDirtyRef.current) return;
        const data = await res.json();
        const rawStaff: any[] = Array.isArray(data.staff) ? data.staff : [];
        const directory: ActiveStaffProfile[] = rawStaff.map((s) => ({
          userId: String(s.userId),
          username: String(s.username || ''),
          name: String(s.name || s.username || 'Staff'),
          mobile: String(s.mobile || ''),
        }));
        setActiveStaffDirectory(directory);
        setStaffList(
          rawStaff.map((s) => ({
            userId: String(s.userId),
            username: String(s.username || ''),
            name: String(s.name || s.username || 'Staff'),
            mobile: String(s.mobile || ''),
            isMarked: Boolean(s.isMarked),
            status: (s.status as AttendanceStatus) || 'Present',
            inTime: s.inTime || '09:30',
            outTime: s.outTime || '18:30',
            notes: s.notes || '',
          }))
        );
        setIsCompletedForDate(Boolean(data.isCompleted) && directory.length > 0);
      } else if (activeStaffDirectory.length > 0) {
        const res = await fetch(
          `/api/staff-attendance?startDate=${encodeURIComponent(selectedDate)}&endDate=${encodeURIComponent(selectedDate)}`,
          { headers: getAuthHeaders() }
        );
        if (!res.ok || isDirtyRef.current) return;
        const savedRecords: StaffAttendanceRecord[] = await res.json();
        buildMergedList(activeStaffDirectory, Array.isArray(savedRecords) ? savedRecords : []);
      }
    } catch {
      // silent background sync
    }
  }, [selectedDate, todayDate, saving, loading, getAuthHeaders, activeStaffDirectory, buildMergedList]);

  useLiveSync(['attendance', 'users'], silentSyncSelectedDate);

  // Load saved attendance for a chosen date from /api/staff-attendance
  const handleDateChange = async (newDate: string) => {
    if (!newDate) return;
    if (newDate > todayDate) {
      toast.warning('भविष्यातील तारखेची उपस्थिती नोंदवता येत नाही.');
      return;
    }

    isDirtyRef.current = false;
    setSelectedDate(newDate);
    setLoadingDate(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/staff-attendance?startDate=${encodeURIComponent(newDate)}&endDate=${encodeURIComponent(newDate)}`,
        { headers: getAuthHeaders() }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'निवडलेल्या तारखेची उपस्थिती लोड करता आली नाही.');
      }
      const savedRecords: StaffAttendanceRecord[] = await res.json();
      buildMergedList(activeStaffDirectory, Array.isArray(savedRecords) ? savedRecords : []);
    } catch (err: any) {
      const msg = err?.message || 'उपस्थिती माहिती लोड करण्यात त्रुटी आली.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoadingDate(false);
    }
  };

  // Update a single staff member
  const handleUpdateStaff = useCallback(
    (userId: string, fields: Partial<StaffAttendanceItem>) => {
      isDirtyRef.current = true;
      setStaffList((prev) =>
        prev.map((item) => {
          if (item.userId !== userId) return item;
          const next = { ...item, ...fields };
          if (
            fields.status &&
            !isTimeDisabledStatus(fields.status) &&
            (!next.inTime || !next.outTime)
          ) {
            next.inTime = next.inTime || '09:30';
            next.outTime = next.outTime || '18:30';
          }
          return next;
        })
      );
    },
    []
  );

  // Quick action: All Present
  const handleMarkAllPresent = () => {
    isDirtyRef.current = true;
    setStaffList((prev) =>
      prev.map((item) => ({
        ...item,
        status: 'Present',
        inTime: item.inTime || '09:30',
        outTime: item.outTime || '18:30',
      }))
    );
    toast.info('सर्व कर्मचारी हजर (Present) म्हणून निवडले.');
  };

  // Quick action: Office Holiday (no salary deduction; disables In/Out times)
  const handleMarkOfficeHoliday = () => {
    isDirtyRef.current = true;
    setStaffList((prev) =>
      prev.map((item) => ({
        ...item,
        status: 'Office Holiday',
        notes: item.notes || 'कार्यालयीन सुट्टी',
      }))
    );
    toast.info('सर्व कर्मचाऱ्यांसाठी आज कार्यालयीन सुट्टी (Office Holiday) निवडली.');
  };

  // Live summary counts
  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfDay = 0;
    let leaveOrHoliday = 0;

    for (const s of staffList) {
      if (s.status === 'Present') present++;
      else if (s.status === 'Absent') absent++;
      else if (s.status === 'Half Day') halfDay++;
      else leaveOrHoliday++;
    }

    return {
      total: staffList.length,
      present,
      absent,
      halfDay,
      leaveOrHoliday,
    };
  }, [staffList]);

  // Formatted selected date (Marathi & English)
  const dateDisplay = useMemo(() => {
    if (!selectedDate) return { marathi: '', english: '', isToday: true };
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const mName = MARATHI_MONTHS[m - 1] || '';
    const mDay = MARATHI_DAYS[dayIdx] || '';
    const eDay = ENGLISH_DAYS[dayIdx] || '';
    return {
      marathi: `${d} ${mName} ${y} (${mDay})`,
      english: `${selectedDate} · ${eDay}`,
      isToday: selectedDate === todayDate,
    };
  }, [selectedDate, todayDate]);

  // Save attendance batch
  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (staffList.length === 0) {
      onSkipToDashboard();
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const payload = {
        date: selectedDate,
        records: staffList.map((s) => {
          const hideTimes = isTimeDisabledStatus(s.status);
          return {
            userId: s.userId,
            username: s.name || s.username,
            status: s.status,
            inTime: hideTimes ? '' : s.inTime || '09:30',
            outTime: hideTimes ? '' : s.outTime || '18:30',
            notes: s.notes.trim(),
          };
        }),
      };

      const res = await fetch('/api/staff-attendance/daily-batch', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'उपस्थिती सेव्ह करताना त्रुटी आली.');
      }

      isDirtyRef.current = false;
      setIsCompletedForDate(true);
      setStaffList((prev) => prev.map((item) => ({ ...item, isMarked: true })));

      if (selectedDate === todayDate) {
        toast.success('आजची उपस्थिती यशस्वीरीत्या सेव्ह झाली!');
        onSuccessSaved();
      } else {
        toast.success(`${selectedDate} ची उपस्थिती यशस्वीरीत्या सेव्ह झाली!`);
        setSaving(false);
      }
    } catch (err: any) {
      const msg = err?.message || 'उपस्थिती सेव्ह होऊ शकली नाही. कृपया पुन्हा प्रयत्न करा.';
      setError(msg);
      toast.error(msg);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-3.5 w-64 bg-slate-100 rounded animate-pulse" />
            </div>
            <div className="h-9 w-40 bg-slate-100 rounded-lg animate-pulse" />
          </div>
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 bg-slate-50 rounded-lg border border-slate-100 animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-4">
      <form
        onSubmit={handleSaveAttendance}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        {/* 1. COMPACT CLEAN ERP HEADER */}
        <div className="px-5 py-4 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  दैनिक कर्मचारी उपस्थिती
                </h1>
                {isCompletedForDate ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                    <CheckCircle2 className="w-3 h-3" />
                    पूर्ण झाली ✓
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    नोंद बाकी
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="font-medium text-slate-700">{dateDisplay.marathi}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono tabular-nums">{dateDisplay.english}</span>
              </p>
            </div>
          </div>

          {/* Right: Date Picker */}
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="attendance-date-picker"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              तारीख:
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="attendance-date-picker"
                type="date"
                value={selectedDate}
                max={todayDate}
                disabled={saving || loadingDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 rounded-lg text-xs font-mono tabular-nums font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-colors cursor-pointer disabled:opacity-60"
              />
            </div>
            {!dateDisplay.isToday && (
              <button
                type="button"
                onClick={() => handleDateChange(todayDate)}
                disabled={loadingDate || saving}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                आज
              </button>
            )}
          </div>
        </div>

        {/* 2. LIVE SUMMARY STRIP (Compact Metric Pills in 1 Row) */}
        <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center flex-wrap gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
              <span className="text-slate-500 font-medium">एकूण</span>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {summary.total}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50/80 border border-emerald-200/90 text-xs">
              <span className="text-emerald-700 font-medium">हजर</span>
              <span className="font-mono tabular-nums font-bold text-emerald-800">
                {summary.present}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-50/80 border border-rose-200/90 text-xs">
              <span className="text-rose-700 font-medium">गैरहजर</span>
              <span className="font-mono tabular-nums font-bold text-rose-800">
                {summary.absent}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50/80 border border-amber-200/90 text-xs">
              <span className="text-amber-800 font-medium">अर्धा दिवस</span>
              <span className="font-mono tabular-nums font-bold text-amber-900">
                {summary.halfDay}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50/80 border border-indigo-200/90 text-xs">
              <span className="text-indigo-700 font-medium">सुट्टी / रजा</span>
              <span className="font-mono tabular-nums font-bold text-indigo-800">
                {summary.leaveOrHoliday}
              </span>
            </div>
          </div>

          {/* 3. CLEAN QUICK ACTIONS */}
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={saving || loadingDate || staffList.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-emerald-700 border border-emerald-300 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>सर्व हजर करा (All Present)</span>
            </button>

            <button
              type="button"
              onClick={handleMarkOfficeHoliday}
              disabled={saving || loadingDate || staffList.length === 0}
              title="सर्व कर्मचाऱ्यांना कार्यालयीन सुट्टी मार्क करा (वेतन कपात नाही)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-indigo-700 border border-indigo-300 hover:bg-indigo-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span>आज कार्यालयीन सुट्टी (Office Holiday)</span>
            </button>
          </div>
        </div>

        {/* Inline Error Alert */}
        {error && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* 4. SLEEK ALIGNED STAFF TABLE (DESKTOP) & STACKED CARDS (MOBILE) */}
        <div
          className={`transition-opacity duration-150 ${
            loadingDate ? 'opacity-50 pointer-events-none' : 'opacity-100'
          }`}
        >
          {staffList.length === 0 ? (
            <div className="py-14 px-5 text-center">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                कोणतेही सक्रिय कर्मचारी आढळले नाहीत
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Active operators will appear here automatically for daily attendance tracking.
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/60 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 pl-5 pr-3">कर्मचारी</th>
                      <th className="py-2.5 px-3">स्थिती</th>
                      <th className="py-2.5 px-3">वेळ (In / Out)</th>
                      <th className="py-2.5 pl-3 pr-5">शेरा</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffList.map((staff) => {
                      const timeDisabled = isTimeDisabledStatus(staff.status);
                      return (
                        <tr
                          key={staff.userId}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          {/* Column 1: Avatar + Name + @username / mobile */}
                          <td className="py-3 pl-5 pr-3 align-middle min-w-[210px]">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200/80 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                                {getInitials(staff.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 truncate max-w-[190px]">
                                  {staff.name}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                  <span className="truncate max-w-[100px]">
                                    @{staff.username}
                                  </span>
                                  {staff.mobile && (
                                    <>
                                      <span aria-hidden="true" className="text-slate-300">
                                        ·
                                      </span>
                                      <span className="font-mono tabular-nums text-slate-500">
                                        {staff.mobile}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Column 2: Clean Segmented Pill Selector */}
                          <td className="py-3 px-3 align-middle">
                            <div
                              role="radiogroup"
                              aria-label={`${staff.name} attendance status`}
                              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 border border-slate-200/80"
                            >
                              {STATUS_OPTIONS.map((opt) => {
                                const isActive = opt.matchValues.includes(staff.status);
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={isActive}
                                    title={opt.title}
                                    onClick={() =>
                                      handleUpdateStaff(staff.userId, {
                                        status: opt.value,
                                      })
                                    }
                                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                                      isActive
                                        ? opt.activeClasses
                                        : `border-transparent text-slate-600 ${opt.inactiveHover}`
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          {/* Column 3: Compact In / Out Time Inputs */}
                          <td className="py-3 px-3 align-middle whitespace-nowrap">
                            {timeDisabled ? (
                              <span className="text-xs text-slate-400 font-medium select-none">
                                {staff.status === 'Office Holiday'
                                  ? 'सुट्टी (वेळ नाही)'
                                  : 'गैरहजर (वेळ नाही)'}
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="time"
                                  aria-label={`${staff.name} in time`}
                                  value={staff.inTime}
                                  onChange={(e) =>
                                    handleUpdateStaff(staff.userId, {
                                      inTime: e.target.value,
                                    })
                                  }
                                  className="px-2 py-1 text-xs font-mono tabular-nums text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400 w-[96px]"
                                />
                                <span className="text-slate-300 text-xs">–</span>
                                <input
                                  type="time"
                                  aria-label={`${staff.name} out time`}
                                  value={staff.outTime}
                                  onChange={(e) =>
                                    handleUpdateStaff(staff.userId, {
                                      outTime: e.target.value,
                                    })
                                  }
                                  className="px-2 py-1 text-xs font-mono tabular-nums text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400 w-[96px]"
                                />
                              </div>
                            )}
                          </td>

                          {/* Column 4: Note */}
                          <td className="py-3 pl-3 pr-5 align-middle min-w-[165px]">
                            <input
                              type="text"
                              placeholder="शेरा (पर्यायी)..."
                              value={staff.notes}
                              onChange={(e) =>
                                handleUpdateStaff(staff.userId, {
                                  notes: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 bg-slate-50/70 focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400 transition-colors"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE STACKED CARDS */}
              <div className="md:hidden divide-y divide-slate-200">
                {staffList.map((staff) => {
                  const timeDisabled = isTimeDisabledStatus(staff.status);
                  return (
                    <div key={staff.userId} className="p-4 space-y-3 bg-white">
                      {/* Staff Identity */}
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(staff.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {staff.name}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span>@{staff.username}</span>
                            {staff.mobile && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="font-mono tabular-nums">
                                  {staff.mobile}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Large Tap-Friendly Status Pills */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {STATUS_OPTIONS.map((opt) => {
                          const isActive = opt.matchValues.includes(staff.status);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                handleUpdateStaff(staff.userId, { status: opt.value })
                              }
                              className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                                isActive
                                  ? opt.activeClasses
                                  : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Times (hidden/muted when Absent or Office Holiday) & Note */}
                      {!timeDisabled && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              In Time
                            </label>
                            <input
                              type="time"
                              value={staff.inTime}
                              onChange={(e) =>
                                handleUpdateStaff(staff.userId, {
                                  inTime: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-400"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Out Time
                            </label>
                            <input
                              type="time"
                              value={staff.outTime}
                              onChange={(e) =>
                                handleUpdateStaff(staff.userId, {
                                  outTime: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-400"
                            />
                          </div>
                        </div>
                      )}

                      <input
                        type="text"
                        placeholder="शेरा / Note (पर्यायी)..."
                        value={staff.notes}
                        onChange={(e) =>
                          handleUpdateStaff(staff.userId, { notes: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-400"
                      />
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* 5. SINGLE CLEAN STICKY FOOTER */}
        <div className="sticky bottom-0 z-20 px-5 py-3.5 bg-white/95 backdrop-blur-xs border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
            <span>तारीख</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {selectedDate}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              <strong className="font-mono tabular-nums text-slate-800">
                {staffList.length}
              </strong>{' '}
              कर्मचाऱ्यांची उपस्थिती सेव्ह होईल
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onSkipToDashboard}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>डॅशबोर्डवर जा</span>
            </button>

            <button
              type="submit"
              disabled={saving || loadingDate || staffList.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>सेव्ह करत आहे...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>उपस्थिती सेव्ह करा</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
