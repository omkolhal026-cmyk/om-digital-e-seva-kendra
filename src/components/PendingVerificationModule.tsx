import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Send,
  Filter,
  Search,
  Calendar,
  UserCheck,
  Building2,
  Clock,
  CheckCircle2,
  Phone,
  MessageSquare,
  Sparkles,
  Settings,
  RefreshCw,
  FileText,
  Tag,
  X,
  ExternalLink,
  ShieldAlert,
  User,
  MapPin,
  Flame,
  CreditCard,
  Sliders,
  Check,
  Zap,
  Plus,
  Download,
  FileSpreadsheet,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  WorkerRegistration,
  WorkerRenewal,
  WorkerClaim,
  VerificationReminder,
  User as UserType,
  OfficeSettings,
} from '../types';
import { formatDate, normalizeDateToYMD } from '../utils/exportUtils';
import { ManageTalukasModal } from './ManageTalukasModal';
import {
  useVerificationTalukas,
  buildTalukaOptionsWithValue,
} from '../hooks/useVerificationTalukas';
import { ClassicSlideSwitch } from './ClassicSlideSwitch';
import { GLOBAL_TOAST_DURATION } from '../utils/toastConfig';
import { TableSlideControls } from './TableSlideControls';

interface PendingVerificationModuleProps {
  registrations: WorkerRegistration[];
  renewals?: WorkerRenewal[];
  claims: WorkerClaim[];
  reminders: VerificationReminder[];
  currentUser: UserType;
  users: UserType[];
  settings: OfficeSettings;
  onUpdateReminder: (reminder: VerificationReminder) => Promise<void>;
  onUpdateRegistrationStatus?: (id: string, status: string) => Promise<void>;
  onUpdateRenewalStatus?: (id: string, status: string) => Promise<void>;
  onUpdateClaimStatus?: (id: string, status: string) => Promise<void>;
  onUpdateSettings?: (newSettings: Partial<OfficeSettings>) => Promise<void>;
  onAddRegistration?: (newRegData: Omit<WorkerRegistration, 'id'>) => Promise<void>;
  onAddRenewal?: (newRenData: Omit<WorkerRenewal, 'id'>) => Promise<void>;
  onAddClaim?: (newClaimData: Omit<WorkerClaim, 'id'>) => Promise<void>;
}

export interface UnifiedPendingItem {
  id: string;
  module: 'Registration' | 'Renewal' | 'Claim';
  customerName: string;
  mobileNumber: string;
  aadhaarNumber: string;
  mhNumber: string;
  verificationDate: string;
  registrationDate: string;
  verificationDateRaw?: string;
  registrationDateRaw?: string;
  currentStatus: string;
  assignedStaff: string;
  taluka: string;
  fromSource?: string;
  reminderInfo?: VerificationReminder;
  originalRecord: WorkerRegistration | WorkerRenewal | WorkerClaim;
}

const DEFAULT_TEMPLATE = `नमस्कार {{CUSTOMER_NAME}}जी,

आपल्या बांधकाम कामगार योजनेच्या अर्जाची पडताळणी (Verification) अद्याप बाकी आहे.

कृपया पडताळणीसाठी आवश्यक कागदपत्रांसह कार्यालयाशी संपर्क साधावा.

Aadhaar No.: {{AADHAAR_NUMBER}}
MH/Registration No.: {{MH_NUMBER}}
Verification Date: {{VERIFICATION_DATE}}

धन्यवाद.
OM Digital E-Seva Kendra`;

export const PendingVerificationModule: React.FC<PendingVerificationModuleProps> = ({
  registrations,
  renewals = [],
  claims,
  reminders,
  currentUser,
  users,
  settings,
  onUpdateReminder,
  onUpdateRegistrationStatus,
  onUpdateRenewalStatus,
  onUpdateClaimStatus,
  onUpdateSettings,
  onAddRegistration,
  onAddRenewal,
  onAddClaim,
}) => {
  const { talukaNames } = useVerificationTalukas();
  const [isManageTalukasOpen, setIsManageTalukasOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'tomorrow' | 'overdue' | 'this-week' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // TWO EXPLICIT DATE SEARCH OPTIONS (Option 1: Registration Date, Option 2: Verification Date)
  const [dateSearchType, setDateSearchType] = useState<'verification' | 'registration'>('registration');
  const [dateSearchInput, setDateSearchInput] = useState<string>('');
  const [appliedDateSearch, setAppliedDateSearch] = useState<{
    type: 'verification' | 'registration';
    date: string;
  } | null>(null);

  // Pagination states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [talukaFilter, setTalukaFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<'all' | 'Registration' | 'Renewal' | 'Claim'>('all');
  const [reminderStatusFilter, setReminderStatusFilter] = useState<string>('all');

  // Interactive slide switch state for quick view toggles
  const [onlyOverdueSlide, setOnlyOverdueSlide] = useState(false);
  const [maskAadhaarSlide, setMaskAadhaarSlide] = useState(false);
  const pendingTableContainerRef = useRef<HTMLDivElement>(null);

  // Add Form modal state
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);
  const formSuccessTimerRef = useRef<NodeJS.Timeout | number | null>(null);

  useEffect(() => {
    if (formSuccessMessage) {
      if (formSuccessTimerRef.current) clearTimeout(formSuccessTimerRef.current);
      formSuccessTimerRef.current = setTimeout(() => {
        setFormSuccessMessage(null);
        formSuccessTimerRef.current = null;
      }, GLOBAL_TOAST_DURATION);
    }
    return () => {
      if (formSuccessTimerRef.current) clearTimeout(formSuccessTimerRef.current);
    };
  }, [formSuccessMessage]);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const [addFormData, setAddFormData] = useState({
    module: 'Registration' as 'Registration' | 'Renewal' | 'Claim',
    workerName: '',
    aadhaarNumber: '',
    mobileNumber: '',
    mhNumber: '',
    taluka: '',
    fromSource: 'E-Seva Kendra',
    verificationDate: '',
    assignedStaff: currentUser?.username || 'Operator',
    status: 'Pending Verification',
    notes: '',
  });

  // Modal states
  const [activeWhatsAppModalItem, setActiveWhatsAppModalItem] = useState<UnifiedPendingItem | null>(null);
  const [generatedMessage, setGeneratedMessage] = useState('');
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateText, setTemplateText] = useState(settings?.whatsappTemplate || DEFAULT_TEMPLATE);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [loggingAction, setLoggingAction] = useState(false);

  // Keep templateText in sync with settings when settings load or update
  useEffect(() => {
    if (settings?.whatsappTemplate) {
      setTemplateText(settings.whatsappTemplate);
    }
  }, [settings?.whatsappTemplate]);

  // Status edit modal
  const [editingItem, setEditingItem] = useState<UnifiedPendingItem | null>(null);
  const [newStatus, setNewStatus] = useState('');

  // Excel Export state
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);

  // Handle Add Form Submit
  const handleAddFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = addFormData.workerName.trim();
    const cleanMobile = addFormData.mobileNumber.trim().replace(/\D/g, '');
    const cleanAadhaar = addFormData.aadhaarNumber.trim().replace(/\D/g, '');
    const cleanMh = addFormData.mhNumber.trim().toUpperCase();

    if (!cleanName) {
      setFormError('कृपया कामगाराचे पूर्ण नाव टाका (Worker Name is required)');
      return;
    }
    if (!cleanMobile || cleanMobile.length < 10) {
      setFormError('कृपया वैध 10-अंकी मोबाईल नंबर टाका (Valid 10-digit Mobile Number required)');
      return;
    }
    if (cleanAadhaar && cleanAadhaar.length !== 12) {
      setFormError('आधार कार्ड नंबर बरोबर 12 अंकी असावा (Aadhaar Number must be 12 digits)');
      return;
    }

    setIsSubmittingForm(true);
    try {
      if (addFormData.module === 'Registration') {
        if (!onAddRegistration) throw new Error('नोंदणी जोडण्याची सुविधा उपलब्ध नाही');
        await onAddRegistration({
          workerName: cleanName,
          mobileNumber: cleanMobile,
          aadhaarNumber: cleanAadhaar,
          mhNumber: cleanMh,
          taluka: addFormData.taluka,
          verificationDate: addFormData.verificationDate || todayStr,
          registrationDate: todayStr,
          operatorName: addFormData.assignedStaff,
          fromSource: addFormData.fromSource,
          status: 'Pending Verification',
          appStatus: 'Pending',
          feePaid: 0,
          documents: {},
        });
      } else if (addFormData.module === 'Renewal') {
        if (!onAddRenewal) throw new Error('नूतनीकरण जोडण्याची सुविधा उपलब्ध नाही');
        await onAddRenewal({
          workerName: cleanName,
          mhNumber: cleanMh,
          mobileNumber: cleanMobile,
          taluka: addFormData.taluka,
          verificationDate: addFormData.verificationDate || todayStr,
          renewalDate: todayStr,
          operatorName: addFormData.assignedStaff,
          fromSource: addFormData.fromSource,
          status: 'Pending',
          renewalPeriodYears: 1,
        });
      } else {
        if (!onAddClaim) throw new Error('दावा जोडण्याची सुविधा उपलब्ध नाही');
        await onAddClaim({
          workerName: cleanName,
          mhNumber: cleanMh,
          mobileNumber: cleanMobile,
          taluka: addFormData.taluka,
          claimDate: addFormData.verificationDate || todayStr,
          scheme1Id: 'SCH-GEN-01',
          scheme1Name: 'General Benefit Scheme',
          scheme1Amount: 0,
          totalAmount: 0,
          status: 'Submitted',
          remarks: `Pending Verification - ${addFormData.fromSource || 'E-Seva Kendra'}`,
          operatorName: addFormData.assignedStaff,
        });
      }

      setFormSuccessMessage(`नवीन पडताळणी अर्ज (${cleanName} - ${addFormData.module}) यशस्वीरीत्या जोडला गेला!`);
      setIsAddFormOpen(false);
      // Reset form
      setAddFormData({
        module: 'Registration',
        workerName: '',
        aadhaarNumber: '',
        mobileNumber: '',
        mhNumber: '',
        taluka: '',
        fromSource: 'E-Seva Kendra',
        verificationDate: '',
        assignedStaff: currentUser?.username || 'Operator',
        status: 'Pending Verification',
        notes: '',
      });
    } catch (err: any) {
      setFormError(err.message || 'नोंद जोडताना त्रुटी आली');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  // Combine and permissions-check pending verification records
  const allPendingItems = useMemo<UnifiedPendingItem[]>(() => {
    const list: UnifiedPendingItem[] = [];

    // Map registrations by mhNumber for fast lookup of Aadhaar numbers
    const regByMh = new Map<string, WorkerRegistration>();
    registrations.forEach((r) => {
      if (r.mhNumber) regByMh.set(r.mhNumber.trim(), r);
    });

    // 1. Check Registration permissions
    const canSeeReg = currentUser.role === 'admin' || currentUser.permissions?.canRegister;
    if (canSeeReg) {
      registrations.forEach((reg) => {
        const isPending =
          reg.status === 'Pending Verification' ||
          reg.status === 'Pending' ||
          reg.appStatus === 'Pending';
        if (isPending) {
          const rInfo = reminders.find(
            (r) => r.module === 'Registration' && String(r.recordId) === String(reg.id)
          );
          const rawRegDate = reg.registrationDate || '';
          const rawVerDate = reg.verificationDate || '';
          const normRegDate = normalizeDateToYMD(rawRegDate);
          const normVerDate = normalizeDateToYMD(rawVerDate);

          list.push({
            id: String(reg.id),
            module: 'Registration',
            customerName: reg.workerName,
            mobileNumber: reg.mobileNumber || 'N/A',
            aadhaarNumber: reg.aadhaarNumber || 'N/A',
            mhNumber: reg.mhNumber || 'N/A',
            verificationDate: normVerDate || normRegDate || todayStr,
            registrationDate: normRegDate,
            verificationDateRaw: rawVerDate,
            registrationDateRaw: rawRegDate,
            currentStatus: reg.status,
            assignedStaff: reg.operatorName || 'System',
            taluka: reg.taluka || 'Unassigned',
            fromSource: reg.fromSource || 'E-Seva Kendra',
            reminderInfo: rInfo,
            originalRecord: reg,
          });
        }
      });
    }

    // 2. Check Renewal permissions (NEW)
    const canSeeRen = currentUser.role === 'admin' || currentUser.permissions?.canRenew;
    if (canSeeRen && renewals) {
      renewals.forEach((ren) => {
        const isPending =
          ren.status === 'Pending' ||
          (ren.status as string) === 'Pending Verification';
        if (isPending) {
          const rInfo = reminders.find(
            (r) => r.module === 'Renewal' && String(r.recordId) === String(ren.id)
          );
          const matchedReg = ren.mhNumber ? regByMh.get(ren.mhNumber.trim()) : undefined;
          const rawRenDate = ren.renewalDate || '';
          const rawVerDate = ren.verificationDate || '';
          const normRenDate = normalizeDateToYMD(rawRenDate);
          const normVerDate = normalizeDateToYMD(rawVerDate);

          list.push({
            id: String(ren.id),
            module: 'Renewal',
            customerName: ren.workerName,
            mobileNumber: ren.mobileNumber || matchedReg?.mobileNumber || 'N/A',
            aadhaarNumber: matchedReg?.aadhaarNumber || 'N/A',
            mhNumber: ren.mhNumber || 'N/A',
            verificationDate: normVerDate || normRenDate || todayStr,
            registrationDate: normRenDate, // For renewals, the application date is renewalDate
            verificationDateRaw: rawVerDate,
            registrationDateRaw: rawRenDate,
            currentStatus: ren.status,
            assignedStaff: ren.operatorName || 'System',
            taluka: ren.taluka || matchedReg?.taluka || 'Unassigned',
            fromSource: ren.fromSource || 'E-Seva Kendra',
            reminderInfo: rInfo,
            originalRecord: ren,
          });
        }
      });
    }

    // 3. Check Claim permissions
    const canSeeClm = currentUser.role === 'admin' || currentUser.permissions?.canClaim;
    if (canSeeClm) {
      claims.forEach((clm) => {
        const isPending =
          (clm.status as string) === 'Submitted' ||
          (clm.status as string) === 'Under Scrutiny' ||
          (clm.status as string) === 'Pending';
        if (isPending) {
          const rInfo = reminders.find(
            (r) => r.module === 'Claim' && String(r.recordId) === String(clm.id)
          );
          const matchedReg = clm.mhNumber ? regByMh.get(clm.mhNumber.trim()) : undefined;
          const rawClmDate = clm.claimDate || '';
          const rawVerDate = clm.verificationDate || '';
          const normClmDate = normalizeDateToYMD(rawClmDate);
          const normVerDate = normalizeDateToYMD(rawVerDate);

          list.push({
            id: String(clm.id),
            module: 'Claim',
            customerName: clm.workerName,
            mobileNumber: clm.mobileNumber || matchedReg?.mobileNumber || 'N/A',
            aadhaarNumber: matchedReg?.aadhaarNumber || 'N/A',
            mhNumber: clm.mhNumber || 'N/A',
            verificationDate: normVerDate || normClmDate || todayStr,
            registrationDate: normClmDate, // For claims, the application date is claimDate
            verificationDateRaw: rawVerDate,
            registrationDateRaw: rawClmDate,
            currentStatus: clm.status,
            assignedStaff: clm.operatorName || 'System',
            taluka: clm.taluka || matchedReg?.taluka || 'Unassigned',
            fromSource: (clm as any).fromSource || 'E-Seva Kendra',
            reminderInfo: rInfo,
            originalRecord: clm,
          });
        }
      });
    }

    return list;
  }, [registrations, renewals, claims, reminders, currentUser, todayStr]);

  // Extract unique Talukas, Sources & Staff for filter dropdowns
  const availableTalukas = useMemo(() => {
    const set = new Set<string>();
    allPendingItems.forEach((i) => {
      if (i.taluka) set.add(i.taluka);
    });
    return Array.from(set).sort();
  }, [allPendingItems]);

  const availableSources = useMemo(() => {
    const set = new Set<string>();
    allPendingItems.forEach((i) => {
      if (i.fromSource) set.add(i.fromSource);
    });
    return Array.from(set).sort();
  }, [allPendingItems]);

  const availableStaff = useMemo(() => {
    const set = new Set<string>();
    allPendingItems.forEach((i) => {
      if (i.assignedStaff) set.add(i.assignedStaff);
    });
    return Array.from(set).sort();
  }, [allPendingItems]);

  // Filtered List
  const filteredItems = useMemo(() => {
    return allPendingItems.filter((item) => {
      // Slide switch filter for Overdue
      if (onlyOverdueSlide) {
        if (!item.verificationDate || item.verificationDate >= todayStr) return false;
      }

      // Module filter
      if (moduleFilter !== 'all' && item.module !== moduleFilter) return false;

      // Staff filter
      if (staffFilter !== 'all' && item.assignedStaff !== staffFilter) return false;

      // Taluka filter
      if (talukaFilter !== 'all' && item.taluka !== talukaFilter) return false;

      // From / Source filter
      if (sourceFilter !== 'all' && item.fromSource !== sourceFilter) return false;

      // Reminder Status filter
      if (reminderStatusFilter !== 'all') {
        const st = item.reminderInfo?.reminderStatus || 'Reminder Not Sent';
        if (reminderStatusFilter === 'sent' && st !== 'Reminder Sent') return false;
        if (reminderStatusFilter === 'not-sent' && st !== 'Reminder Not Sent') return false;
        if (reminderStatusFilter === 'prepared' && st !== 'Opened/Prepared') return false;
      }

      // Time filter (Only active if no explicit date search is applied)
      if (!appliedDateSearch) {
        const vDate = item.verificationDate;
        if (timeFilter === 'today') {
          if (vDate !== todayStr) return false;
        } else if (timeFilter === 'tomorrow') {
          if (vDate !== tomorrowStr) return false;
        } else if (timeFilter === 'overdue') {
          if (!vDate || vDate >= todayStr) return false;
        } else if (timeFilter === 'this-week') {
          const todayDate = new Date();
          const itemDate = new Date(vDate);
          const diffTime = Math.abs(todayDate.getTime() - itemDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (diffDays > 7) return false;
        } else if (timeFilter === 'custom') {
          if (customStartDate && vDate < customStartDate) return false;
          if (customEndDate && vDate > customEndDate) return false;
        }
      }

      // EXPLICIT DATE SEARCH FILTER (Registration Date vs Verification Date)
      if (appliedDateSearch && appliedDateSearch.date) {
        const targetDateYMD = appliedDateSearch.date; // Guaranteed YYYY-MM-DD
        if (appliedDateSearch.type === 'registration') {
          // Check item.registrationDate
          const itemRegYMD = item.registrationDate ? normalizeDateToYMD(item.registrationDate) : '';
          if (itemRegYMD !== targetDateYMD) {
            return false;
          }
        } else {
          // Check item.verificationDate
          const itemVerYMD = item.verificationDate ? normalizeDateToYMD(item.verificationDate) : '';
          if (itemVerYMD !== targetDateYMD) {
            return false;
          }
        }
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.customerName.toLowerCase().includes(q);
        const matchMobile = item.mobileNumber.toLowerCase().includes(q);
        const matchMh = item.mhNumber.toLowerCase().includes(q);
        const matchAadhaar = item.aadhaarNumber.toLowerCase().includes(q);
        if (!matchName && !matchMobile && !matchMh && !matchAadhaar) return false;
      }

      return true;
    });
  }, [
    allPendingItems,
    onlyOverdueSlide,
    moduleFilter,
    staffFilter,
    talukaFilter,
    sourceFilter,
    reminderStatusFilter,
    timeFilter,
    customStartDate,
    customEndDate,
    appliedDateSearch,
    searchQuery,
    todayStr,
    tomorrowStr,
  ]);

  // Total pages and Paginated items across pages
  const totalPages = useMemo(() => {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(filteredItems.length / pageSize));
  }, [filteredItems.length, pageSize]);

  // Reset to page 1 whenever filters change and currentPage exceeds totalPages
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const paginatedItems = useMemo(() => {
    if (pageSize <= 0) return filteredItems;
    const startIndex = (currentPage - 1) * pageSize;
    return filteredItems.slice(startIndex, startIndex + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  // Statistics
  const totalPending = allPendingItems.length;
  const overdueCount = useMemo(
    () => allPendingItems.filter((i) => i.verificationDate && i.verificationDate < todayStr).length,
    [allPendingItems, todayStr]
  );
  const regCount = useMemo(
    () => allPendingItems.filter((i) => i.module === 'Registration').length,
    [allPendingItems]
  );
  const renewalCount = useMemo(
    () => allPendingItems.filter((i) => i.module === 'Renewal').length,
    [allPendingItems]
  );
  const claimCount = useMemo(
    () => allPendingItems.filter((i) => i.module === 'Claim').length,
    [allPendingItems]
  );
  const remindersSentTotal = useMemo(
    () =>
      allPendingItems.filter((i) => i.reminderInfo?.reminderStatus === 'Reminder Sent').length,
    [allPendingItems]
  );

  // Helper to compile WhatsApp message
  const prepareWhatsAppMessage = (item: UnifiedPendingItem) => {
    let tpl = settings?.whatsappTemplate || DEFAULT_TEMPLATE;
    tpl = tpl.replace(/\{\{CUSTOMER_NAME\}\}/g, item.customerName || '');
    tpl = tpl.replace(/\{\{MOBILE\}\}/g, item.mobileNumber || '');
    tpl = tpl.replace(/\{\{AADHAAR_NUMBER\}\}/g, item.aadhaarNumber || 'N/A');
    tpl = tpl.replace(/\{\{MH_NUMBER\}\}/g, item.mhNumber || '');
    tpl = tpl.replace(/\{\{REGISTRATION_NUMBER\}\}/g, item.mhNumber || item.id);
    tpl = tpl.replace(/\{\{VERIFICATION_DATE\}\}/g, item.verificationDate ? formatDate(item.verificationDate) : 'N/A');
    tpl = tpl.replace(/\{\{TALUKA\}\}/g, item.taluka || 'N/A');
    tpl = tpl.replace(/\{\{STAFF_NAME\}\}/g, item.assignedStaff || currentUser.name || 'OM Digital');
    return tpl;
  };

  // Format phone number for wa.me
  const formatPhoneNumber = (num: string) => {
    let cleaned = num.replace(/\D/g, '');
    if (cleaned.length === 10) {
      cleaned = '91' + cleaned;
    }
    return cleaned;
  };

  // Format Aadhaar display (without spaces, e.g., 123456789012 or masked)
  const formatAadhaarDisplay = (num: string, mask: boolean) => {
    if (!num || num === 'N/A') return 'N/A';
    const cleaned = num.replace(/\s+/g, '');
    if (mask) {
      const digits = cleaned.replace(/\D/g, '');
      if (digits.length === 12) {
        return `XXXXXXXX${digits.slice(8)}`;
      }
    }
    return cleaned;
  };

  // Trigger WhatsApp send
  const handleOpenWhatsApp = (item: UnifiedPendingItem) => {
    const msg = prepareWhatsAppMessage(item);
    const phone = formatPhoneNumber(item.mobileNumber);
    const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

    // Open WhatsApp in new tab
    window.open(waUrl, '_blank');

    // Show logging prompt modal in app
    setActiveWhatsAppModalItem(item);
    setGeneratedMessage(msg);
  };

  // Save Reminder Log
  const handleSaveReminderLog = async (
    statusType: 'Reminder Sent' | 'Opened/Prepared'
  ) => {
    if (!activeWhatsAppModalItem) return;
    setLoggingAction(true);
    try {
      const currentCount = activeWhatsAppModalItem.reminderInfo?.reminderCount || 0;
      await onUpdateReminder({
        id: activeWhatsAppModalItem.reminderInfo?.id,
        module: activeWhatsAppModalItem.module,
        recordId: activeWhatsAppModalItem.id,
        reminderStatus: statusType,
        lastReminderDate: todayStr,
        reminderSentBy: currentUser.name || currentUser.username,
        reminderCount: currentCount + 1,
      });

      setActiveWhatsAppModalItem(null);
    } catch (err: any) {
      alert('Error updating reminder log: ' + (err?.message || 'Failed'));
    } finally {
      setLoggingAction(false);
    }
  };

  // Save Template Settings
  const handleSaveTemplate = async () => {
    if (!onUpdateSettings) return;
    setSavingTemplate(true);
    try {
      await onUpdateSettings({ whatsappTemplate: templateText });
      setShowTemplateModal(false);
      alert('WhatsApp message template saved successfully!');
    } catch (err: any) {
      alert('Error saving template: ' + (err?.message || 'Failed'));
    } finally {
      setSavingTemplate(false);
    }
  };

  // Update Record Status
  const handleSaveRecordStatus = async () => {
    if (!editingItem || !newStatus) return;
    try {
      if (editingItem.module === 'Registration' && onUpdateRegistrationStatus) {
        await onUpdateRegistrationStatus(editingItem.id, newStatus);
      } else if (editingItem.module === 'Renewal' && onUpdateRenewalStatus) {
        await onUpdateRenewalStatus(editingItem.id, newStatus);
      } else if (editingItem.module === 'Claim' && onUpdateClaimStatus) {
        await onUpdateClaimStatus(editingItem.id, newStatus);
      }
      setEditingItem(null);
      alert('Verification status updated successfully!');
    } catch (err: any) {
      alert('Error updating status: ' + err.message);
    }
  };

  // Excel Export Handler for Pending Verification
  const handleExportToExcel = (
    targetItems?: UnifiedPendingItem[],
    customCategory?: string
  ) => {
    try {
      setIsExportingExcel(true);
      const itemsToExport = targetItems || filteredItems;
      if (!itemsToExport || itemsToExport.length === 0) {
        alert('एक्सपोर्ट करण्यासाठी कोणत्याही प्रलंबित नोंदी उपलब्ध नाहीत.');
        return;
      }

      const rows = itemsToExport.map((item, index) => {
        const isOverdue = Boolean(item.verificationDate && item.verificationDate < todayStr);
        let modLabel = 'नोंदणी (Registration)';
        if (item.module === 'Renewal') modLabel = 'नूतनीकरण (Renewal)';
        if (item.module === 'Claim') modLabel = 'दावा (Claim)';

        return {
          'अ.क्र. (Sr No)': index + 1,
          'अर्ज प्रकार (Module)': modLabel,
          'कामगाराचे नाव (Worker Name)': item.customerName || '',
          'मोबाईल नंबर (Mobile Number)': item.mobileNumber && item.mobileNumber !== 'N/A' ? item.mobileNumber : '',
          'आधार कार्ड नंबर (Aadhaar)': item.aadhaarNumber && item.aadhaarNumber !== 'N/A' ? item.aadhaarNumber : '',
          'MH नोंदणी क्रमांक (MH Number)': item.mhNumber && item.mhNumber !== 'N/A' ? item.mhNumber : '',
          'नोंदणी / अर्ज तारीख (Registration Date)': item.registrationDate ? formatDate(item.registrationDate) : '-',
          'पडताळणी तारीख (Verification Date)': item.verificationDate ? formatDate(item.verificationDate) : '',
          'मुदत स्थिती (Overdue Status)': isOverdue ? '⚠️ मुदत संपलेली (Overdue)' : 'वेळेत (On Schedule)',
          'सध्याची स्थिती (Status)': item.currentStatus || 'Pending Verification',
          'तालुका (Taluka)': item.taluka || '',
          'माध्यम / स्त्रोत (Source)': item.fromSource || 'E-Seva Kendra',
          'नियुक्त कर्मचारी (Assigned Staff)': item.assignedStaff || '',
          'WhatsApp स्मरणपत्र स्थिती': item.reminderInfo?.reminderStatus || 'Reminder Not Sent',
          'स्मरणपत्र संख्या (Count)': item.reminderInfo?.reminderCount || 0,
          'शेवटचे स्मरणपत्र पाठवल्याची तारीख': item.reminderInfo?.lastReminderDate ? formatDate(item.reminderInfo.lastReminderDate) : '-',
        };
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);

      // Auto-fit column widths
      ws['!cols'] = [
        { wch: 8 },  // Sr No
        { wch: 22 }, // Module
        { wch: 28 }, // Worker Name
        { wch: 18 }, // Mobile
        { wch: 18 }, // Aadhaar
        { wch: 22 }, // MH Number
        { wch: 18 }, // Verification Date
        { wch: 22 }, // Overdue Status
        { wch: 22 }, // Status
        { wch: 16 }, // Taluka
        { wch: 20 }, // Source
        { wch: 20 }, // Staff
        { wch: 24 }, // WhatsApp Reminder
        { wch: 16 }, // Reminder Count
        { wch: 22 }, // Last Reminder Date
      ];

      const categoryName = customCategory || (moduleFilter !== 'all' ? moduleFilter : 'All');
      const sheetTitle = `Pending_Verification`;
      XLSX.utils.book_append_sheet(wb, ws, sheetTitle.substring(0, 31));

      const fileDate = new Date().toISOString().slice(0, 10);
      const filename = `Pending_Verification_${categoryName}_${fileDate}.xlsx`;
      XLSX.writeFile(wb, filename);

      setShowExportDropdown(false);
    } catch (err: any) {
      console.error('[Pending Verification Export Error]', err);
      alert('एक्सेल फाईल तयार करताना त्रुटी आली: ' + (err?.message || 'Failed'));
    } finally {
      setIsExportingExcel(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-900 via-slate-900 to-blue-900 border border-red-700/30 p-6 md:p-8 text-white shadow-lg">
        <div className="absolute top-0 right-0 w-96 h-96 bg-red-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 border border-red-400/30 text-red-200 text-xs font-bold">
              <Flame className="w-4 h-4 text-red-400 animate-pulse" />
              <span>Pending Verification Center (Reg + Renewal + Claims)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
              <span>🔴 Verification Queue & WhatsApp Reminders</span>
            </h1>
            <p className="text-xs md:text-sm text-slate-200 max-w-2xl font-medium leading-relaxed">
              Monitor worker registrations, renewals, and claims requiring document verification. Filter by overdue status, taluka, staff, or Aadhaar card number, and launch instant pre-filled WhatsApp reminders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Excel Export Button with Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportDropdown(!showExportDropdown)}
                disabled={isExportingExcel}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer border border-emerald-400/30"
                title="प्रलंबित पडताळणी एक्सेल रिपोर्ट डाऊनलोड करा (Export to Excel)"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
                <span>📥 एक्सेल एक्सपोर्ट (Excel)</span>
                <ChevronDown className="w-3.5 h-3.5 text-emerald-200" />
              </button>

              {showExportDropdown && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-800 animate-in fade-in slide-in-from-top-2">
                  <div className="px-3.5 py-1.5 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>एक्सेल रिपोर्ट पर्याय निवडा</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExportToExcel(filteredItems, 'Filtered')}
                    className="w-full text-left px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-800 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      <span>चालू फिल्टर केलेल्या नोंदी</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px]">
                      {filteredItems.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportToExcel(allPendingItems, 'All_Pending')}
                    className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span>सर्व प्रलंबित नोंदी (All Queue)</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-mono text-[10px]">
                      {allPendingItems.length}
                    </span>
                  </button>

                  {overdueCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleExportToExcel(
                          allPendingItems.filter(
                            (i) => i.verificationDate && i.verificationDate < todayStr
                          ),
                          'Overdue'
                        )
                      }
                      className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 hover:text-red-800 flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-red-600" />
                        <span>मुदत संपलेल्या नोंदी (Overdue)</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-mono text-[10px]">
                        {overdueCount}
                      </span>
                    </button>
                  )}

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    type="button"
                    onClick={() =>
                      handleExportToExcel(
                        allPendingItems.filter((i) => i.module === 'Registration'),
                        'Registrations'
                      )
                    }
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-sky-50 hover:text-sky-800 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-sky-600" />
                      <span>केवळ नोंदणी पडताळणी</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[10px]">
                      {regCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleExportToExcel(
                        allPendingItems.filter((i) => i.module === 'Renewal'),
                        'Renewals'
                      )
                    }
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
                      <span>केवळ नूतनीकरण पडताळणी</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px]">
                      {renewalCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleExportToExcel(
                        allPendingItems.filter((i) => i.module === 'Claim'),
                        'Claims'
                      )
                    }
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-amber-50 hover:text-amber-800 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-amber-600" />
                      <span>केवळ दावे पडताळणी</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono text-[10px]">
                      {claimCount}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsAddFormOpen(true)}
              className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer"
              title="नवीन पडताळणी अर्ज फॉर्म (Add Pending Verification Form)"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>+ नवीन फॉर्म (Add Form)</span>
            </button>

            {currentUser.role === 'admin' && (
              <button
                onClick={() => {
                  setTemplateText(settings?.whatsappTemplate || DEFAULT_TEMPLATE);
                  setShowTemplateModal(true);
                }}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/30 font-bold text-xs flex items-center gap-2 transition-all shadow-xs"
              >
                <Settings className="w-4 h-4 text-emerald-400" />
                <span>Edit Message Template</span>
              </button>
            )}

            <div className="px-4 py-2 rounded-xl bg-white/15 border border-white/20 text-white font-mono text-xs font-bold">
              Total Queue: {totalPending} Records
            </div>
          </div>
        </div>
      </div>

      {/* Success Notification Banner */}
      {formSuccessMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{formSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1 rounded-lg hover:bg-emerald-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {/* Card 1: Total Pending */}
        <div
          onClick={() => {
            setModuleFilter('all');
            setTimeFilter('all');
            setOnlyOverdueSlide(false);
          }}
          className="cursor-pointer p-4 rounded-2xl bg-white border border-slate-200 hover:border-red-400 transition-all shadow-xs hover:shadow-md space-y-1.5"
        >
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold uppercase">
            <span>Total Queue</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{totalPending}</div>
          <div className="text-[10px] text-slate-500">Require Verification</div>
        </div>

        {/* Card 2: Overdue */}
        <div
          onClick={() => {
            setTimeFilter('overdue');
            setOnlyOverdueSlide(true);
          }}
          className={`cursor-pointer p-4 rounded-2xl border transition-all shadow-xs hover:shadow-md space-y-1.5 ${
            overdueCount > 0
              ? 'bg-red-50/80 border-red-300 hover:border-red-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-red-700 text-[11px] font-bold uppercase">
            <span>⚠️ Overdue</span>
            <Flame className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-black text-red-700">{overdueCount}</div>
          <div className="text-[10px] text-red-600/80 font-semibold">Date Past Due</div>
        </div>

        {/* Card 3: Registrations */}
        <div
          onClick={() => setModuleFilter('Registration')}
          className={`cursor-pointer p-4 rounded-2xl border transition-all shadow-xs hover:shadow-md space-y-1.5 ${
            moduleFilter === 'Registration'
              ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-300'
              : 'bg-white border-slate-200 hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between text-sky-700 text-[11px] font-bold uppercase">
            <span>Pending Reg.</span>
            <UserCheck className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-black text-sky-900">{regCount}</div>
          <div className="text-[10px] text-slate-500">New Applications</div>
        </div>

        {/* Card 4: Renewals (NEW) */}
        <div
          onClick={() => setModuleFilter('Renewal')}
          className={`cursor-pointer p-4 rounded-2xl border transition-all shadow-xs hover:shadow-md space-y-1.5 ${
            moduleFilter === 'Renewal'
              ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300'
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-700 text-[11px] font-bold uppercase">
            <span>Pending Ren.</span>
            <RefreshCw className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-900">{renewalCount}</div>
          <div className="text-[10px] text-slate-500">Yearly Renewal</div>
        </div>

        {/* Card 5: Claims */}
        <div
          onClick={() => setModuleFilter('Claim')}
          className={`cursor-pointer p-4 rounded-2xl border transition-all shadow-xs hover:shadow-md space-y-1.5 ${
            moduleFilter === 'Claim'
              ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300'
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-amber-700 text-[11px] font-bold uppercase">
            <span>Pending Claims</span>
            <FileText className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-900">{claimCount}</div>
          <div className="text-[10px] text-slate-500">Under Scrutiny</div>
        </div>

        {/* Card 6: Reminders Sent */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-indigo-700 text-[11px] font-bold uppercase">
            <span>WhatsApp Sent</span>
            <MessageSquare className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-800">{remindersSentTotal}</div>
          <div className="text-[10px] text-slate-500">Confirmed Contacted</div>
        </div>
      </div>

      {/* Segmented Slide Button Bar for Module Selection (REQUIREMENT 3: Slide Button) */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* SLIDE SWITCH BUTTONS for Module Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5 mr-1 shrink-0">
              <Sliders className="w-4 h-4 text-blue-600" />
              <span>Module Slide Switch:</span>
            </span>

            {/* Segmented sliding toggle container */}
            <div className="relative flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/90 shadow-inner w-full md:w-auto overflow-x-auto">
              {/* All */}
              <button
                type="button"
                onClick={() => setModuleFilter('all')}
                className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  moduleFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <span>All Modules</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  moduleFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {totalPending}
                </span>
              </button>

              {/* Registration */}
              <button
                type="button"
                onClick={() => setModuleFilter('Registration')}
                className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  moduleFilter === 'Registration'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-sky-700 hover:bg-sky-50'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Registration</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  moduleFilter === 'Registration' ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-800'
                }`}>
                  {regCount}
                </span>
              </button>

              {/* Renewal */}
              <button
                type="button"
                onClick={() => setModuleFilter('Renewal')}
                className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  moduleFilter === 'Renewal'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renewal</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  moduleFilter === 'Renewal' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {renewalCount}
                </span>
              </button>

              {/* Claim */}
              <button
                type="button"
                onClick={() => setModuleFilter('Claim')}
                className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  moduleFilter === 'Claim'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-amber-700 hover:bg-amber-50'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Claims</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  moduleFilter === 'Claim' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                }`}>
                  {claimCount}
                </span>
              </button>
            </div>
          </div>

          {/* Additional Slide Toggle Switches (Overdue & Aadhaar Masking) */}
          <div className="flex flex-wrap items-center gap-5 border-t lg:border-t-0 border-slate-100 pt-3 lg:pt-0">
            {/* Slide Switch 1: Overdue Only */}
            <ClassicSlideSwitch
              checked={onlyOverdueSlide}
              onChange={setOnlyOverdueSlide}
              variant="rose"
              size="md"
              label={
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-red-600" /> Overdue Only
                </span>
              }
              showText={true}
              activeText="ON"
              inactiveText="OFF"
              title="Slide Switch: Filter only overdue pending verifications"
            />

            {/* Slide Switch 2: Mask Aadhaar */}
            <ClassicSlideSwitch
              checked={maskAadhaarSlide}
              onChange={setMaskAadhaarSlide}
              variant="blue"
              size="md"
              label={
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-blue-600" /> Mask Aadhaar
                </span>
              }
              showText={true}
              activeText="Masked"
              inactiveText="Full"
              title="Slide Switch: Toggle masking of Aadhaar digits"
            />
          </div>
        </div>

        {/* Date & Search Control Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-slate-100">
          {/* Time Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Date Range:
            </span>

            <button
              onClick={() => {
                setTimeFilter('all');
                setOnlyOverdueSlide(false);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'all' && !onlyOverdueSlide
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Time
            </button>

            <button
              onClick={() => {
                setTimeFilter('today');
                setOnlyOverdueSlide(false);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'today'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
            >
              Today
            </button>

            <button
              onClick={() => {
                setTimeFilter('tomorrow');
                setOnlyOverdueSlide(false);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'tomorrow'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              Tomorrow
            </button>

            <button
              onClick={() => {
                setTimeFilter('overdue');
                setOnlyOverdueSlide(true);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'overdue' || onlyOverdueSlide
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              🔴 Overdue
            </button>

            <button
              onClick={() => {
                setTimeFilter('this-week');
                setOnlyOverdueSlide(false);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'this-week'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
              }`}
            >
              This Week
            </button>

            <button
              onClick={() => {
                setTimeFilter('custom');
                setOnlyOverdueSlide(false);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                timeFilter === 'custom'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Custom Range
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Name, Mobile, Aadhaar, MH No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:bg-white focus:border-blue-600 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* TWO DEDICATED DATE SEARCH OPTIONS (REQUIREMENTS 1, 2, 3, 5)   */}
        {/* ============================================================== */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 border border-blue-200 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                  <span>तारीख शोध (Date Search): Registration / Verification Date</span>
                </h4>
                <p className="text-[11px] text-slate-500 font-medium">
                  नोंदणी तारीख (Registration Date) किंवा पडताळणी तारीख (Verification Date) निवडून सर्व ३ मॉड्यूल्समधील नोंदी शोधा.
                </p>
              </div>
            </div>

            {/* Total matching badge if active */}
            {appliedDateSearch && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 border border-blue-300 text-blue-900 text-xs font-bold">
                <Check className="w-3.5 h-3.5 text-blue-700" />
                <span>शोध निकाल: {filteredItems.length} नोंदी आढळल्या</span>
              </div>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-1">
            {/* Radio Selection for Option 1 vs Option 2 */}
            <div className="flex flex-wrap items-center gap-2 bg-white p-1 rounded-xl border border-slate-300 w-fit">
              {/* Option 1: Registration Date Search */}
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  dateSearchType === 'registration'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <input
                  type="radio"
                  name="dateSearchType"
                  value="registration"
                  checked={dateSearchType === 'registration'}
                  onChange={() => setDateSearchType('registration')}
                  className="sr-only"
                />
                <Calendar className="w-3.5 h-3.5" />
                <span>Option 1: Registration Date Search (नोंदणी तारीख शोध)</span>
              </label>

              {/* Option 2: Verification Date Search */}
              <label
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  dateSearchType === 'verification'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <input
                  type="radio"
                  name="dateSearchType"
                  value="verification"
                  checked={dateSearchType === 'verification'}
                  onChange={() => setDateSearchType('verification')}
                  className="sr-only"
                />
                <UserCheck className="w-3.5 h-3.5" />
                <span>Option 2: Verification Date Search (पडताळणी तारीख शोध)</span>
              </label>
            </div>

            {/* Date Picker Input, Search Button, and Reset Button */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <input
                  type="date"
                  value={dateSearchInput}
                  onChange={(e) => setDateSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && dateSearchInput) {
                      setAppliedDateSearch({
                        type: dateSearchType,
                        date: normalizeDateToYMD(dateSearchInput),
                      });
                      setCurrentPage(1);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600 shadow-xs cursor-pointer"
                  title="Select exact date to search"
                />
              </div>

              {/* Search Button */}
              <button
                type="button"
                onClick={() => {
                  if (!dateSearchInput) {
                    alert('कृपया शोधण्यासाठी तारीख निवडा (Please select a date).');
                    return;
                  }
                  const normalizedYMD = normalizeDateToYMD(dateSearchInput);
                  if (!normalizedYMD) {
                    alert('कृपया वैध तारीख निवडा (Invalid date selected).');
                    return;
                  }
                  setAppliedDateSearch({
                    type: dateSearchType,
                    date: normalizedYMD,
                  });
                  setCurrentPage(1);
                }}
                className="py-1.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search (शोधा)</span>
              </button>

              {/* Reset Button */}
              {(appliedDateSearch || dateSearchInput) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateSearchInput('');
                    setAppliedDateSearch(null);
                    setCurrentPage(1);
                  }}
                  className="py-1.5 px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Clear date search and show all records"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset (रीसेट)</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Search Banner showing exact searched date in DD/MM/YYYY and YYYY-MM-DD */}
          {appliedDateSearch && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-200/60 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-blue-950">
                  सक्रिय शोध (Active Filter):
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-blue-600 text-white font-bold text-[11px]">
                  {appliedDateSearch.type === 'registration'
                    ? 'Option 1: Registration Date (नोंदणी तारीख)'
                    : 'Option 2: Verification Date (पडताळणी तारीख)'}
                </span>
                <span className="font-mono font-bold text-blue-900 bg-white px-2.5 py-0.5 rounded-lg border border-blue-300">
                  📅 {formatDate(appliedDateSearch.date)} ({appliedDateSearch.date})
                </span>
                <span className="text-slate-600 font-semibold">
                  (Registration + Renewal + Claim तिन्ही मॉड्यूल्स समाविष्ट)
                </span>
              </div>

              <div className="text-xs font-bold text-slate-700">
                एकूण नोंदी: <span className="text-blue-700 font-black">{filteredItems.length}</span>
              </div>
            </div>
          )}
        </div>

        {/* Custom Date Range Picker */}
        {timeFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="font-bold text-slate-700">From Verification Date:</span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs"
            />
            <span className="font-bold text-slate-700">To:</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        )}

        {/* Dropdown Filters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
          {/* Taluka Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Taluka Filter</label>
            <select
              value={talukaFilter}
              onChange={(e) => setTalukaFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 font-semibold"
            >
              <option value="all">All Talukas ({availableTalukas.length})</option>
              {availableTalukas.map((t) => (
                <option key={t} value={t}>
                  Taluka: {t}
                </option>
              ))}
            </select>
          </div>

          {/* From / Source Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">From / Source (माध्यम / स्त्रोत)</label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 font-semibold"
            >
              <option value="all">All Sources / From ({availableSources.length})</option>
              {availableSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Staff Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Assigned Staff</label>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 font-semibold"
            >
              <option value="all">All Staff ({availableStaff.length})</option>
              {availableStaff.map((s) => (
                <option key={s} value={s}>
                  Staff: {s}
                </option>
              ))}
            </select>
          </div>

          {/* Reminder Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">WhatsApp Reminder Status</label>
            <select
              value={reminderStatusFilter}
              onChange={(e) => setReminderStatusFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 font-semibold"
            >
              <option value="all">All Reminder Statuses</option>
              <option value="not-sent">Reminder Not Sent</option>
              <option value="sent">Reminder Sent</option>
              <option value="prepared">Opened / Prepared</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table List */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
              Pending Verification List
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
              {filteredItems.length} Records
            </span>
            <button
              type="button"
              onClick={() => handleExportToExcel(filteredItems)}
              disabled={filteredItems.length === 0 || isExportingExcel}
              className="ml-2 py-1 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white disabled:opacity-50 text-[11px] font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="चालू फिल्टर केलेल्या नोंदींची एक्सेल फाईल डाऊनलोड करा (Download Excel)"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>📥 एक्सेल एक्सपोर्ट ({filteredItems.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs text-slate-500 font-medium hidden md:block">
              Click green WhatsApp button to launch pre-filled reminder
            </div>
            <button
              type="button"
              onClick={() => setIsAddFormOpen(true)}
              className="py-1.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="नवीन पडताळणी अर्ज फॉर्म (Add Pending Verification Form)"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>+ नवीन फॉर्म (Add Form)</span>
            </button>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">No Pending Verification Records</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              All registrations, renewals, and claims matching your active filter criteria are verified!
            </p>
          </div>
        ) : (
          <>
            <TableSlideControls
              onSlideLeft={() => pendingTableContainerRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
              onSlideRight={() => pendingTableContainerRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
              title="↔ Slide Table / माहिती सरकवा"
              subtitle="(डावीकडे / उजवीकडे सरकवण्यासाठी खालील बटने वापरा)"
            />
            <div ref={pendingTableContainerRef} className="overflow-x-auto scroll-smooth">
              <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-[11px] uppercase font-bold text-slate-600">
                  <th className="p-3">Customer Name</th>
                  <th className="p-3">Aadhaar Card No.</th>
                  <th className="p-3">Mobile Number</th>
                  <th className="p-3">MH / Reg. Number</th>
                  <th className="p-3">Module</th>
                  <th className="p-3">From (तालुका / स्त्रोत)</th>
                  <th className="p-3 bg-blue-50/50">Registration Date</th>
                  <th className="p-3 bg-indigo-50/50">Verification Date</th>
                  <th className="p-3">Current Status</th>
                  <th className="p-3">Assigned Staff</th>
                  <th className="p-3">Reminder Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedItems.map((item) => {
                  const isOverdue =
                    item.verificationDate && item.verificationDate < todayStr;
                  const remStatus = item.reminderInfo?.reminderStatus || 'Reminder Not Sent';
                  const remCount = item.reminderInfo?.reminderCount || 0;
                  const lastRemDate = item.reminderInfo?.lastReminderDate;

                  return (
                    <tr
                      key={`${item.module}-${item.id}`}
                      className={`hover:bg-slate-50 transition-colors ${
                        isOverdue ? 'bg-red-50/30' : ''
                      }`}
                    >
                      {/* Customer Name */}
                      <td className="p-3 font-bold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          {isOverdue && (
                            <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" title="Overdue Verification" />
                          )}
                          <span>{item.customerName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          Taluka: {item.taluka}
                        </div>
                      </td>

                      {/* Aadhaar Card Number (REQUIREMENT 2: Aadhaar Card Column) */}
                      <td className="p-3 font-mono">
                        {item.aadhaarNumber && item.aadhaarNumber !== 'N/A' ? (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-800 font-bold text-[11px]">
                            <CreditCard className="w-3 h-3 text-slate-500" />
                            <span>{formatAadhaarDisplay(item.aadhaarNumber, maskAadhaarSlide)}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">N/A</span>
                        )}
                      </td>

                      {/* Mobile Number */}
                      <td className="p-3 font-mono font-semibold text-slate-800">
                        <a
                          href={`tel:${item.mobileNumber}`}
                          className="hover:text-blue-700 flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{item.mobileNumber}</span>
                        </a>
                      </td>

                      {/* MH Number / Registration Number */}
                      <td className="p-3 font-mono text-slate-700">
                        {item.mhNumber !== 'N/A' ? (
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-900 font-bold text-[11px]">
                            {item.mhNumber}
                          </span>
                        ) : (
                          <span className="text-slate-400">ID: {item.id}</span>
                        )}
                      </td>

                      {/* Module */}
                      <td className="p-3">
                        {item.module === 'Registration' ? (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                            Registration
                          </span>
                        ) : item.module === 'Renewal' ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Renewal
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Claim
                          </span>
                        )}
                      </td>

                      {/* From (तालुका / स्त्रोत) */}
                      <td className="p-3">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1 text-slate-800 font-bold">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{item.taluka}</span>
                          </div>
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 w-fit">
                            {item.fromSource || 'E-Seva Kendra'}
                          </span>
                        </div>
                      </td>

                      {/* Registration Date */}
                      <td className="p-3 font-medium bg-blue-50/20">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-500" />
                          <span className="text-slate-800 font-bold">
                            {item.registrationDate ? formatDate(item.registrationDate) : '-'}
                          </span>
                        </div>
                        {item.registrationDate && (
                          <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                            {item.registrationDate}
                          </div>
                        )}
                      </td>

                      {/* Verification Date */}
                      <td className="p-3 font-medium bg-indigo-50/20">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                          <span className={isOverdue ? 'text-red-700 font-extrabold' : 'text-slate-800 font-bold'}>
                            {item.verificationDate ? formatDate(item.verificationDate) : '-'}
                          </span>
                        </div>
                        {isOverdue && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[9px] font-black uppercase rounded-sm bg-red-600 text-white">
                            OVERDUE
                          </span>
                        )}
                        {item.verificationDate && !isOverdue && (
                          <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                            {item.verificationDate}
                          </div>
                        )}
                      </td>

                      {/* Current Status */}
                      <td className="p-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-800 font-semibold text-[10px]">
                          {item.currentStatus}
                        </span>
                      </td>

                      {/* Assigned Staff */}
                      <td className="p-3 text-slate-700 font-medium">
                        <div className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{item.assignedStaff}</span>
                        </div>
                      </td>

                      {/* Reminder Status */}
                      <td className="p-3">
                        {remStatus === 'Reminder Sent' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> Reminder Sent ({remCount})
                          </span>
                        ) : remStatus === 'Opened/Prepared' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[10px] font-bold border border-sky-300">
                            <Clock className="w-3 h-3" /> Opened/Prepared ({remCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium border border-slate-200">
                            Reminder Not Sent
                          </span>
                        )}
                        {lastRemDate && (
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            Last: {formatDate(lastRemDate)}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Green WhatsApp Reminder Button */}
                          <button
                            onClick={() => handleOpenWhatsApp(item)}
                            className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95"
                            title="Open pre-filled WhatsApp link"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp Reminder</span>
                          </button>

                          {/* Quick Edit Status Option */}
                          <button
                            onClick={() => {
                              setEditingItem(item);
                              setNewStatus(item.currentStatus);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition-all"
                            title="Update status"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredItems.length > 0 && (
            <div className="p-3.5 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600 font-medium">
                <span>दाखवत आहे:</span>
                <strong className="text-slate-900 font-bold">
                  {Math.min((currentPage - 1) * pageSize + 1, filteredItems.length)} -{' '}
                  {pageSize === -1 ? filteredItems.length : Math.min(currentPage * pageSize, filteredItems.length)}
                </strong>
                <span>/ एकूण</span>
                <strong className="text-slate-900 font-bold">{filteredItems.length}</strong>
                <span>नोंदी</span>
              </div>

              <div className="flex items-center gap-4">
                {/* Per Page Selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">प्रति पान:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-white border border-slate-300 rounded-lg py-1 px-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={-1}>All (सर्व)</option>
                  </select>
                </div>

                {/* Page Navigation Buttons */}
                {pageSize !== -1 && totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors cursor-pointer"
                      title="Previous Page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2 font-bold text-slate-800 text-xs">
                      पान {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white text-slate-700 transition-colors cursor-pointer"
                      title="Next Page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          </>
        )}
      </div>

      {/* WhatsApp Logging Modal (Prompts after opening wa.me) */}
      {activeWhatsAppModalItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    WhatsApp Chat Launched
                  </h3>
                  <p className="text-xs text-slate-500">
                    Customer: <span className="font-bold text-slate-800">{activeWhatsAppModalItem.customerName}</span> ({activeWhatsAppModalItem.mobileNumber})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveWhatsAppModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-700 block">Pre-filled WhatsApp Message:</span>
              <p className="text-slate-600 whitespace-pre-wrap font-sans leading-relaxed text-[11px] max-h-36 overflow-y-auto p-2 bg-white rounded-lg border border-slate-200">
                {generatedMessage}
              </p>
            </div>

            <p className="text-xs text-slate-600 font-medium">
              A new browser window was opened with the wa.me link. Please confirm your action to update the reminder history log:
            </p>

            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => handleSaveReminderLog('Reminder Sent')}
                disabled={loggingAction}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark as "Reminder Sent"</span>
              </button>

              <button
                onClick={() => handleSaveReminderLog('Opened/Prepared')}
                disabled={loggingAction}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
              >
                <Clock className="w-4 h-4" />
                <span>Mark as "Opened / Prepared"</span>
              </button>

              <button
                onClick={() => setActiveWhatsAppModalItem(null)}
                className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all"
              >
                Cancel / Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Edit WhatsApp Reminder Message Template
                </h3>
              </div>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Available dynamic variables: Click any tag below to insert into template text.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {[
                '{{CUSTOMER_NAME}}',
                '{{MOBILE}}',
                '{{AADHAAR_NUMBER}}',
                '{{MH_NUMBER}}',
                '{{REGISTRATION_NUMBER}}',
                '{{VERIFICATION_DATE}}',
                '{{TALUKA}}',
                '{{STAFF_NAME}}',
              ].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTemplateText((prev) => prev + ' ' + v)}
                  className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] text-emerald-800 font-mono font-bold"
                >
                  + {v}
                </button>
              ))}
            </div>

            <textarea
              rows={9}
              value={templateText}
              onChange={(e) => setTemplateText(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 font-sans focus:bg-white focus:border-emerald-600 leading-relaxed"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowTemplateModal(false)}
                className="py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTemplate}
                disabled={savingTemplate}
                className="py-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs"
              >
                {savingTemplate ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Status Modal */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Update Status for {editingItem.customerName} ({editingItem.module})
              </h3>
              <button onClick={() => setEditingItem(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Select New Status:
              </label>
              {editingItem.module === 'Registration' ? (
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="Active">Active / Verified</option>
                  <option value="Pending Verification">Pending Verification</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                </select>
              ) : editingItem.module === 'Renewal' ? (
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="Active">Active / Completed</option>
                  <option value="Pending">Pending</option>
                  <option value="Rejected">Rejected</option>
                </select>
              ) : (
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="Submitted">Submitted</option>
                  <option value="Under Scrutiny">Under Scrutiny</option>
                  <option value="Approved">Approved</option>
                  <option value="Disbursed">Disbursed</option>
                  <option value="Rejected">Rejected</option>
                </select>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingItem(null)}
                className="py-2 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRecordStatus}
                className="py-2 px-4 rounded-xl bg-blue-700 text-white text-xs font-bold shadow-xs"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Pending Verification Form Modal */}
      {isAddFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    नवीन पडताळणी अर्ज फॉर्म (Add Pending Verification Form)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    कामगाराचा तपशील भरून थेट पडताळणी यादीमध्ये अर्ज जोडा
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddFormOpen(false);
                  setFormError(null);
                }}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAddFormSubmit} className="space-y-4 text-xs">
              {/* Module Selection */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  अर्जाचा प्रकार (Select Module / Form Type) *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAddFormData((p) => ({ ...p, module: 'Registration' }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center cursor-pointer ${
                      addFormData.module === 'Registration'
                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    📝 नवीन नोंदणी (Registration)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddFormData((p) => ({ ...p, module: 'Renewal' }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center cursor-pointer ${
                      addFormData.module === 'Renewal'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    🔄 नूतनीकरण (Renewal)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddFormData((p) => ({ ...p, module: 'Claim' }))}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center cursor-pointer ${
                      addFormData.module === 'Claim'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    🛡️ योजना / दावा (Claim)
                  </button>
                </div>
              </div>

              {/* Worker Name & Mobile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    कामगाराचे पूर्ण नाव (Worker / Customer Name) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. रमेश तात्याबा काळे"
                    value={addFormData.workerName}
                    onChange={(e) => setAddFormData((p) => ({ ...p, workerName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    मोबाईल नंबर (Mobile Number) *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="10 अंकी मोबाईल क्रमांक"
                    value={addFormData.mobileNumber}
                    onChange={(e) => setAddFormData((p) => ({ ...p, mobileNumber: e.target.value.replace(/\D/g, '') }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Aadhaar & MH Number */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    आधार कार्ड क्रमांक (Aadhaar Card No.)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="12 अंकी आधार क्रमांक"
                    value={addFormData.aadhaarNumber}
                    onChange={(e) => setAddFormData((p) => ({ ...p, aadhaarNumber: e.target.value.replace(/\D/g, '') }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    MH / नोंदणी क्रमांक (MH / Reg. Number)
                  </label>
                  <input
                    type="text"
                    placeholder="उदा. MH20XXXXXXXX"
                    value={addFormData.mhNumber}
                    onChange={(e) => setAddFormData((p) => ({ ...p, mhNumber: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Taluka & From (Source) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      तालुका (Taluka) *
                    </label>
                    {currentUser?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => setIsManageTalukasOpen(true)}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer transition-colors px-1.5 py-0.5 rounded hover:bg-blue-50"
                        title="तालुके व्यवस्थापित करा (Manage Verification Talukas)"
                      >
                        <Settings className="w-3 h-3 text-blue-600" />
                        <span>Manage</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={addFormData.taluka}
                    onChange={(e) => setAddFormData((p) => ({ ...p, taluka: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 font-medium"
                  >
                    <option value="">तालुका निवडा (Select Taluka)</option>
                    {buildTalukaOptionsWithValue(talukaNames, addFormData.taluka).map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    माध्यम / कुठून आला (From / Source) *
                  </label>
                  <select
                    value={addFormData.fromSource}
                    onChange={(e) => setAddFormData((p) => ({ ...p, fromSource: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 font-medium"
                  >
                    <option value="E-Seva Kendra">E-Seva Kendra (आपले ई-सेवा केंद्र)</option>
                    <option value="Aaple Sarkar">Aaple Sarkar (आपले सरकार)</option>
                    <option value="CSC Center">CSC Center (सीएससी केंद्र)</option>
                    <option value="MahaOnline">MahaOnline (महाऑनलाइन)</option>
                    <option value="Sub-Agent">Sub-Agent (सब-एजंट)</option>
                    <option value="Direct Worker">Direct Worker (थेट कामगार)</option>
                  </select>
                </div>
              </div>

              {/* Verification Date & Assigned Staff */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    पडताळणी तारीख (Verification Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={addFormData.verificationDate}
                    onChange={(e) => setAddFormData((p) => ({ ...p, verificationDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    कर्मचारी / ऑपरेटर (Assigned Staff)
                  </label>
                  <select
                    value={addFormData.assignedStaff}
                    onChange={(e) => setAddFormData((p) => ({ ...p, assignedStaff: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:bg-white focus:border-blue-600 font-medium"
                  >
                    {users && users.length > 0 ? (
                      users.map((u) => (
                        <option key={u.id} value={u.username}>
                          {u.name || u.username} ({u.role})
                        </option>
                      ))
                    ) : (
                      <option value={currentUser?.username || 'Operator'}>
                        {currentUser?.name || currentUser?.username || 'Operator'}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              {/* Status Note */}
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px] flex items-center justify-between">
                <span>हा अर्ज थेट <strong>Pending Verification</strong> यादीमध्ये जोडला जाईल.</span>
                <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 font-bold uppercase text-[10px]">
                  Pending Verification
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddFormOpen(false)}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer transition-colors"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingForm}
                  className="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  {isSubmittingForm ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>जतन होत आहे...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>अर्ज जतन करा (Save Form)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ManageTalukasModal
        isOpen={isManageTalukasOpen}
        onClose={() => setIsManageTalukasOpen(false)}
        currentUser={currentUser}
        onTalukaAdded={(newName) => {
          if (!addFormData.taluka) {
            setAddFormData((p) => ({ ...p, taluka: newName }));
          }
        }}
        onTalukaRenamed={(oldName, newName) => {
          setAddFormData((p) =>
            p.taluka && p.taluka.trim().toLowerCase() === oldName.trim().toLowerCase()
              ? { ...p, taluka: newName }
              : p
          );
        }}
      />
    </div>
  );
};
