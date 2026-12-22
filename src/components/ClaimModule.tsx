import React, { useState, useRef, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  Award,
  Search,
  PlusCircle,
  Download,
  Printer,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  X,
  FileText,
  Filter,
  DollarSign,
  UserCheck,
  Building2,
  Edit,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  AlertTriangle,
  FileSpreadsheet,
  Upload,
  Copy,
  Check,
  ShieldCheck,
  Phone,
  User as UserIcon,
  MapPin,
  RefreshCw,
  ExternalLink,
  History,
  Layers,
  Sparkles,
  Plus,
  ListFilter,
  SlidersHorizontal,
  Eye,
  FileSearch,
  Edit3,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { WorkerClaim, ClaimScheme, WorkerRegistration, User, ClaimClassYear } from '../types';
import { exportToCSV, formatDate } from '../utils/exportUtils';
import { getFinancialYearFromDate } from '../utils/renewalYearUtils';
import { getClaimFinancials, formatClaimExcelRow } from '../utils/claimFinancials';
import { OldClaimsManager } from './OldClaimsManager';
import { ClaimListManagementSection } from './ClaimListManagementSection';
import { FromSourceFilterSelect } from './FromSourceFilterSelect';
import { FromSourceSelect } from './FromSourceSelect';
import { ManageTalukasModal } from './ManageTalukasModal';
import {
  useVerificationTalukas,
  buildTalukaOptionsWithValue,
} from '../hooks/useVerificationTalukas';
import { UiverseCheckbox } from './UiverseCheckbox';
import { TableSlideControls } from './TableSlideControls';
import { GLOBAL_TOAST_DURATION, toast } from '../utils/toastConfig';
import { useLiveSync } from '../hooks/useLiveSync';

interface ClaimModuleProps {
  claims?: WorkerClaim[];
  registrations?: WorkerRegistration[];
  schemes?: any[];
  currentUser?: User;
  users?: User[];
  onAddClaim?: (claim: Omit<WorkerClaim, 'id'>) => Promise<any>;
  onUpdateClaimStatus?: (
    id: string,
    status: WorkerClaim['status'],
    remarks?: string,
    listNumber?: string,
    extraUpdates?: Partial<WorkerClaim> & { confirmPaymentHistoryChange?: boolean }
  ) => Promise<void>;
  onDeleteClaim?: (id: string) => Promise<void>;
  onDeleteClaimsBulk?: (ids: string[]) => Promise<void>;
  onOpenPrintSlip?: (type: 'claim', data: any) => void;
  onResetClaims?: () => void;
  onRefreshClaims?: () => void;
}

export const ClaimModule: React.FC<ClaimModuleProps> = ({
  claims = [],
  registrations = [],
  currentUser,
  users = [],
  onAddClaim,
  onUpdateClaimStatus,
  onDeleteClaim,
  onDeleteClaimsBulk,
  onOpenPrintSlip,
  onResetClaims,
  onRefreshClaims,
}) => {
  // Role check: Only admin can access Scheme Master; Admin & Operator can access Claim List Management
  const isAdmin = Boolean(
    currentUser && (currentUser.role === 'admin' || String(currentUser.role).toLowerCase() === 'admin')
  );
  const canAccessListView = Boolean(
    currentUser &&
      (currentUser.role === 'admin' ||
        currentUser.role === 'operator' ||
        String(currentUser.role).toLowerCase() === 'admin' ||
        String(currentUser.role).toLowerCase() === 'operator')
  );

  // Navigation tabs (defaults to claims)
  const [activeTab, setActiveTab] = useState<'claims' | 'new-claim' | 'list-view' | 'scheme-master' | 'old-claims'>('claims');

  // Protect Admin-only / role-restricted tabs
  useEffect(() => {
    if (!isAdmin && activeTab === 'scheme-master') {
      setActiveTab('claims');
    }
    if (!canAccessListView && activeTab === 'list-view') {
      setActiveTab('claims');
    }
  }, [isAdmin, canAccessListView, activeTab]);

  // Dynamic Verification Talukas Master List
  const { talukaNames } = useVerificationTalukas();
  const [isManageTalukasOpen, setIsManageTalukasOpen] = useState(false);

  // Dynamic Scheme Master State
  const [claimSchemes, setClaimSchemes] = useState<ClaimScheme[]>([]);
  const [isLoadingSchemes, setIsLoadingSchemes] = useState(false);
  const [schemeError, setSchemeError] = useState<string | null>(null);

  // Scheme Master Management (Admin)
  const [newSchemeName, setNewSchemeName] = useState('');
  const [newSchemeDefaultAmount, setNewSchemeDefaultAmount] = useState('');
  const [isAddingScheme, setIsAddingScheme] = useState(false);
  const [editingScheme, setEditingScheme] = useState<ClaimScheme | null>(null);
  const [editSchemeName, setEditSchemeName] = useState('');
  const [editSchemeAmount, setEditSchemeAmount] = useState('');
  const [isUpdatingScheme, setIsUpdatingScheme] = useState(false);
  const [editSchemeError, setEditSchemeError] = useState<string | null>(null);

  // Search & Filters for Claims List
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [talukaFilter, setTalukaFilter] = useState<string>('');
  const [fromSourceFilter, setFromSourceFilter] = useState<string>('');
  const [financialYearFilter, setFinancialYearFilter] = useState<string>('All');
  const [classYearFilter, setClassYearFilter] = useState<string>('All');
  const [paymentModeFilter, setPaymentModeFilter] = useState<string>('All');
  const [schemeFilter, setSchemeFilter] = useState<string>('All');
  const [listNumberFilter, setListNumberFilter] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Class / Year Dropdown Management State
  const [classYearOptions, setClassYearOptions] = useState<ClaimClassYear[]>([]);
  const [isLoadingClassYears, setIsLoadingClassYears] = useState(false);
  const [isClassYearModalOpen, setIsClassYearModalOpen] = useState(false);
  const [newClassYearInput, setNewClassYearInput] = useState('');
  const [isAddingClassYear, setIsAddingClassYear] = useState(false);
  const [classYearDeleteConfirm, setClassYearDeleteConfirm] = useState<ClaimClassYear | null>(null);
  const [isDeletingClassYear, setIsDeletingClassYear] = useState(false);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<{ id: string; name: string; claimId: string } | null>(null);
  const [bulkDeleteModal, setBulkDeleteModal] = useState<{ isOpen: boolean; ids: string[]; count: number } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Approve Claim Modal State (When Approve is clicked, prompt/enable List Number)
  const [approvingClaim, setApprovingClaim] = useState<WorkerClaim | null>(null);
  const [approveListNumber, setApproveListNumber] = useState('');
  const [approveRemarks, setApproveRemarks] = useState('');
  const [approveError, setApproveError] = useState<string | null>(null);
  const [isSubmittingApprove, setIsSubmittingApprove] = useState(false);
  const [scheme1Approved, setScheme1Approved] = useState(false);
  const [scheme2Approved, setScheme2Approved] = useState(false);
  const [paymentHistoryWarning, setPaymentHistoryWarning] = useState<{
    hasCompletedPayment: boolean;
    reasons: string[];
  } | null>(null);
  const [confirmPaymentHistoryChange, setConfirmPaymentHistoryChange] = useState(false);

  // Reject Claim Modal State
  const [rejectingClaim, setRejectingClaim] = useState<WorkerClaim | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Bulk Approve Modal State
  const [isBulkApproveModalOpen, setIsBulkApproveModalOpen] = useState(false);
  const [bulkApproveListNumber, setBulkApproveListNumber] = useState('');
  const [bulkApproveRemarks, setBulkApproveRemarks] = useState('');
  const [bulkApproveError, setBulkApproveError] = useState<string | null>(null);
  const [isSubmittingBulkApprove, setIsSubmittingBulkApprove] = useState(false);

  // History / Audit Modal
  const [viewHistoryClaim, setViewHistoryClaim] = useState<WorkerClaim | null>(null);

  // Edit Existing Claim Modal
  const [editingClaim, setEditingClaim] = useState<WorkerClaim | null>(null);
  const [editForm, setEditForm] = useState<{
    scheme1Name: string;
    scheme1Amount: string;
    scheme2Name: string;
    scheme2Amount: string;
    scheme1Approved: boolean;
    scheme2Approved: boolean;
    classYear: string;
    classYear2: string;
    paymentMode: string;
    verificationDate: string;
    taluka: string;
    fromSource: string;
    alternateMobileNumber: string;
    status: 'Pending' | 'Approved' | 'Rejected';
    listNumber: string;
    remarks: string;
  } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editAmountWarning, setEditAmountWarning] = useState<string | null>(null);

  // Clipboard feedback
  const [copiedMh, setCopiedMh] = useState<string | null>(null);
  const claimTableRef = useRef<HTMLDivElement>(null);

  // --------------------------------------------------------------------------
  // CLAIM ENTRY FORM STATE (STRICT REQUIREMENT: NO CLAIM STATUS DROPDOWN)
  // --------------------------------------------------------------------------
  const [searchMhInput, setSearchMhInput] = useState('');
  const [isSearchingWorker, setIsSearchingWorker] = useState(false);
  const [workerNotFoundMessage, setWorkerNotFoundMessage] = useState<string | null>(null);
  const [isWorkerVerified, setIsWorkerVerified] = useState(false);
  const [workerClaimHistory, setWorkerClaimHistory] = useState<WorkerClaim[]>([]);
  const [multipleMatches, setMultipleMatches] = useState<Array<{ id: string; workerName: string; mhNumber: string; mobileNumber: string; sourceType: string }>>([]);

  // Form Fields:
  // 1. Worker Name (Auto-filled on search)
  const [formWorkerName, setFormWorkerName] = useState('');
  // 2. MH Number (Auto-filled on search)
  const [formMhNumber, setFormMhNumber] = useState('');
  // 3. Verification Date (MANUAL ONLY: initial empty, placeholder '-- Select Verification Date --')
  const [formVerificationDate, setFormVerificationDate] = useState('');
  // 4. Taluka (MANUAL ONLY: initial empty, placeholder '-- Select Taluka --')
  const [formTaluka, setFormTaluka] = useState('');
  // Class / Year 1 (Conditional on Scheme 1)
  const [formClassYear, setFormClassYear] = useState('');
  // Class / Year 2 (Conditional on Scheme 2)
  const [formClassYear2, setFormClassYear2] = useState('');
  // Payment Mode (Mandatory dropdown: 'Online Payment' | 'Offline Payment')
  const [formPaymentMode, setFormPaymentMode] = useState<string>('');
  // 5. Scheme 1 (Dynamic Scheme Master)
  const [formScheme1Name, setFormScheme1Name] = useState('');
  // 6. Claim Amount 1
  const [formClaimAmount1, setFormClaimAmount1] = useState('');
  // 7. Scheme 2 (Dynamic Scheme Master, Mandatory)
  const [formScheme2Name, setFormScheme2Name] = useState('');
  // 8. Claim Amount 2
  const [formClaimAmount2, setFormClaimAmount2] = useState('');
  // 9. Total (Auto-calculated formula: Amount 1 + Amount 2)
  // 10. From (MANUAL ONLY: initial empty, placeholder 'Enter From')
  const [formFromSource, setFormFromSource] = useState('');
  // 11. Alternate Mobile Number (10 digits)
  const [formAltMobileNumber, setFormAltMobileNumber] = useState('');
  // Mobile Number (Worker contact, auto-filled from worker)
  const [formMobileNumber, setFormMobileNumber] = useState('');
  // 12. Remarks (Mandatory, non-whitespace)
  const [formRemarks, setFormRemarks] = useState('');
  // 13. Claim Date (Mandatory, defaults to today)
  const [formClaimDate, setFormClaimDate] = useState(() => new Date().toISOString().split('T')[0]);
  // 14. Financial Year (Mandatory, dynamic)
  const [formFinancialYear, setFormFinancialYear] = useState(() => getFinancialYearFromDate(new Date()));
  // 15. List Number (Mandatory)
  const [formListNumber, setFormListNumber] = useState('');
  // 16. Form Filler / Operator Name (Mandatory)
  const [formOperatorName, setFormOperatorName] = useState(() => currentUser?.name || '');
  const [isCustomOperator, setIsCustomOperator] = useState(false);

  // Duplicate Claim Warning
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    blockedSchemes?: string[];
    existing?: {
      status?: string;
      claimDate?: string;
      scheme1Name?: string;
      scheme2Name?: string;
      totalAmount?: number;
      listNumber?: string;
      financialYear?: string;
    };
  } | null>(null);

  // Submission State & Field-Level Errors
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const successToastTimerRef = useRef<NodeJS.Timeout | number | null>(null);

  // Centralized auto-dismissal of successToast after exactly 2000ms with timer leak prevention
  useEffect(() => {
    if (successToast) {
      if (successToastTimerRef.current) clearTimeout(successToastTimerRef.current);
      successToastTimerRef.current = setTimeout(() => {
        setSuccessToast(null);
        successToastTimerRef.current = null;
      }, GLOBAL_TOAST_DURATION);
    }
    return () => {
      if (successToastTimerRef.current) clearTimeout(successToastTimerRef.current);
    };
  }, [successToast]);
  const [lastCreatedClaim, setLastCreatedClaim] = useState<WorkerClaim | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // --------------------------------------------------------------------------
  // LIST NUMBER VIEW STATE
  // --------------------------------------------------------------------------
  const [listSearchNumber, setListSearchNumber] = useState('');
  const [searchedListData, setSearchedListData] = useState<{
    listNumber: string;
    totalWorkers: number;
    totalClaimAmount: number;
    claims: WorkerClaim[];
  } | null>(null);
  const [isLoadingListSearch, setIsLoadingListSearch] = useState(false);

  // Helper to get auth headers
  const getAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = sessionStorage.getItem('om_eseva_token') || '';
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (currentUser?.id) headers['x-user-id'] = currentUser.id;
    if (currentUser?.username) headers['x-user-username'] = currentUser.username;
    if (currentUser?.role) headers['x-user-role'] = currentUser.role;
    return headers;
  };

  // --------------------------------------------------------------------------
  // FETCH SCHEMES FROM SCHEME MASTER
  // --------------------------------------------------------------------------
  const loadSchemes = async (silent?: boolean | unknown) => {
    const isSilent = silent === true;
    if (!isSilent) {
      setIsLoadingSchemes(true);
      setSchemeError(null);
    }
    try {
      const res = await fetch('/api/claim-schemes?includeInactive=true', {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setClaimSchemes(data);
        }
      } else if (!isSilent) {
        const err = await res.json().catch(() => ({}));
        setSchemeError(err.error || 'Failed to load schemes');
      }
    } catch (err: any) {
      if (!isSilent) {
        console.error('Error fetching claim schemes:', err);
        setSchemeError('Error fetching claim schemes from server.');
      }
    } finally {
      if (!isSilent) setIsLoadingSchemes(false);
    }
  };

  // --------------------------------------------------------------------------
  // FETCH & MANAGE CLASS / YEAR DROPDOWN OPTIONS
  // --------------------------------------------------------------------------
  const loadClassYears = async (silent?: boolean | unknown) => {
    const isSilent = silent === true;
    if (!isSilent) setIsLoadingClassYears(true);
    try {
      const res = await fetch('/api/claim-class-years', {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setClassYearOptions(data);
        }
      }
    } catch (err) {
      if (!isSilent) console.error('Error loading class years:', err);
    } finally {
      if (!isSilent) setIsLoadingClassYears(false);
    }
  };

  useEffect(() => {
    loadSchemes();
    loadClassYears();
  }, []);

  useLiveSync(['claims'], async () => {
    await Promise.all([loadSchemes(true), loadClassYears(true)]);
  });

  const handleAddClassYearOption = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const name = newClassYearInput.trim();
    if (!name) {
      toast.error('कृपया Class / Year नाव प्रविष्ट करा.');
      return;
    }

    const isDup = classYearOptions.some((o) => o.name.toLowerCase().trim() === name.toLowerCase());
    if (isDup) {
      toast.warning(`'${name}' हा Class / Year पर्याय आधीपासूनच अस्तित्वात आहे.`);
      return;
    }

    setIsAddingClassYear(true);
    try {
      const res = await fetch('/api/claim-class-years', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add class year option');
      }

      toast.success(`'${name}' पर्याय यशस्वीरित्या जोडला.`);
      setNewClassYearInput('');
      await loadClassYears();
    } catch (err: any) {
      toast.error(err.message || 'Error adding class year option');
    } finally {
      setIsAddingClassYear(false);
    }
  };

  const handleDeleteClassYearOption = async (option: ClaimClassYear) => {
    if (option.usageCount && option.usageCount > 0) {
      toast.error(`'${option.name}' हा पर्याय ${option.usageCount} क्लेम रेकॉर्ड्समध्ये वापरलेला आहे, त्यामुळे तो हटवता येणार नाही.`);
      return;
    }

    setIsDeletingClassYear(true);
    try {
      const res = await fetch(`/api/claim-class-years/${option.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete class year option');
      }

      toast.success(`'${option.name}' पर्याय यशस्वीरित्या हटवला.`);
      setClassYearDeleteConfirm(null);
      await loadClassYears();
    } catch (err: any) {
      toast.error(err.message || 'Error deleting class year option');
    } finally {
      setIsDeletingClassYear(false);
    }
  };

  // Active schemes available for new claims
  const activeSchemes = useMemo(() => {
    return claimSchemes.filter((s) => s.isActive);
  }, [claimSchemes]);

  // Operator options list for Form Filler selection
  const operatorOptions = useMemo(() => {
    const set = new Set<string>();
    if (currentUser?.name) set.add(currentUser.name);
    users.forEach((u) => {
      if (u.name) set.add(u.name);
    });
    claims.forEach((c) => {
      if (c.operatorName) set.add(c.operatorName);
      if (c.createdBy) set.add(c.createdBy);
    });
    return Array.from(set).filter(Boolean);
  }, [users, currentUser, claims]);

  // Recalculate Financial Year when Claim Date changes
  useEffect(() => {
    if (formClaimDate) {
      setFormFinancialYear(getFinancialYearFromDate(formClaimDate));
    }
  }, [formClaimDate]);

  // Auto Total Calculation: Amount 1 + Amount 2
  const parsedAmount1 = useMemo(() => {
    const val = parseFloat(formClaimAmount1);
    return isNaN(val) || val <= 0 ? 0 : val;
  }, [formClaimAmount1]);

  const parsedAmount2 = useMemo(() => {
    const val = parseFloat(formClaimAmount2);
    return isNaN(val) || val <= 0 ? 0 : val;
  }, [formClaimAmount2]);

  const formTotalAmount = parsedAmount1 + parsedAmount2;

  // --------------------------------------------------------------------------
  // MH NUMBER 12-DIGIT STRICT VALIDATION & INPUT FILTERING
  // --------------------------------------------------------------------------
  const handleMhChange = (rawInput: string, isSearch: boolean = false) => {
    const clean = rawInput.toUpperCase().trim();

    if (!clean) {
      if (isSearch) setSearchMhInput('');
      else setFormMhNumber('');
      setFormErrors((prev) => {
        const n = { ...prev };
        delete n.mhNumber;
        return n;
      });
      return;
    }

    // Extract digits
    let digits = '';
    if (clean.startsWith('MH')) {
      digits = clean.substring(2).replace(/\D/g, '');
    } else {
      digits = clean.replace(/\D/g, '');
    }

    // Prevent > 12 digits and trigger warning
    if (digits.length > 12) {
      digits = digits.substring(0, 12);
      toast.warning('MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.');
      setFormErrors((prev) => ({
        ...prev,
        mhNumber: 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.',
      }));
    } else {
      setFormErrors((prev) => {
        const n = { ...prev };
        if (n.mhNumber === 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.') {
          delete n.mhNumber;
        }
        return n;
      });
    }

    const finalMh = digits ? `MH${digits}` : 'MH';
    if (isSearch) {
      setSearchMhInput(finalMh);
      setFormMhNumber(finalMh);
    } else {
      setFormMhNumber(finalMh);
      setSearchMhInput(finalMh);
    }

    if (digits.length === 12) {
      setFormErrors((prev) => {
        const n = { ...prev };
        delete n.mhNumber;
        return n;
      });
      checkDuplicateClaimWarning(finalMh, formFinancialYear, formScheme1Name, formScheme2Name);
    } else {
      setDuplicateWarning(null);
    }
  };

  const handleMhBlur = () => {
    const raw = formMhNumber.trim().toUpperCase();
    if (!raw || raw === 'MH') return;
    const digits = raw.startsWith('MH') ? raw.substring(2).replace(/\D/g, '') : raw.replace(/\D/g, '');
    if (digits.length < 12) {
      setFormErrors((prev) => ({
        ...prev,
        mhNumber: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.',
      }));
      toast.warning('MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.');
    } else if (digits.length === 12) {
      setFormErrors((prev) => {
        const n = { ...prev };
        delete n.mhNumber;
        return n;
      });
    }
  };

  // --------------------------------------------------------------------------
  // WORKER MH NUMBER SEARCH HANDLER
  // AUTO-FILL ONLY: Worker Name, Mobile Number
  // DO NOT AUTO-FILL: Verification Date, Taluka, Scheme, Amounts, From, Alt Mobile, Remarks, FY, List No
  // --------------------------------------------------------------------------
  const handleSearchWorkerByMh = async (mhToSearch?: string) => {
    const raw = (mhToSearch || searchMhInput).trim().toUpperCase();
    const digits = raw.startsWith('MH') ? raw.substring(2).replace(/\D/g, '') : raw.replace(/\D/g, '');
    if (!raw.startsWith('MH') || digits.length < 12) {
      setFormErrors((prev) => ({
        ...prev,
        mhNumber: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.',
      }));
      toast.warning('MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.');
      setWorkerNotFoundMessage('MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.');
      return;
    }
    const targetMh = `MH${digits.substring(0, 12)}`;

    setIsSearchingWorker(true);
    setWorkerNotFoundMessage(null);
    setMultipleMatches([]);
    setDuplicateWarning(null);

    try {
      const res = await fetch(`/api/claims/worker-by-mh/${encodeURIComponent(targetMh)}`, {
        headers: getAuthHeaders(),
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      let data: any = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = null;
        }
      }

      if (!data || (!contentType.includes('application/json') && rawText.trim().startsWith('<'))) {
        setWorkerNotFoundMessage('सर्व्हरकडून वैध माहिती मिळाली नाही (Server restarting or unavailable). कृपया काही सेकंदांनी पुन्हा प्रयत्न करा.');
        setIsWorkerVerified(false);
        return;
      }

      if (res.status === 404) {
        setWorkerNotFoundMessage(data.error || 'Worker not found in the software.');
        setIsWorkerVerified(false);
        setFormWorkerName('');
        setFormMhNumber('');
        setFormMobileNumber('');
        setWorkerClaimHistory(Array.isArray(data.claimsHistory) ? data.claimsHistory : []);
        return;
      }

      if (!res.ok) {
        setWorkerNotFoundMessage(data.error || 'Worker not found in the software.');
        setIsWorkerVerified(false);
        return;
      }

      // Check for multiple matches
      if (data.multipleMatches && data.multipleMatches.length > 1) {
        setMultipleMatches(data.multipleMatches);
        setIsWorkerVerified(false);
        setWorkerClaimHistory(data.claimsHistory || []);
        return;
      }

      if (data.found && data.worker) {
        // EXACT SINGLE MATCH
        setIsWorkerVerified(true);
        // AUTO-FILL: Worker Name, Mobile Number, and Assigned From
        setFormWorkerName(data.worker.workerName || '');
        setFormMhNumber(data.worker.mhNumber || targetMh);
        setFormMobileNumber(data.worker.mobileNumber || '');
        setFormFromSource(data.worker.fromSource || 'OFFICE');

        // VERIFICATION DATE & TALUKA MUST REMAIN BLANK (MANUAL ONLY)
        setFormVerificationDate('');
        setFormTaluka('');

        // Store past claims history sorted newest first
        const loadedHistory = data.claimsHistory || [];
        setWorkerClaimHistory(loadedHistory);

        // Re-check duplicate against freshly fetched server history
        checkDuplicateClaimWarning(
          data.worker.mhNumber || targetMh,
          formFinancialYear,
          formScheme1Name,
          formScheme2Name,
          loadedHistory
        );

        // Clear field error for MH Number and fromSource
        setFormErrors((prev) => {
          const next = { ...prev };
          delete next.mhNumber;
          delete next.fromSource;
          return next;
        });
      } else {
        setWorkerNotFoundMessage('Worker not found in the software.');
        setIsWorkerVerified(false);
      }
    } catch (err: any) {
      console.error('Error during MH search:', err);
      setWorkerNotFoundMessage('Worker not found in the software.');
      setIsWorkerVerified(false);
    } finally {
      setIsSearchingWorker(false);
    }
  };

  // Select one of multiple matches
  const handleSelectMultipleMatch = (match: { id: string; workerName: string; mhNumber: string; mobileNumber: string; fromSource?: string }) => {
    setIsWorkerVerified(true);
    setFormWorkerName(match.workerName);
    setFormMhNumber(match.mhNumber);
    setFormMobileNumber(match.mobileNumber);
    setFormFromSource(match.fromSource || 'OFFICE');
    setMultipleMatches([]);
    setFormVerificationDate('');
    setFormTaluka('');
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next.mhNumber;
      delete next.fromSource;
      return next;
    });
    checkDuplicateClaimWarning(match.mhNumber, formFinancialYear, formScheme1Name, formScheme2Name);
  };

  // --------------------------------------------------------------------------
  // SCHEME SELECTION HANDLERS
  // Automatically loads default amount from Scheme Master
  // --------------------------------------------------------------------------
  const handleScheme1Select = (selectedName: string) => {
    setFormScheme1Name(selectedName);
    // Requirement 1: If Scheme 1 changes to another scheme or is cleared, reset previous Class / Year 1 selection
    setFormClassYear('');
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next.scheme1Name;
      delete next.classYear;
      return next;
    });

    const matchedScheme = activeSchemes.find((s) => s.schemeName === selectedName);
    if (matchedScheme) {
      setFormClaimAmount1(String(matchedScheme.defaultAmount));
    } else {
      setFormClaimAmount1('');
    }
    // Check for duplicate in current FY
    checkDuplicateClaimWarning(formMhNumber, formFinancialYear, selectedName, formScheme2Name);
  };

  const handleScheme2Select = (selectedName: string) => {
    setFormScheme2Name(selectedName);
    // Requirement 2: If Scheme 2 changes to another scheme or is set to None, reset previous Class / Year 2 selection
    setFormClassYear2('');
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next.scheme2Name;
      delete next.claimAmount2;
      delete next.classYear2;
      return next;
    });

    if (!selectedName) {
      setFormClaimAmount2('');
      checkDuplicateClaimWarning(formMhNumber, formFinancialYear, formScheme1Name, '');
      return;
    }
    const matchedScheme = activeSchemes.find((s) => s.schemeName === selectedName);
    if (matchedScheme) {
      setFormClaimAmount2(String(matchedScheme.defaultAmount));
    } else {
      setFormClaimAmount2('');
    }
    // Check for duplicate in current FY
    checkDuplicateClaimWarning(formMhNumber, formFinancialYear, formScheme1Name, selectedName);
  };

  // Merge workerClaimHistory from server with in-memory claims for this MH number
  const displayedWorkerHistory = useMemo(() => {
    const targetMh = (formMhNumber || searchMhInput).trim().toUpperCase().replace(/[\s-]/g, '');
    if (!targetMh) return workerClaimHistory;

    const inMemoryMatches = claims.filter(
      (c) => (c.mhNumber || '').trim().toUpperCase().replace(/[\s-]/g, '') === targetMh
    );

    const map = new Map<string, WorkerClaim>();
    workerClaimHistory.forEach((c) => {
      if (c && c.id) map.set(c.id, c);
    });
    inMemoryMatches.forEach((c) => {
      if (c && c.id) map.set(c.id, c);
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.claimDate).getTime() - new Date(a.claimDate).getTime()
    );
  }, [formMhNumber, searchMhInput, workerClaimHistory, claims]);

  // Real-time Duplicate Claim Check (Scheme-wise: allows re-entry of Rejected claims or Rejected schemes)
  const checkDuplicateClaimWarning = (
    mh: string,
    fy: string,
    s1: string,
    s2: string,
    extraHistory?: WorkerClaim[]
  ) => {
    if (!mh || !fy || (!s1 && !s2)) {
      setDuplicateWarning(null);
      return;
    }

    const cleanMh = mh.trim().toUpperCase().replace(/[\s-]/g, '');
    const cleanFy = fy.trim();
    const rawS1 = s1.trim();
    const rawS2 = s2.trim();
    const cleanS1 = rawS1.toLowerCase();
    const cleanS2 = rawS2.toLowerCase();

    // Merge claims list + workerClaimHistory + any newly fetched history
    const mergedMap = new Map<string, WorkerClaim>();
    claims.forEach((c) => {
      if (c && c.id) mergedMap.set(c.id, c);
    });
    workerClaimHistory.forEach((c) => {
      if (c && c.id) mergedMap.set(c.id, c);
    });
    if (extraHistory) {
      extraHistory.forEach((c) => {
        if (c && c.id) mergedMap.set(c.id, c);
      });
    }

    let matchedBlockedSchemes: string[] = [];
    const existingMatch = Array.from(mergedMap.values()).find((c) => {
      const cMh = (c.mhNumber || '').toUpperCase().replace(/[\s-]/g, '');
      const cFy = c.financialYear || getFinancialYearFromDate(c.claimDate);
      if (cMh !== cleanMh || cFy !== cleanFy) return false;

      const overallStatus = String(c.status || '').trim().toLowerCase();
      // Rejected overall claim never blocks re-entry
      if (overallStatus === 'rejected') return false;

      const exS1 = (c.scheme1Name || '').trim().toLowerCase();
      const exS2 = (c.scheme2Name || '').trim().toLowerCase();
      const s1Status = String(c.scheme1Status || '').trim().toLowerCase();
      const s2Status = String(c.scheme2Status || '').trim().toLowerCase();

      // Only non-Rejected scheme slots block re-entry
      const activeExS1 = exS1 && s1Status !== 'rejected' ? exS1 : '';
      const activeExS2 = exS2 && s2Status !== 'rejected' ? exS2 : '';

      const blocked: string[] = [];
      if (cleanS1 && ((activeExS1 && cleanS1 === activeExS1) || (activeExS2 && cleanS1 === activeExS2))) {
        blocked.push(rawS1);
      }
      if (cleanS2 && ((activeExS1 && cleanS2 === activeExS1) || (activeExS2 && cleanS2 === activeExS2))) {
        blocked.push(rawS2);
      }

      if (blocked.length > 0) {
        matchedBlockedSchemes = Array.from(new Set(blocked));
        return true;
      }
      return false;
    });

    if (existingMatch) {
      const blockedLabel = matchedBlockedSchemes.join(', ');
      setDuplicateWarning({
        message: `⚠️ This worker already has an active/approved (${existingMatch.status || 'Pending'}) claim for "${blockedLabel}" in FY ${cleanFy}. Only Rejected claims/schemes can be re-entered.`,
        blockedSchemes: matchedBlockedSchemes,
        existing: {
          status: existingMatch.status,
          claimDate: existingMatch.claimDate,
          scheme1Name: existingMatch.scheme1Name,
          scheme2Name: existingMatch.scheme2Name,
          totalAmount: existingMatch.totalAmount,
          listNumber: existingMatch.listNumber,
          financialYear: existingMatch.financialYear,
        },
      });
    } else {
      setDuplicateWarning(null);
    }
  };

  // --------------------------------------------------------------------------
  // CLAIM FORM SUBMISSION (VALIDATE ALL 15 MANDATORY FIELDS & DOUBLE CLICK SHIELD)
  // --------------------------------------------------------------------------
  const handleSubmitNewClaim = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, string> = {};

    // 1. Mandatory requirement: Class / Year 1 is mandatory only when Scheme 1 is selected
    if (formScheme1Name.trim() && (!formClassYear || !formClassYear.trim())) {
      errors.classYear = 'कृपया Scheme 1 साठी Class / Year 1 निवडा.';
      toast.error('कृपया Scheme 1 साठी Class / Year 1 निवडा.');
    }

    // 2. Class / Year 2 is mandatory only when Scheme 2 is selected
    if (formScheme2Name.trim() && (!formClassYear2 || !formClassYear2.trim())) {
      errors.classYear2 = 'कृपया Scheme 2 साठी Class / Year 2 निवडा.';
      toast.error('कृपया Scheme 2 साठी Class / Year 2 निवडा.');
    }

    // 3. Mandatory requirement: Payment Mode is selected
    if (!formPaymentMode || !formPaymentMode.trim()) {
      errors.paymentMode = 'कृपया Payment Mode निवडा.';
      toast.error('कृपया Payment Mode निवडा.');
    }

    // 3. Mandatory requirement: MH Number contains exactly 12 digits after MH prefix
    const cleanMh = formMhNumber.trim().toUpperCase();
    const mhDigits = cleanMh.startsWith('MH') ? cleanMh.substring(2).replace(/\D/g, '') : cleanMh.replace(/\D/g, '');
    if (!cleanMh.startsWith('MH') || mhDigits.length !== 12 || cleanMh.length !== 14) {
      if (mhDigits.length > 12) {
        errors.mhNumber = 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.';
        toast.error('MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.');
      } else {
        errors.mhNumber = 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.';
        toast.error('MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.');
      }
    }

    // 4. Worker Name
    if (!formWorkerName.trim()) {
      errors.workerName = 'Worker Name is required.';
    }

    // 5. Verification Date (Mandatory, manual entry only)
    if (!formVerificationDate || !formVerificationDate.trim()) {
      errors.verificationDate = 'Please select Verification Date.';
    }

    // 6. Taluka (Mandatory, manual selection only)
    if (!formTaluka || !formTaluka.trim()) {
      errors.taluka = 'Please select Taluka.';
    }

    // 7. Scheme 1 & Claim Amount 1 (Mandatory)
    if (!formScheme1Name.trim()) {
      errors.scheme1Name = 'Please select Scheme 1.';
    }
    const amt1 = Number(formClaimAmount1);
    if (isNaN(amt1) || amt1 <= 0) {
      errors.claimAmount1 = 'Claim Amount 1 must be greater than 0.';
    }

    // 8. Scheme 2 & Claim Amount 2 (Optional: workers can apply for 1 or 2 schemes)
    let amt2 = 0;
    if (formScheme2Name.trim()) {
      const parsed2 = Number(formClaimAmount2);
      if (isNaN(parsed2) || parsed2 <= 0) {
        errors.claimAmount2 = 'Claim Amount 2 must be greater than 0 when Scheme 2 is selected.';
      } else {
        amt2 = parsed2;
      }
    }

    // 9. From (Automatically snapshot worker's assigned From)
    const effectiveFromSource = (formFromSource && formFromSource.trim()) || 'OFFICE';

    // 10. Alternate Mobile Number (10 digits)
    const cleanAltMobile = formAltMobileNumber.trim().replace(/\D/g, '');
    if (!cleanAltMobile || cleanAltMobile.length !== 10) {
      errors.alternateMobileNumber = 'Please enter a valid 10-digit mobile number.';
    }

    // 11. Remarks (Mandatory, non-whitespace)
    if (!formRemarks || !formRemarks.trim()) {
      errors.remarks = 'Please enter remarks.';
    }

    // 12. Claim Date
    if (!formClaimDate || !formClaimDate.trim()) {
      errors.claimDate = 'Please enter Claim Date.';
    }

    // 13. Financial Year
    if (!formFinancialYear || !formFinancialYear.trim()) {
      errors.financialYear = 'Please enter Financial Year.';
    }

    // Check Duplicate
    if (duplicateWarning) {
      errors.duplicate = duplicateWarning.message;
    }

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    // DOUBLE CLICK SHIELD: Immediately disable button
    setIsSubmittingClaim(true);

    try {
      const claimPayload: any = {
        workerName: formWorkerName.trim(),
        mhNumber: `MH${mhDigits}`,
        classYear: formClassYear.trim() || undefined,
        classYear2: formClassYear2.trim() || undefined,
        paymentMode: formPaymentMode.trim(),
        verificationDate: formVerificationDate.trim(),
        taluka: formTaluka.trim(),
        scheme1Name: formScheme1Name.trim(),
        scheme1Amount: amt1,
        scheme2Name: formScheme2Name.trim() || undefined,
        scheme2Amount: amt2,
        fromSource: effectiveFromSource,
        alternateMobileNumber: cleanAltMobile,
        mobileNumber: formMobileNumber.trim(),
        operatorName: formOperatorName.trim() || currentUser?.name || 'Operator',
        remarks: formRemarks.trim(),
        claimDate: formClaimDate.trim(),
        financialYear: formFinancialYear.trim(),
        status: 'Pending',
        listNumber: '',
        isManualEntry: isManualEntry || !isWorkerVerified,
      };

      let savedRecord: WorkerClaim | null = null;
      if (onAddClaim) {
        savedRecord = await onAddClaim(claimPayload);
      } else {
        const res = await fetch('/api/claims', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(claimPayload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to submit claim');
        }
        savedRecord = await res.json();
      }

      const finalClaim = savedRecord || {
        id: `CLM-${Date.now()}`,
        ...claimPayload,
        totalAmount: amt1 + amt2,
      };

      setLastCreatedClaim(finalClaim);
      const savedName = formWorkerName.trim();
      setSuccessToast(`कामगार "${savedName}" यांचा क्लेम अर्ज (प्रलंबित / Pending) यशस्वीरित्या जतन झाला. फॉर्म पुढील नोंदीसाठी क्लिअर झाला आहे.`);

      // --------------------------------------------------------------------------
      // AUTO-CLEAR ALL FORM DATA IMMEDIATELY FOR NEXT WORKER ENTRY
      // --------------------------------------------------------------------------
      setSearchMhInput('');
      setFormWorkerName('');
      setFormMhNumber('');
      setFormMobileNumber('');
      setFormClassYear('');
      setFormClassYear2('');
      setFormPaymentMode('');
      setFormVerificationDate('');
      setFormTaluka('');
      setFormScheme1Name('');
      setFormClaimAmount1('');
      setFormScheme2Name('');
      setFormClaimAmount2('');
      setFormAltMobileNumber('');
      setFormFromSource('');
      setFormRemarks('');
      setFormListNumber('');
      setFormClaimDate(new Date().toISOString().split('T')[0]);
      setFormFinancialYear(getFinancialYearFromDate(new Date()));
      setIsWorkerVerified(false);
      setIsManualEntry(false);
      setWorkerClaimHistory([]);
      setFormErrors({});
      setDuplicateWarning(null);
      setWorkerNotFoundMessage(null);
      setMultipleMatches([]);

      // Auto-focus search input for next worker entry
      setTimeout(() => {
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }, 150);

      // Refresh list in background
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      console.error('Error submitting claim:', err);
      setFormErrors({ submit: err.message || 'Error submitting claim. Please verify fields and try again.' });
    } finally {
      setIsSubmittingClaim(false);
    }
  };

  // Helper to cleanly reset form for next worker
  const handleResetClaimForm = () => {
    setSearchMhInput('');
    setFormWorkerName('');
    setFormMhNumber('');
    setFormMobileNumber('');
    setFormClassYear('');
    setFormClassYear2('');
    setFormPaymentMode('');
    setFormVerificationDate('');
    setFormTaluka('');
    setFormScheme1Name('');
    setFormClaimAmount1('');
    setFormScheme2Name('');
    setFormClaimAmount2('');
    setFormAltMobileNumber('');
    setFormFromSource('');
    setFormRemarks('');
    setFormListNumber('');
    setFormClaimDate(new Date().toISOString().split('T')[0]);
    setFormFinancialYear(getFinancialYearFromDate(new Date()));
    setFormOperatorName(currentUser?.name || '');
    setIsCustomOperator(false);
    setIsWorkerVerified(false);
    setIsManualEntry(false);
    setWorkerClaimHistory([]);
    setFormErrors({});
    setDuplicateWarning(null);
    setWorkerNotFoundMessage(null);
    setMultipleMatches([]);
    setSuccessToast(null);
    setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 100);
  };

  // --------------------------------------------------------------------------
  // SCHEME MASTER CRUD (ADMIN)
  // --------------------------------------------------------------------------
  const handleAddScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSchemeName.trim();
    const amount = Number(newSchemeDefaultAmount);

    if (!name) {
      toast.warning('कृपया योजनेचे नाव टाका (Scheme Name is required)');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      toast.warning('कृपया ० पेक्षा जास्त रक्कम टाका (Default Amount must be > 0)');
      return;
    }

    const duplicate = claimSchemes.find(
      (s) => s.schemeName.trim().toLowerCase() === name.toLowerCase() && s.isActive
    );
    if (duplicate) {
      toast.warning(`"${name}" नावाची योजना आधीपासूनच अस्तित्वात आहे.`);
      return;
    }

    setIsAddingScheme(true);
    try {
      const res = await fetch('/api/claim-schemes', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ schemeName: name, defaultAmount: amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add scheme');
      }

      setNewSchemeName('');
      setNewSchemeDefaultAmount('');
      toast.success(`योजना "${data.schemeName}" (₹${data.defaultAmount}) यशस्वीरित्या जोडली.`);
      await loadSchemes();
    } catch (err: any) {
      toast.error(err.message || 'Error creating scheme');
    } finally {
      setIsAddingScheme(false);
    }
  };

  const handleUpdateScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingScheme) return;
    setEditSchemeError(null);
    const name = editSchemeName.trim();
    const amount = Number(editSchemeAmount);

    if (!name) {
      setEditSchemeError('योजनेचे नाव आवश्यक आहे (Scheme name cannot be empty)');
      toast.warning('Scheme name cannot be empty');
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setEditSchemeError('रक्कम ० पेक्षा जास्त असणे आवश्यक आहे (Amount must be greater than 0)');
      toast.warning('Amount must be greater than 0');
      return;
    }

    // Check if another active scheme already has this name
    const duplicate = claimSchemes.find(
      (s) => s.id !== editingScheme.id && s.schemeName.trim().toLowerCase() === name.toLowerCase() && s.isActive
    );
    if (duplicate) {
      const errorMsg = `"${name}" नावाची योजना आधीपासूनच अस्तित्वात आहे. कृपया वेगळे नाव द्या. (Scheme "${name}" already exists.)`;
      setEditSchemeError(errorMsg);
      toast.error(`"${name}" नावाची योजना आधीपासूनच अस्तित्वात आहे.`);
      return;
    }

    setIsUpdatingScheme(true);
    try {
      const res = await fetch(`/api/claim-schemes/${editingScheme.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ schemeName: name, defaultAmount: amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update scheme');

      setEditingScheme(null);
      setEditSchemeError(null);
      toast.success(`योजना "${name}" यशस्वीरित्या अद्ययावत झाली.`);
      await loadSchemes();
    } catch (err: any) {
      const msg = err.message || 'Error updating scheme';
      setEditSchemeError(msg);
      toast.error(msg);
    } finally {
      setIsUpdatingScheme(false);
    }
  };

  const handleToggleSchemeStatus = async (scheme: ClaimScheme) => {
    const actionLabel = scheme.isActive ? 'Deactivate (निष्क्रिय करा)' : 'Activate (सक्रिय करा)';
    if (!confirm(`तुम्हाला खात्री आहे का? "${scheme.schemeName}" योजना ${actionLabel}?`)) return;

    try {
      const res = await fetch(`/api/claim-schemes/${scheme.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isActive: !scheme.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to toggle scheme status');

      toast.success(`"${scheme.schemeName}" योजना स्थिती यशस्वीरित्या बदलली.`);
      await loadSchemes();
    } catch (err: any) {
      toast.error(err.message || 'Error updating scheme status');
    }
  };

  const handleDeleteScheme = async (scheme: ClaimScheme) => {
    if (!confirm(`तुम्हाला "${scheme.schemeName}" ही योजना काढायची आहे का? (टीप: जुन्या क्लेममध्ये वापरलेली असल्यास ही फक्त निष्क्रिय केली जाईल).`)) return;

    try {
      const res = await fetch(`/api/claim-schemes/${scheme.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete scheme');

      toast.success(data.message || 'Scheme processed.');
      await loadSchemes();
    } catch (err: any) {
      toast.error(err.message || 'Error processing scheme deletion');
    }
  };

  // --------------------------------------------------------------------------
  // LIST NUMBER VIEW SEARCH
  // --------------------------------------------------------------------------
  const handleSearchListNumber = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = listSearchNumber.trim();
    if (!query) return;

    setIsLoadingListSearch(true);
    try {
      const res = await fetch(`/api/claims/list/${encodeURIComponent(query)}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setSearchedListData(data);
      } else {
        const matching = claims.filter((c) => c.listNumber && c.listNumber.trim().toLowerCase() === query.toLowerCase());
        const totalAmount = matching.reduce((sum, c) => sum + (c.totalAmount || 0), 0);
        setSearchedListData({
          listNumber: query,
          totalWorkers: matching.length,
          totalClaimAmount: totalAmount,
          claims: matching,
        });
      }
    } catch (err) {
      console.error('Error searching list number:', err);
    } finally {
      setIsLoadingListSearch(false);
    }
  };

  // --------------------------------------------------------------------------
  // EDIT CLAIM MODAL & APPROVAL / REJECTION ACTIONS
  // --------------------------------------------------------------------------
  const checkLocalAndRemotePaymentHistory = async (claim: WorkerClaim): Promise<{ hasCompletedPayment: boolean; reasons: string[] }> => {
    const reasons: string[] = [];
    try {
      const res = await fetch(`/api/claims/${claim.id}/payment-history`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.reasons)) {
          reasons.push(...data.reasons);
        }
      }
    } catch {
      // ignore network error; backend will still enforce on save
    }

    try {
      if (claim.listNumber) {
        const rawCompleted = localStorage.getItem('OM_DIGITAL_LIST_PAYMENT_COMPLETE_V1');
        if (rawCompleted) {
          const parsedCompleted = JSON.parse(rawCompleted);
          if (parsedCompleted && parsedCompleted[claim.listNumber.trim()]) {
            const msg = `List #${claim.listNumber.trim()} is marked List Payment Complete`;
            if (!reasons.some((r) => r.includes(claim.listNumber!.trim()))) {
              reasons.push(msg);
            }
          }
        }
      }

      const rawCustComm = localStorage.getItem('OM_DIGITAL_CUSTOMER_COMMISSION_V3');
      if (rawCustComm) {
        const list = JSON.parse(rawCustComm);
        if (Array.isArray(list)) {
          const matched = list.find(
            (item: any) =>
              (item.id === claim.id ||
                ((item.mhNumber || '').toUpperCase() === (claim.mhNumber || '').toUpperCase() &&
                  (item.listNumber || '').trim() === (claim.listNumber || '').trim())) &&
              Number(item.paidAmount || 0) > 0
          );
          if (matched) {
            reasons.push(`Customer commission payment already recorded (₹${Number(matched.paidAmount).toLocaleString('en-IN')})`);
          }
        }
      }
    } catch {
      // ignore localStorage errors
    }

    return {
      hasCompletedPayment: reasons.length > 0,
      reasons: Array.from(new Set(reasons)),
    };
  };

  const handleOpenEditClaim = (claim: WorkerClaim) => {
    setEditingClaim(claim);
    const initialStatus: 'Pending' | 'Approved' | 'Rejected' =
      claim.status === 'Approved' ? 'Approved' :
      claim.status === 'Rejected' ? 'Rejected' : 'Pending';

    setEditForm({
      scheme1Name: claim.scheme1Name || '',
      scheme1Amount: String(claim.scheme1Amount || ''),
      scheme2Name: claim.scheme2Name || '',
      scheme2Amount: String(claim.scheme2Amount || ''),
      scheme1Approved: claim.scheme1Status === 'Approved',
      scheme2Approved: Boolean(claim.scheme2Name && claim.scheme2Status === 'Approved'),
      classYear: claim.classYear || '',
      classYear2: claim.classYear2 || '',
      paymentMode: claim.paymentMode || '',
      verificationDate: claim.verificationDate || '',
      taluka: claim.taluka || '',
      fromSource: claim.fromSource || '',
      alternateMobileNumber: claim.alternateMobileNumber || '',
      status: initialStatus,
      listNumber: claim.listNumber || '',
      remarks: claim.remarks || '',
    });
    setEditAmountWarning(null);
    setPaymentHistoryWarning(null);
    setConfirmPaymentHistoryChange(false);
    checkLocalAndRemotePaymentHistory(claim).then(setPaymentHistoryWarning);
  };

  const handleSaveEditClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClaim || !editForm) return;

    if (editForm.scheme1Name.trim() && (!editForm.classYear || !editForm.classYear.trim())) {
      toast.error('कृपया Scheme 1 साठी Class / Year 1 निवडा.');
      return;
    }

    if (editForm.scheme2Name.trim() && (!editForm.classYear2 || !editForm.classYear2.trim())) {
      toast.error('कृपया Scheme 2 साठी Class / Year 2 निवडा.');
      return;
    }

    if (!editForm.paymentMode || !editForm.paymentMode.trim()) {
      toast.error('कृपया Payment Mode निवडा.');
      return;
    }

    if (!editForm.fromSource || !editForm.fromSource.trim()) {
      toast.warning('कृपया From (माध्यम / स्त्रोत) प्रविष्ट करा.');
      return;
    }

    if (editForm.status === 'Approved' && !editForm.listNumber.trim()) {
      toast.warning('⚠️ फॉर्म मंजूर (Approved) करताना शासकीय यादी क्रमांक (List Number) प्रविष्ट करणे अनिवार्य आहे.');
      return;
    }

    const s1Amt = Number(editForm.scheme1Amount);
    const s2Amt = Number(editForm.scheme2Amount || 0);
    const newTotal = s1Amt + s2Amt;

    const hasScheme2 = Boolean(editForm.scheme2Name.trim());
    const nextScheme1Status: 'Approved' | 'Rejected' | 'Pending' =
      editForm.status === 'Approved'
        ? (editForm.scheme1Approved ? 'Approved' : 'Rejected')
        : editForm.status === 'Rejected'
        ? 'Rejected'
        : 'Pending';
    const nextScheme2Status: 'Approved' | 'Rejected' | 'Pending' | undefined = hasScheme2
      ? editForm.status === 'Approved'
        ? (editForm.scheme2Approved ? 'Approved' : 'Rejected')
        : editForm.status === 'Rejected'
        ? 'Rejected'
        : 'Pending'
      : undefined;
    const nextApprovedAmount =
      editForm.status === 'Approved'
        ? (editForm.scheme1Approved ? Math.max(0, s1Amt) : 0) + (hasScheme2 && editForm.scheme2Approved ? Math.max(0, s2Amt) : 0)
        : 0;

    const approvalChanged =
      editForm.status !== editingClaim.status ||
      (editForm.status === 'Approved' &&
        (nextScheme1Status !== editingClaim.scheme1Status ||
          (hasScheme2 && nextScheme2Status !== editingClaim.scheme2Status)));

    if (approvalChanged && paymentHistoryWarning?.hasCompletedPayment && !confirmPaymentHistoryChange) {
      toast.warning('⚠️ या क्लेम/यादीचे पेमेंट आधीच जमा आहे. कृपया खालील पेमेंट हिस्ट्री संरक्षण चेतावणी तपासून खात्री करा.');
      return;
    }

    const isAmountChanged = newTotal !== editingClaim.totalAmount;
    if (isAmountChanged && !confirm(`⚠️ Claim Amount Modification Warning:\nमूळ रक्कम ₹${editingClaim.totalAmount} वरून बदलून ₹${newTotal} केली जात आहे. हा बदल हिस्ट्रीमध्ये नोंदवला जाईल. पुढे जायचे का?`)) {
      return;
    }

    setIsSavingEdit(true);
    try {
      const payload: any = {
        scheme1Name: editForm.scheme1Name,
        scheme1Amount: s1Amt,
        scheme2Name: editForm.scheme2Name,
        scheme2Amount: s2Amt,
        classYear: editForm.classYear.trim() || undefined,
        classYear2: editForm.classYear2.trim() || undefined,
        paymentMode: editForm.paymentMode.trim(),
        verificationDate: editForm.verificationDate,
        taluka: editForm.taluka,
        fromSource: editForm.fromSource.trim(),
        alternateMobileNumber: editForm.alternateMobileNumber,
        status: editForm.status,
        listNumber: editForm.status === 'Approved' ? editForm.listNumber.trim() : '',
        remarks: editForm.remarks,
        confirmPaymentHistoryChange,
      };
      if (isAdmin) {
        payload.scheme1Status = nextScheme1Status;
        payload.scheme2Status = nextScheme2Status ?? null;
        payload.approvedAmount = nextApprovedAmount;
      }

      const res = await fetch(`/api/claims/${editingClaim.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresConfirmation && data.paymentHistory) {
          setPaymentHistoryWarning(data.paymentHistory);
        }
        throw new Error(data.error || 'Failed to update claim');
      }

      setSuccessToast(`क्लेम नोंद ${editingClaim.id} यशस्वीरित्या अद्ययावत केली.`);
      setEditingClaim(null);
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      toast.error(err.message || 'Error updating claim');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Open Approve Modal (Prompt for List Number)
  const handleOpenApproveModal = (claim: WorkerClaim) => {
    setApprovingClaim(claim);
    setApproveListNumber(claim.listNumber || '');
    setApproveRemarks('');
    setApproveError(null);
    setPaymentHistoryWarning(null);
    setConfirmPaymentHistoryChange(false);

    // Strictly restore from saved database per-scheme status only.
    // Unreviewed or new claims remain unselected (both radio buttons start unselected).
    setScheme1Approved(claim.scheme1Status === 'Approved');
    setScheme2Approved(Boolean(claim.scheme2Name && claim.scheme2Status === 'Approved'));

    checkLocalAndRemotePaymentHistory(claim).then(setPaymentHistoryWarning);
  };

  const handleConfirmApprove = async () => {
    if (!approvingClaim) return;
    const cleanListNum = approveListNumber.trim();
    if (!cleanListNum) {
      setApproveError('कृपया शासकीय यादी क्रमांक (List Number) प्रविष्ट करा.');
      return;
    }

    if (paymentHistoryWarning?.hasCompletedPayment && !confirmPaymentHistoryChange) {
      setApproveError('⚠️ या क्लेम/यादीचे पेमेंट आधीच पूर्ण झाले आहे. कृपया खालील पेमेंट हिस्ट्री संरक्षण बॉक्स टिक करून खात्री करा.');
      return;
    }

    setIsSubmittingApprove(true);
    setApproveError(null);
    try {
      const s1Status: 'Approved' | 'Rejected' = scheme1Approved ? 'Approved' : 'Rejected';
      const hasScheme2 = Boolean(approvingClaim.scheme2Name && approvingClaim.scheme2Name.trim() !== '');
      const s2Status: 'Approved' | 'Rejected' | undefined = hasScheme2
        ? (scheme2Approved ? 'Approved' : 'Rejected')
        : undefined;

      const s1Orig = Math.max(0, Number(approvingClaim.scheme1Amount || 0));
      const s2Orig = Math.max(0, Number(approvingClaim.scheme2Amount || 0));
      const s1Appr = scheme1Approved ? s1Orig : 0;
      const s2Appr = (hasScheme2 && scheme2Approved) ? s2Orig : 0;
      const totalApprovedAmount = s1Appr + s2Appr;

      const extraUpdates: Partial<WorkerClaim> & { confirmPaymentHistoryChange?: boolean } = {
        scheme1Status: s1Status,
        scheme2Status: s2Status,
        approvedAmount: totalApprovedAmount,
        confirmPaymentHistoryChange,
      };

      if (onUpdateClaimStatus) {
        await onUpdateClaimStatus(
          approvingClaim.id,
          'Approved',
          approveRemarks.trim() || `शासकीय यादी क्र. ${cleanListNum} मध्ये मंजूर`,
          cleanListNum,
          extraUpdates
        );
      } else {
        const res = await fetch(`/api/claims/${approvingClaim.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: 'Approved',
            listNumber: cleanListNum,
            remarks: approveRemarks.trim() || `शासकीय यादी क्र. ${cleanListNum} मध्ये मंजूर`,
            operatorName: currentUser?.name,
            ...extraUpdates,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (err.requiresConfirmation && err.paymentHistory) {
            setPaymentHistoryWarning(err.paymentHistory);
          }
          throw new Error(err.error || 'Failed to approve claim');
        }
      }

      setSuccessToast(`कामगार "${approvingClaim.workerName}" यांचा क्लेम मंजूर झाला (मंजूर रक्कम: ₹${totalApprovedAmount.toLocaleString('en-IN')}) आणि यादी क्र. ${cleanListNum} यशस्वीरित्या जोडला.`);
      setApprovingClaim(null);
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      if (err?.requiresConfirmation && err?.paymentHistory) {
        setPaymentHistoryWarning(err.paymentHistory);
      }
      setApproveError(err.message || 'Error approving claim');
    } finally {
      setIsSubmittingApprove(false);
    }
  };

  // Open Reject Modal
  const handleOpenRejectModal = (claim: WorkerClaim) => {
    setRejectingClaim(claim);
    setRejectRemarks('');
    setRejectError(null);
    setPaymentHistoryWarning(null);
    setConfirmPaymentHistoryChange(false);
    checkLocalAndRemotePaymentHistory(claim).then(setPaymentHistoryWarning);
  };

  const handleConfirmReject = async () => {
    if (!rejectingClaim) return;
    const cleanRemarks = rejectRemarks.trim();
    if (!cleanRemarks) {
      setRejectError('कृपया नामंजूर करण्याचे कारण (शेरा) प्रविष्ट करा.');
      return;
    }

    if (paymentHistoryWarning?.hasCompletedPayment && !confirmPaymentHistoryChange) {
      setRejectError('⚠️ या क्लेम/यादीचे पेमेंट आधीच पूर्ण झाले आहे. कृपया खालील पेमेंट हिस्ट्री संरक्षण बॉक्स टिक करून खात्री करा.');
      return;
    }

    setIsSubmittingReject(true);
    setRejectError(null);
    try {
      const hasScheme2 = Boolean(rejectingClaim.scheme2Name && rejectingClaim.scheme2Name.trim() !== '');
      const extraUpdates: Partial<WorkerClaim> & { confirmPaymentHistoryChange?: boolean } = {
        scheme1Status: 'Rejected',
        scheme2Status: hasScheme2 ? 'Rejected' : undefined,
        approvedAmount: 0,
        confirmPaymentHistoryChange,
      };

      if (onUpdateClaimStatus) {
        await onUpdateClaimStatus(rejectingClaim.id, 'Rejected', cleanRemarks, undefined, extraUpdates);
      } else {
        const res = await fetch(`/api/claims/${rejectingClaim.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: 'Rejected',
            remarks: cleanRemarks,
            operatorName: currentUser?.name,
            ...extraUpdates,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (err.requiresConfirmation && err.paymentHistory) {
            setPaymentHistoryWarning(err.paymentHistory);
          }
          throw new Error(err.error || 'Failed to reject claim');
        }
      }

      setSuccessToast(`कामगार "${rejectingClaim.workerName}" यांचा क्लेम नामंजूर केला.`);
      setRejectingClaim(null);
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      if (err?.requiresConfirmation && err?.paymentHistory) {
        setPaymentHistoryWarning(err.paymentHistory);
      }
      setRejectError(err.message || 'Error rejecting claim');
    } finally {
      setIsSubmittingReject(false);
    }
  };

  // Reset to Pending
  const handleConfirmResetPending = async (claim: WorkerClaim) => {
    try {
      const hist = await checkLocalAndRemotePaymentHistory(claim);
      let confirmed = false;
      if (hist.hasCompletedPayment) {
        if (!isAdmin) {
          toast.error('या क्लेमचे पेमेंट/कमिशन आधीच जमा झाले आहे. फक्त Admin बदल करू शकतात.');
          return;
        }
        const ok = window.confirm(
          `⚠️ पेमेंट हिस्ट्री संरक्षण चेतावणी:\n${hist.reasons.join('\n')}\n\nया क्लेमची स्थिती Pending केल्यास जुने पेमेंट रेकॉर्ड कायम राहतील. पुढे जायचे का?`
        );
        if (!ok) return;
        confirmed = true;
      }

      const hasScheme2 = Boolean(claim.scheme2Name && claim.scheme2Name.trim() !== '');
      const extraUpdates: Partial<WorkerClaim> & { confirmPaymentHistoryChange?: boolean } = {
        scheme1Status: 'Pending',
        scheme2Status: hasScheme2 ? 'Pending' : undefined,
        approvedAmount: 0,
        confirmPaymentHistoryChange: confirmed,
      };

      if (onUpdateClaimStatus) {
        await onUpdateClaimStatus(claim.id, 'Pending', 'स्थिती प्रलंबित (Pending) केली', undefined, extraUpdates);
      } else {
        const res = await fetch(`/api/claims/${claim.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            status: 'Pending',
            remarks: 'स्थिती प्रलंबित (Pending) केली',
            operatorName: currentUser?.name,
            ...extraUpdates,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Error updating status');
        }
      }
      setSuccessToast(`कामगार "${claim.workerName}" यांचा क्लेम प्रलंबित (Pending) केला.`);
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
    }
  };

  // Bulk Approve Selected Claims
  const handleConfirmBulkApprove = async () => {
    const cleanListNum = bulkApproveListNumber.trim();
    if (!cleanListNum) {
      setBulkApproveError('कृपया शासकीय यादी क्रमांक (List Number) प्रविष्ट करा.');
      return;
    }
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setIsSubmittingBulkApprove(true);
    setBulkApproveError(null);
    try {
      const res = await fetch('/api/claims/bulk-status', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ids,
          status: 'Approved',
          listNumber: cleanListNum,
          remarks: bulkApproveRemarks.trim() || `शासकीय यादी क्र. ${cleanListNum} मध्ये मंजूर`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to bulk approve claims');
      }

      setSuccessToast(`निवडलेले ${ids.length} क्लेम अर्ज यादी क्र. ${cleanListNum} मध्ये यशस्वीरीत्या मंजूर झाले.`);
      setIsBulkApproveModalOpen(false);
      setSelectedIds(new Set());
      window.dispatchEvent(new Event('refreshClaims'));
      if (onRefreshClaims) onRefreshClaims();
    } catch (err: any) {
      setBulkApproveError(err.message || 'Error updating claims');
    } finally {
      setIsSubmittingBulkApprove(false);
    }
  };

  // --------------------------------------------------------------------------
  // CLAIMS FILTERING & SEARCH
  // --------------------------------------------------------------------------
  const filteredClaims = useMemo(() => {
    return claims.filter((claim) => {
      // Free text search: Worker Name, MH Number, Mobile Number, List Number
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchesName = (claim.workerName || '').toLowerCase().includes(q);
        const matchesMh = (claim.mhNumber || '').toLowerCase().includes(q);
        const matchesMobile = (claim.mobileNumber || '').includes(q);
        const matchesAltMobile = (claim.alternateMobileNumber || '').includes(q);
        const matchesList = (claim.listNumber || '').toLowerCase().includes(q);
        const matchesClassYear = (claim.classYear || '').toLowerCase().includes(q);
        const matchesPaymentMode = (claim.paymentMode || '').toLowerCase().includes(q);
        if (!matchesName && !matchesMh && !matchesMobile && !matchesAltMobile && !matchesList && !matchesClassYear && !matchesPaymentMode) {
          return false;
        }
      }

      // Taluka filter
      if (talukaFilter && claim.taluka !== talukaFilter) {
        return false;
      }

      // From Source filter
      if (fromSourceFilter && claim.fromSource !== fromSourceFilter) {
        return false;
      }

      // Financial Year filter
      if (financialYearFilter !== 'All') {
        const fy = claim.financialYear || getFinancialYearFromDate(claim.claimDate);
        if (fy !== financialYearFilter) return false;
      }

      // Class / Year filter
      if (classYearFilter !== 'All' && claim.classYear !== classYearFilter) {
        return false;
      }

      // Payment Mode filter
      if (paymentModeFilter !== 'All' && claim.paymentMode !== paymentModeFilter) {
        return false;
      }

      // Scheme filter
      if (schemeFilter !== 'All') {
        const hasScheme =
          claim.scheme1Name === schemeFilter ||
          claim.scheme2Name === schemeFilter;
        if (!hasScheme) return false;
      }

      // List Number filter
      if (listNumberFilter.trim()) {
        const ln = listNumberFilter.trim().toLowerCase();
        if (!(claim.listNumber || '').toLowerCase().includes(ln)) {
          return false;
        }
      }

      // Status filter
      if (statusFilter !== 'All') {
        if (statusFilter === 'Pending') {
          const isPending =
            claim.status === 'Pending' ||
            claim.status === 'Submitted' ||
            claim.status === 'Under Scrutiny' ||
            !claim.status ||
            (claim.status as string) === 'DRAFT';
          if (!isPending) return false;
        } else if (statusFilter === 'Approved') {
          if (claim.status !== 'Approved') return false;
        } else if (statusFilter === 'Rejected') {
          if (claim.status !== 'Rejected') return false;
        }
      }

      // Date range filter
      if (fromDate) {
        const cDate = (claim.claimDate || '').slice(0, 10);
        if (!cDate || cDate < fromDate) {
          return false;
        }
      }
      if (toDate) {
        const cDate = (claim.claimDate || '').slice(0, 10);
        if (!cDate || cDate > toDate) {
          return false;
        }
      }

      return true;
    });
  }, [
    claims,
    searchTerm,
    statusFilter,
    talukaFilter,
    fromSourceFilter,
    financialYearFilter,
    classYearFilter,
    paymentModeFilter,
    schemeFilter,
    listNumberFilter,
    fromDate,
    toDate,
  ]);

  // Quick Date Range Preset Helpers
  const handleApplyDatePreset = (preset: 'today' | 'last7' | 'thisMonth' | 'thisFY' | 'clear') => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'last7') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setFromDate(d.toISOString().split('T')[0]);
      setToDate(todayStr);
    } else if (preset === 'thisMonth') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const y = firstDay.getFullYear();
      const m = String(firstDay.getMonth() + 1).padStart(2, '0');
      setFromDate(`${y}-${m}-01`);
      setToDate(todayStr);
    } else if (preset === 'thisFY') {
      const month = today.getMonth(); // 0-indexed: 0=Jan, 3=Apr
      const year = today.getFullYear();
      const startYear = month >= 3 ? year : year - 1;
      setFromDate(`${startYear}-04-01`);
      setToDate(`${startYear + 1}-03-31`);
    } else if (preset === 'clear') {
      setFromDate('');
      setToDate('');
    }
    setCurrentPage(1);
  };

  const isAnyFilterActive = Boolean(
    statusFilter !== 'All' ||
    fromDate ||
    toDate ||
    searchTerm.trim() ||
    talukaFilter ||
    fromSourceFilter ||
    financialYearFilter !== 'All' ||
    classYearFilter !== 'All' ||
    paymentModeFilter !== 'All' ||
    schemeFilter !== 'All' ||
    listNumberFilter.trim()
  );

  const handleResetAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setTalukaFilter('');
    setFromSourceFilter('');
    setFinancialYearFilter('All');
    setClassYearFilter('All');
    setPaymentModeFilter('All');
    setSchemeFilter('All');
    setListNumberFilter('');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  // Status Counts
  const pendingCount = useMemo(
    () =>
      claims.filter(
        (c) =>
          c.status === 'Pending' ||
          c.status === 'Submitted' ||
          c.status === 'Under Scrutiny' ||
          !c.status ||
          (c.status as string) === 'DRAFT'
      ).length,
    [claims]
  );
  const approvedCount = useMemo(
    () => claims.filter((c) => c.status === 'Approved').length,
    [claims]
  );
  const rejectedCount = useMemo(
    () => claims.filter((c) => c.status === 'Rejected').length,
    [claims]
  );

  // Existing distinct List Numbers (for quick suggestion when approving)
  const existingListNumbers = useMemo(() => {
    const set = new Set<string>();
    claims.forEach((c) => {
      if (c.listNumber && c.listNumber.trim()) {
        set.add(c.listNumber.trim());
      }
    });
    return Array.from(set).sort();
  }, [claims]);

  // Pagination
  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredClaims.length / pageSize);
  const paginatedClaims = useMemo(() => {
    if (pageSize === -1) return filteredClaims;
    const start = (currentPage - 1) * pageSize;
    return filteredClaims.slice(start, start + pageSize);
  }, [filteredClaims, currentPage, pageSize]);

  // Financial Year Options
  const financialYearOptions = useMemo(() => {
    const set = new Set<string>();
    const currentFY = getFinancialYearFromDate(new Date());
    set.add(currentFY);
    claims.forEach((c) => {
      const fy = c.financialYear || getFinancialYearFromDate(c.claimDate);
      if (fy) set.add(fy);
    });
    return Array.from(set).sort().reverse();
  }, [claims]);

  // Distinct Talukas for Filter
  const availableTalukas = useMemo(() => {
    return Array.from(new Set([...talukaNames, ...claims.map((c) => c.taluka).filter(Boolean)])).sort();
  }, [claims, talukaNames]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalCount = filteredClaims.length;
    const calcRowTotal = (c: WorkerClaim) => {
      const st = (c.status || '').toLowerCase();
      if (st === 'approved' || st === 'disbursed') {
        return getClaimFinancials(c).totalApprovedAmount;
      }
      if (st === 'rejected' && statusFilter !== 'Rejected') {
        return 0;
      }
      return c.totalAmount || 0;
    };

    const totalAmount = filteredClaims.reduce((sum, c) => sum + calcRowTotal(c), 0);

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthClaims = filteredClaims.filter((c) => (c.claimDate || '').startsWith(currentMonthStr));
    const thisMonthAmount = thisMonthClaims.reduce((sum, c) => sum + calcRowTotal(c), 0);

    return {
      totalCount,
      totalAmount,
      thisMonthCount: thisMonthClaims.length,
      thisMonthAmount,
    };
  }, [filteredClaims, statusFilter]);

  // Copy MH Helper
  const handleCopyMh = (mh: string) => {
    if (!mh) return;
    const clean = mh.trim();
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(clean).catch(() => {});
    }
    setCopiedMh(clean);
    setTimeout(() => {
      setCopiedMh((prev) => (prev === clean ? null : prev));
    }, 2000);
  };

  // Multi-selection
  const isAllCurrentPageSelected =
    paginatedClaims.length > 0 && paginatedClaims.every((c) => selectedIds.has(c.id));

  const toggleSelectCurrentPage = () => {
    const next = new Set(selectedIds);
    if (isAllCurrentPageSelected) {
      paginatedClaims.forEach((c) => next.delete(c.id));
    } else {
      paginatedClaims.forEach((c) => next.add(c.id));
    }
    setSelectedIds(next);
  };

  const toggleSelectId = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  // Bulk Delete
  const handleExecuteBulkDelete = async () => {
    if (!bulkDeleteModal) return;
    setIsDeleting(true);
    try {
      if (onDeleteClaimsBulk) {
        await onDeleteClaimsBulk(bulkDeleteModal.ids);
      } else {
        const res = await fetch('/api/claims/bulk-delete', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ ids: bulkDeleteModal.ids }),
        });
        if (!res.ok) throw new Error('Bulk delete failed');
      }
      setSelectedIds(new Set());
      setBulkDeleteModal(null);
      setSuccessToast(`${bulkDeleteModal.count} क्लेम नोंदी यशस्वीरित्या हटवल्या.`);
    } catch (err: any) {
      toast.error(err.message || 'Error deleting claims');
    } finally {
      setIsDeleting(false);
    }
  };

  // Single Delete
  const handleExecuteSingleDelete = async () => {
    if (!deleteConfirmItem) return;
    setIsDeleting(true);
    try {
      if (onDeleteClaim) {
        await onDeleteClaim(deleteConfirmItem.id);
      } else {
        const res = await fetch(`/api/claims/${deleteConfirmItem.id}`, {
          method: 'DELETE',
          headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to delete claim');
      }
      setDeleteConfirmItem(null);
      setSuccessToast(`नोंद "${deleteConfirmItem.name}" यशस्वीरित्या हटवली.`);
    } catch (err: any) {
      toast.error(err.message || 'Error deleting claim');
    } finally {
      setIsDeleting(false);
    }
  };

  // Export filtered claims to Excel (all 14+ required columns with numeric values for Excel calculations)
  const handleExportClaimsToExcel = () => {
    if (filteredClaims.length === 0) {
      toast.info('कोणत्याही नोंदी उपलब्ध नाहीत.');
      return;
    }
    const dataToExport = filteredClaims.map((c, idx) => formatClaimExcelRow(c, idx));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Claims');
    XLSX.writeFile(wb, `Welfare_Claims_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // --------------------------------------------------------------------------
  // RENDER COMPONENT
  // --------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* SUCCESS TOAST BANNER */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 p-4 rounded-2xl bg-emerald-900 text-white shadow-2xl flex items-center gap-3 border border-emerald-600 animate-in slide-in-from-top duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
          <span className="text-xs font-bold">{successToast}</span>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="p-1 hover:bg-emerald-800 rounded-lg text-white/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* HEADER & TOP CONTROLS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-blue-900 text-white shadow-xs">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>Claim Management (कल्याणकारी योजना क्लेम)</span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900">
                  ERP Module
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                इमारत व इतर बांधकाम कामगार कल्याणकारी योजनांचे क्लेम अर्ज, योजना मास्टर व लिस्ट नंबर व्यवस्थापन
              </p>
            </div>
          </div>
        </div>

        {/* PRIMARY ACTION BUTTONS */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('new-claim');
              // Clear previous search and errors
              setWorkerNotFoundMessage(null);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer ${
              activeTab === 'new-claim'
                ? 'bg-blue-900 text-white shadow-md'
                : 'bg-blue-800 hover:bg-blue-900 text-white'
            }`}
          >
            <PlusCircle className="w-4 h-4 text-cyan-300" />
            <span>नवीन क्लेम नोंदणी (New Claim Entry)</span>
          </button>

          {canAccessListView && (
            <button
              type="button"
              onClick={() => setActiveTab('list-view')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'list-view'
                  ? 'bg-blue-50 text-blue-900 border-blue-400 font-black'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
              }`}
            >
              <Layers className="w-4 h-4 text-blue-700" />
              <span>यादी व्यवस्थापन (Claim List Management)</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('scheme-master')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'scheme-master'
                  ? 'bg-purple-50 text-purple-900 border-purple-400 font-black'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
              }`}
              title="Dynamic Scheme Master for Admin"
            >
              <SlidersHorizontal className="w-4 h-4 text-purple-700" />
              <span>योजना मास्टर (Scheme Master)</span>
            </button>
          )}
        </div>
      </div>

      {/* NAVIGATION TABS BAR */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('claims')}
          className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'claims'
              ? 'bg-blue-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>सर्व क्लेम यादी (Active Claims: {claims.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('new-claim')}
          className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'new-claim'
              ? 'bg-blue-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          <span>नवीन क्लेम अर्ज (New Claim Form)</span>
        </button>

        {canAccessListView && (
          <button
            type="button"
            onClick={() => setActiveTab('list-view')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'list-view'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>यादी व्यवस्थापन (Claim List Management)</span>
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('scheme-master')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'scheme-master'
                ? 'bg-purple-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>योजना मास्टर (Scheme Master: {claimSchemes.length})</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('old-claims')}
          className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'old-claims'
              ? 'bg-slate-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>जुना क्लेम डेटा (Old Claims Archive)</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: NEW CLAIM ENTRY FORM                                          */}
      {/* ==================================================================== */}
      {activeTab === 'new-claim' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-lg space-y-6 max-w-4xl mx-auto">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-900" />
                <span>Welfare Scheme Claim Entry Form (नवीन क्लेम अर्ज)</span>
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                सर्व आवश्यक फील्ड (*) मॅन्युअली तपासा व भरा. Total आपोआप मोजले जाईल.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('claims')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              ← यादीकडे परत जा
            </button>
          </div>

          {/* LAST CREATED CLAIM SUCCESS & INSTANT PRINT SLIP BANNER */}
          {lastCreatedClaim && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-green-50 border-2 border-emerald-400 text-emerald-950 space-y-3 shadow-md animate-in fade-in">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 font-black text-sm text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>क्लेम अर्ज यशस्वीरित्या जतन झाला! (फॉर्म नवीन नोंदीसाठी ऑटो-क्लिअर झाला आहे)</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {onOpenPrintSlip && (
                    <button
                      type="button"
                      onClick={() => onOpenPrintSlip('claim', lastCreatedClaim)}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>पावती प्रिंट करा (Print Slip)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLastCreatedClaim(null);
                      setSuccessToast(null);
                      handleResetClaimForm();
                    }}
                    className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <PlusCircle className="w-4 h-4 text-cyan-300" />
                    <span>पुढील क्लेम करा (Next Entry)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLastCreatedClaim(null);
                      setSuccessToast(null);
                    }}
                    className="p-2 bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                    title="सूचना बंद करा"
                  >
                    <X className="w-4 h-4" />
                    <span>बंद करा</span>
                  </button>
                </div>
              </div>
              <div className="bg-white/90 p-3 rounded-xl border border-emerald-200 text-xs flex flex-wrap gap-x-5 gap-y-1.5">
                <span><strong>कामगार नाव:</strong> {lastCreatedClaim.workerName}</span>
                <span><strong>MH नंबर:</strong> <span className="font-mono font-bold text-blue-900">{lastCreatedClaim.mhNumber}</span></span>
                <span><strong>योजना 1:</strong> {lastCreatedClaim.scheme1Name} (₹{lastCreatedClaim.scheme1Amount?.toLocaleString('en-IN')})</span>
                {lastCreatedClaim.scheme2Name && (
                  <span><strong>योजना 2:</strong> {lastCreatedClaim.scheme2Name} (₹{lastCreatedClaim.scheme2Amount?.toLocaleString('en-IN')})</span>
                )}
                <span><strong>एकूण रक्कम:</strong> <strong className="text-emerald-800 font-mono font-black text-sm">₹{(lastCreatedClaim.totalAmount || 0).toLocaleString('en-IN')}</strong></span>
                <span><strong>तपासणी दिनांक:</strong> {formatDate(lastCreatedClaim.verificationDate)}</span>
                <span><strong>तालुका:</strong> {lastCreatedClaim.taluka}</span>
                <span><strong>स्थिती:</strong> <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] border border-amber-300">{lastCreatedClaim.status}</span></span>
              </div>
            </div>
          )}

          {/* DUPLICATE CLAIM DETECTED WARNING BANNER */}
          {duplicateWarning && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 font-black text-xs text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>{duplicateWarning.message}</span>
              </div>
              {duplicateWarning.existing && (
                <div className="text-[11px] bg-white/80 p-2.5 rounded-xl border border-amber-200 flex flex-wrap gap-x-4 gap-y-1">
                  <span><strong>Status:</strong> {duplicateWarning.existing.status || 'Pending'}</span>
                  <span><strong>Claim Date:</strong> {formatDate(duplicateWarning.existing.claimDate)}</span>
                  <span><strong>Scheme:</strong> {duplicateWarning.existing.scheme1Name} {duplicateWarning.existing.scheme2Name ? `+ ${duplicateWarning.existing.scheme2Name}` : ''}</span>
                  <span><strong>Amount:</strong> ₹{(duplicateWarning.existing.totalAmount || 0).toLocaleString('en-IN')}</span>
                  <span><strong>List No:</strong> {duplicateWarning.existing.listNumber || '-'}</span>
                  <span><strong>Financial Year:</strong> {duplicateWarning.existing.financialYear || '-'}</span>
                </div>
              )}
            </div>
          )}

          {/* GENERAL SUBMISSION ERROR */}
          {formErrors.submit && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{formErrors.submit}</span>
            </div>
          )}

          <form onSubmit={handleSubmitNewClaim} className="space-y-6">
            {/* ============================================================== */}
            {/* SECTION 1: WORKER SEARCH / MANUAL CLAIM ENTRY MODE TOGGLE      */}
            {/* ============================================================== */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50/80 to-cyan-50/60 border border-blue-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-blue-800" />
                  <span>कामगार शोध व नोंदणी पद्धत (Worker Search / Manual Mode) *</span>
                </label>

                {/* MODE TOGGLE BUTTON */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode = !isManualEntry;
                      setIsManualEntry(nextMode);
                      if (nextMode) {
                        if (searchMhInput.trim() && !formMhNumber) {
                          setFormMhNumber(searchMhInput.trim().toUpperCase());
                        }
                        setWorkerNotFoundMessage(null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
                      isManualEntry
                        ? 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600'
                        : 'bg-white text-blue-900 border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    {isManualEntry ? (
                      <>
                        <Search className="w-3.5 h-3.5" />
                        <span>🔍 शोध मोड वापरा (Search Mode)</span>
                      </>
                    ) : (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>✍️ थेट मॅन्युअल नोंद करा (Manual Entry Mode)</span>
                      </>
                    )}
                  </button>

                  {isSearchingWorker && (
                    <span className="text-[11px] font-bold text-blue-700 flex items-center gap-1">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> शोधत आहे...
                    </span>
                  )}
                  {isWorkerVerified && !isManualEntry && (
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                      <span>कामगार डेटा सापडला (Worker Matched)</span>
                    </span>
                  )}
                </div>
              </div>

              {/* MANUAL MODE ACTIVE NOTICE */}
              {isManualEntry && (
                <div className="p-3 bg-amber-100/90 border border-amber-300 rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs text-amber-950 font-bold">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-600"></span>
                    </span>
                    <span>
                      मॅन्युअल नोंदणी मोड सक्रिय — ज्या कामगाराची आधी सॉफ्टवेअरमध्ये नोंद नाही, त्यांचा थेट MH नंबर, नाव व तपशील भरून क्लेम नोंदवता येईल.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsManualEntry(false)}
                    className="text-[11px] text-amber-900 hover:text-amber-950 underline cursor-pointer"
                  >
                    शोध मोडवर परत जा
                  </button>
                </div>
              )}

              {/* SEARCH INPUT BAR */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    ref={searchInputRef}
                    type="text"
                    maxLength={14}
                    value={searchMhInput}
                    onChange={(e) => handleMhChange(e.target.value, true)}
                    onBlur={handleMhBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSearchWorkerByMh();
                      }
                    }}
                    placeholder="कामगार MH नंबरने शोध घ्या e.g. MH122026104921"
                    className={`w-full px-4 py-2.5 rounded-xl bg-white border font-mono font-bold text-xs uppercase tracking-wider focus:outline-none ${
                      formErrors.mhNumber
                        ? 'border-rose-500 ring-2 ring-rose-200'
                        : 'border-blue-300 focus:border-blue-700 focus:ring-2 focus:ring-blue-100'
                    }`}
                    autoFocus
                  />
                  {searchMhInput && (
                    <button
                      type="button"
                      onClick={() => setSearchMhInput('')}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleSearchWorkerByMh()}
                  disabled={isSearchingWorker || !searchMhInput.trim()}
                  className="px-5 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Search className="w-4 h-4" />
                  <span>🔍 SEARCH</span>
                </button>
              </div>

              {formErrors.mhNumber && (
                <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.mhNumber}
                </p>
              )}

              {/* WORKER NOT FOUND ERROR DISPLAY WITH ONE-CLICK MANUAL CLAIM PROMPT */}
              {workerNotFoundMessage && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold space-y-2.5">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>कामगार सॉफ्टवेअरमध्ये सापडला नाही (Worker not found in software).</span>
                  </div>
                  <div className="pt-1 flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualEntry(true);
                        const targetMh = searchMhInput.trim().toUpperCase();
                        setFormMhNumber(targetMh);
                        setWorkerNotFoundMessage(null);
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.mhNumber;
                          return next;
                        });
                        checkDuplicateClaimWarning(targetMh, formFinancialYear, formScheme1Name, formScheme2Name);
                      }}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>✍️ या कामगाराची थेट मॅन्युअल क्लेम नोंदणी करा (Register Claim Manually for {searchMhInput.trim().toUpperCase()})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* MULTIPLE MATCHES PROTECTIVE CHOOSER */}
              {multipleMatches.length > 1 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2">
                  <div className="text-xs font-black flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    <span>या MH नंबरसाठी एकापेक्षा जास्त नोंदी आढळल्या (Choose Exact Record):</span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {multipleMatches.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => handleSelectMultipleMatch(m)}
                        className="p-2 rounded-lg bg-white border border-amber-200 hover:border-amber-400 hover:bg-amber-100/50 flex items-center justify-between text-xs cursor-pointer"
                      >
                        <div>
                          <strong className="text-slate-900">{m.workerName}</strong>
                          <span className="text-slate-500 font-mono text-[11px] ml-2">({m.mhNumber})</span>
                          <span className="text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded ml-2">
                            {m.sourceType}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-amber-800">निवडा (Select) →</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ============================================================== */}
            {/* SECTION 2: WORKER DETAILS & MANUAL VERIFICATION DATE & TALUKA  */}
            {/* ============================================================== */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <UserIcon className="w-4 h-4 text-slate-600" />
                  <span>कामगार व तपासणी तपशील (Worker, Verification & Operator Details)</span>
                </h3>
                {isWorkerVerified && (
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>कामगार डेटा मॅच झाला (Matched)</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 1. Worker Name */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    1. Worker Name (कामगाराचे पूर्ण नाव) *
                  </label>
                  <input
                    type="text"
                    value={formWorkerName}
                    onChange={(e) => {
                      setFormWorkerName(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.workerName;
                        return n;
                      });
                    }}
                    placeholder="उदा. रमेश तानाजी शिंदे (Worker Full Name)"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100 ${
                      formErrors.workerName ? 'border-rose-500 ring-2 ring-rose-200' : 'border-slate-300 focus:border-blue-600'
                    }`}
                    required
                  />
                  {formErrors.workerName && (
                    <p className="text-[10px] font-bold text-rose-600 mt-0.5">{formErrors.workerName}</p>
                  )}
                </div>

                {/* 2. MH Number */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      2. MH Number (नोंदणी क्र.) *
                    </label>
                    <span className="text-[10px] font-mono text-blue-700 font-bold">MH + 12 अंक</span>
                  </div>
                  <input
                    type="text"
                    maxLength={14}
                    value={formMhNumber}
                    onChange={(e) => handleMhChange(e.target.value, false)}
                    onBlur={handleMhBlur}
                    placeholder="उदा. MH122026104921"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono font-bold uppercase bg-white text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 ${
                      formErrors.mhNumber ? 'border-rose-500 ring-2 ring-rose-200' : 'border-slate-300'
                    }`}
                    required
                  />
                  {formErrors.mhNumber && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {formErrors.mhNumber}
                    </p>
                  )}
                </div>

                {/* PAYMENT MODE */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-1">
                    Payment Mode (पेमेंट पद्धत) *
                  </label>
                  <select
                    value={formPaymentMode}
                    onChange={(e) => {
                      setFormPaymentMode(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.paymentMode;
                        return n;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-bold text-slate-900 focus:outline-none cursor-pointer ${
                      formErrors.paymentMode
                        ? 'border-rose-500 ring-2 ring-rose-200'
                        : 'border-slate-300 focus:border-blue-600'
                    }`}
                    required
                  >
                    <option value="">-- कृपया Payment Mode निवडा --</option>
                    <option value="Online Payment">1. Online Payment (ऑनलाइन पेमेंट)</option>
                    <option value="Offline Payment">2. Offline Payment (ऑफलाइन पेमेंट)</option>
                  </select>
                  {formErrors.paymentMode && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {formErrors.paymentMode}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 3. Verification Date (MANUAL ONLY: INITIAL EMPTY) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-1 flex items-center justify-between">
                    <span>3. Verification Date (तपासणी दिनांक) *</span>
                    <span className="text-[10px] font-semibold text-rose-600">(मॅन्युअल निवड आवश्यक)</span>
                  </label>
                  <input
                    type="date"
                    value={formVerificationDate}
                    onChange={(e) => {
                      setFormVerificationDate(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.verificationDate;
                        return n;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-bold text-slate-900 focus:outline-none ${
                      formErrors.verificationDate
                        ? 'border-rose-500 ring-2 ring-rose-200'
                        : 'border-slate-300 focus:border-blue-600'
                    }`}
                    required
                  />
                  {formErrors.verificationDate && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {formErrors.verificationDate}
                    </p>
                  )}
                </div>

                {/* 4. Taluka (MANUAL ONLY: INITIAL EMPTY) */}
                <div>
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <label className="block text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                      <span>4. Taluka (तालुका) *</span>
                      <span className="text-[10px] font-semibold text-rose-600">(मॅन्युअल निवड)</span>
                    </label>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsManageTalukasOpen(true)}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer transition-colors px-1.5 py-0.5 rounded hover:bg-blue-50 shrink-0"
                        title="तालुके व्यवस्थापित करा (Manage Verification Talukas)"
                      >
                        <Settings className="w-3 h-3 text-blue-600" />
                        <span>Manage</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={formTaluka}
                    onChange={(e) => {
                      setFormTaluka(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.taluka;
                        return n;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-bold text-slate-900 focus:outline-none cursor-pointer ${
                      formErrors.taluka
                        ? 'border-rose-500 ring-2 ring-rose-200'
                        : 'border-slate-300 focus:border-blue-600'
                    }`}
                    required
                  >
                    <option value="">-- Select Taluka --</option>
                    {buildTalukaOptionsWithValue(talukaNames, formTaluka).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {formErrors.taluka && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {formErrors.taluka}
                    </p>
                  )}
                </div>
              </div>

              {/* Mobile, Alt Mobile, From Source & Form Filler */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                {/* Mobile Number */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Mobile Number (कामगार मोबाईल)
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={formMobileNumber}
                    onChange={(e) => setFormMobileNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="10 अंकी मोबाईल"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                  />
                </div>

                {/* 11. Alternate Mobile Number (Mandatory) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-1">
                    11. Alternate Mobile Number *
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={formAltMobileNumber}
                    onChange={(e) => {
                      setFormAltMobileNumber(e.target.value.replace(/\D/g, ''));
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.alternateMobileNumber;
                        return n;
                      });
                    }}
                    placeholder="10 अंकी पर्यायी नंबर"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-mono font-bold text-slate-900 ${
                      formErrors.alternateMobileNumber
                        ? 'border-rose-500 ring-2 ring-rose-200'
                        : 'border-slate-300 focus:border-blue-600'
                    }`}
                    required
                  />
                  {formErrors.alternateMobileNumber && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1">
                      {formErrors.alternateMobileNumber}
                    </p>
                  )}
                </div>

                {/* 10. From (Mandatory / Auto-Assigned) */}
                <div>
                  <FromSourceSelect
                    id="claim-fromSource"
                    name="fromSource"
                    label="From (माध्यम / स्त्रोत) *"
                    value={formFromSource}
                    onChange={(val) => {
                      setFormFromSource(val);
                      if (formErrors.fromSource) {
                        setFormErrors((prev) => {
                          const n = { ...prev };
                          delete n.fromSource;
                          return n;
                        });
                      }
                    }}
                    placeholder="Enter From"
                    required
                    error={formErrors.fromSource}
                    currentUser={currentUser}
                    moduleType="claim"
                  />
                </div>

                {/* Form Filler (ऑपरेटरचे नाव) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[11px] font-bold text-slate-800">
                      Form Filler (ऑपरेटर) *
                    </label>
                    <span className="text-[10px] text-blue-700 font-bold">
                      {isAdmin ? 'Admin Dropdown' : 'Auto Fill'}
                    </span>
                  </div>
                  {isAdmin ? (
                    <div className="space-y-1.5">
                      <select
                        value={isCustomOperator ? '__custom__' : (formOperatorName || currentUser?.name || '')}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setIsCustomOperator(true);
                            setFormOperatorName('');
                          } else {
                            setIsCustomOperator(false);
                            setFormOperatorName(e.target.value);
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-900 focus:border-blue-600"
                      >
                        <option value="">-- ऑपरेटर निवडा --</option>
                        {operatorOptions.map((op) => (
                          <option key={op} value={op}>
                            {op}
                          </option>
                        ))}
                        <option value="__custom__">➕ नवीन नाव टाईप करा</option>
                      </select>
                      {isCustomOperator && (
                        <input
                          type="text"
                          value={formOperatorName}
                          onChange={(e) => setFormOperatorName(e.target.value)}
                          placeholder="ऑपरेटरचे नाव..."
                          className="w-full px-3.5 py-2 rounded-xl bg-blue-50/50 border border-blue-400 text-xs font-bold text-blue-900 focus:border-blue-600"
                          autoFocus
                          required
                        />
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={formOperatorName || currentUser?.name || 'Operator'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-300 text-xs font-bold text-slate-800 cursor-not-allowed"
                      readOnly
                    />
                  )}
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 3: SCHEME 1 & SCHEME 2 (SCHEME 2 IS OPTIONAL)          */}
            {/* ============================================================== */}
            <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  <span>योजना निवड व रक्कम (Schemes & Default Amounts from Master)</span>
                </h3>
                {activeSchemes.length === 0 && (
                  <span className="text-[11px] text-amber-700 font-bold bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                    योजना मास्टर रिकामे आहे. Admin ने योजना जोडाव्यात.
                  </span>
                )}
              </div>

              {/* SCHEME 1 & AMOUNT 1 (MANDATORY) + CLASS / YEAR 1 */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-blue-950 mb-1">
                      5. Scheme 1 (प्रमुख योजना 1) *
                    </label>
                    <select
                      value={formScheme1Name}
                      onChange={(e) => handleScheme1Select(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs font-bold text-slate-900 cursor-pointer ${
                        formErrors.scheme1Name ? 'border-rose-500 ring-2 ring-rose-200' : 'border-slate-300'
                      }`}
                      required
                    >
                      <option value="">[ Select Scheme ▼ ]</option>
                      {activeSchemes.map((s) => (
                        <option key={s.id} value={s.schemeName}>
                          {s.schemeName} → ₹{s.defaultAmount.toLocaleString('en-IN')}
                        </option>
                      ))}
                    </select>
                    {formErrors.scheme1Name && (
                      <p className="text-[10px] font-bold text-rose-600 mt-1">{formErrors.scheme1Name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">
                      6. Claim Amount 1 (रक्कम ₹) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={formClaimAmount1}
                        onChange={(e) => setFormClaimAmount1(e.target.value)}
                        placeholder="0"
                        className={`w-full pl-7 pr-3 py-2.5 rounded-xl bg-white border text-xs font-mono font-bold text-slate-900 ${
                          formErrors.claimAmount1 ? 'border-rose-500 ring-2 ring-rose-200' : 'border-slate-300'
                        }`}
                        required
                      />
                    </div>
                    {formErrors.claimAmount1 && (
                      <p className="text-[10px] font-bold text-rose-600 mt-1">{formErrors.claimAmount1}</p>
                    )}
                  </div>
                </div>

                {/* Class / Year 1 (Enabled only when Scheme 1 is selected) */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-800">
                      Class / Year 1 (वर्ग / वर्ष 1) {formScheme1Name ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">(Scheme 1 निवडल्यावर सक्रिय होईल)</span>}
                    </label>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsClassYearModalOpen(true)}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Settings className="w-3 h-3" />
                        <span>Manage Class / Year</span>
                      </button>
                    )}
                  </div>
                  <select
                    value={formClassYear}
                    disabled={!formScheme1Name}
                    onChange={(e) => {
                      setFormClassYear(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.classYear;
                        return n;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none ${
                      !formScheme1Name
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : formErrors.classYear
                        ? 'bg-white border-rose-500 ring-2 ring-rose-200 cursor-pointer'
                        : 'bg-white border-slate-300 focus:border-blue-600 cursor-pointer'
                    }`}
                  >
                    {!formScheme1Name ? (
                      <option value="">-- आधी Scheme 1 निवडा (Select Scheme 1 First) --</option>
                    ) : (
                      <option value="">-- कृपया Class / Year 1 निवडा (Select Class / Year 1) --</option>
                    )}
                    {classYearOptions.map((opt) => (
                      <option key={opt.id} value={opt.name}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.classYear && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {formErrors.classYear}
                    </p>
                  )}
                </div>
              </div>

              {/* SCHEME 2 & AMOUNT 2 (OPTIONAL) + CLASS / YEAR 2 */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-blue-950 mb-1 flex items-center justify-between">
                      <span>7. Scheme 2 (दुसरी योजना 2)</span>
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">(ऐच्छिक - Optional)</span>
                    </label>
                    <select
                      value={formScheme2Name}
                      onChange={(e) => handleScheme2Select(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      <option value="">-- कोणतीही नाही (None / No Second Scheme) --</option>
                      {activeSchemes.map((s) => (
                        <option key={s.id} value={s.schemeName}>
                          {s.schemeName} → ₹{s.defaultAmount.toLocaleString('en-IN')}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">
                      8. Claim Amount 2 (रक्कम ₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        disabled={!formScheme2Name.trim()}
                        value={formClaimAmount2}
                        onChange={(e) => setFormClaimAmount2(e.target.value)}
                        placeholder="0"
                        className={`w-full pl-7 pr-3 py-2.5 rounded-xl border text-xs font-mono font-bold ${
                          !formScheme2Name.trim()
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Class / Year 2 (Enabled only when Scheme 2 is selected) */}
                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-[11px] font-bold text-slate-800 mb-1">
                    Class / Year 2 (वर्ग / वर्ष 2) {formScheme2Name ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">(Scheme 2 निवडल्यावर सक्रिय होईल)</span>}
                  </label>
                  <select
                    value={formClassYear2}
                    disabled={!formScheme2Name.trim()}
                    onChange={(e) => {
                      setFormClassYear2(e.target.value);
                      setFormErrors((prev) => {
                        const n = { ...prev };
                        delete n.classYear2;
                        return n;
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none ${
                      !formScheme2Name.trim()
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : formErrors.classYear2
                        ? 'bg-white border-rose-500 ring-2 ring-rose-200 cursor-pointer'
                        : 'bg-white border-slate-300 focus:border-blue-600 cursor-pointer'
                    }`}
                  >
                    {!formScheme2Name.trim() ? (
                      <option value="">-- आधी Scheme 2 निवडा (Select Scheme 2 First) --</option>
                    ) : (
                      <option value="">-- कृपया Class / Year 2 निवडा (Select Class / Year 2) --</option>
                    )}
                    {classYearOptions.map((opt) => (
                      <option key={opt.id} value={opt.name}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.classYear2 && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {formErrors.classYear2}
                    </p>
                  )}
                </div>
              </div>

              {/* 9. TOTAL AUTO-CALCULATION DISPLAY */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white flex items-center justify-between shadow-md">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider block opacity-90">
                    9. Total Claim Amount (एकूण क्लेम रक्कम - Auto Calculated)
                  </span>
                  <p className="text-[11px] opacity-80 font-medium">
                    Formula: Scheme 1 (₹{parsedAmount1.toLocaleString('en-IN')}) {formScheme2Name ? `+ Scheme 2 (₹${parsedAmount2.toLocaleString('en-IN')})` : ''}
                  </p>
                </div>
                <div className="text-2xl font-black font-mono">
                  ₹{formTotalAmount.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SECTION 4: DATES, LIST NUMBER, FY & REMARKS                   */}
            {/* ============================================================== */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-slate-600" />
                <span>कार्यालयीन व यादी तपशील (List, Date & Remarks)</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 13. Claim Date (Default today) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-1">
                    13. Claim Date (अर्ज नोंदणी दिनांक) *
                  </label>
                  <input
                    type="date"
                    value={formClaimDate}
                    onChange={(e) => setFormClaimDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-900"
                    required
                  />
                </div>

                {/* 14. Financial Year */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-800 mb-1">
                    14. Financial Year (आर्थिक वर्ष) *
                  </label>
                  <input
                    type="text"
                    value={formFinancialYear}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormFinancialYear(val);
                      checkDuplicateClaimWarning(formMhNumber, val, formScheme1Name, formScheme2Name);
                    }}
                    placeholder="e.g. 2025-26"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono font-bold text-blue-900"
                    required
                  />
                  {formErrors.financialYear && (
                    <p className="text-[10px] font-bold text-rose-600 mt-1">{formErrors.financialYear}</p>
                  )}
                </div>

                {/* Notice: Status is Pending until Approved */}
                <div className="sm:col-span-2 p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">नोंद:</span> नवीन क्लेम अर्ज सुरुवातीला <strong className="font-bold text-amber-950">"प्रलंबित (Pending)"</strong> म्हणून नोंदवला जाईल.
                    {isAdmin ? (
                      <span> शासकीय मंजुरी आल्यावर यादीमधून Admin कडून <strong className="font-bold text-emerald-800">"मंजूर करा (Approve)"</strong> वर क्लिक केल्यावरच <strong className="font-bold text-blue-900">शासकीय यादी क्रमांक (List Number)</strong> पर्याय उपलब्ध होईल.</span>
                    ) : (
                      <span> कार्यालयीन मंजुरी व शासकीय प्रक्रियेनंतर अर्जाची पुढील स्थिती Admin कडून अद्ययावत केली जाईल.</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 12. Remarks (Mandatory) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-800 mb-1">
                  12. Remarks (शेरा / टिप्पणी) *
                </label>
                <textarea
                  rows={2}
                  value={formRemarks}
                  onChange={(e) => {
                    setFormRemarks(e.target.value);
                    setFormErrors((prev) => {
                      const n = { ...prev };
                      delete n.remarks;
                      return n;
                    });
                  }}
                  placeholder="उदा. कागदपत्रे तपासली, योजना अर्ज जोडले."
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-xs text-slate-900 ${
                    formErrors.remarks ? 'border-rose-500 ring-2 ring-rose-200' : 'border-slate-300'
                  }`}
                  required
                />
                {formErrors.remarks && (
                  <p className="text-[10px] font-bold text-rose-600 mt-1">{formErrors.remarks}</p>
                )}
              </div>
            </div>

            {/* SUBMIT BUTTON WITH DOUBLE SUBMIT PROTECTION & MANUAL RESET */}
            <div className="pt-2 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('claims')}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 cursor-pointer"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="button"
                  onClick={handleResetClaimForm}
                  className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-300 cursor-pointer flex items-center gap-1.5"
                  title="सर्व फॉर्म रिकामे करा"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>फॉर्म क्लिअर करा (Clear Form)</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmittingClaim || !formMhNumber.trim() || !formWorkerName.trim() || Boolean(duplicateWarning)}
                className="px-7 py-3 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-900/20 transition flex items-center gap-2 cursor-pointer"
              >
                {isSubmittingClaim ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-cyan-300" />
                    <span>जतन होत आहे (Saving...)...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>क्लेम अर्ज सबमिट करा (Submit Claim)</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* ============================================================== */}
          {/* WORKER PREVIOUS CLAIM HISTORY TABLE (DISPLAYED BELOW FORM)     */}
          {/* ============================================================== */}
          {(isWorkerVerified || (isManualEntry && formMhNumber.trim().length > 0)) && (
            <div className="mt-8 border-t border-slate-200 pt-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-4 h-4 text-blue-800" />
                  <span>
                    कामगाराचा मागील क्लेम इतिहास (Previous Claim History for {formMhNumber || searchMhInput})
                  </span>
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                  एकूण {displayedWorkerHistory.length} नोंदी
                </span>
              </div>

              {displayedWorkerHistory.some(
                (h) =>
                  (h.status || '').toLowerCase() === 'rejected' ||
                  (h.scheme1Status || '').toLowerCase() === 'rejected' ||
                  (h.scheme2Status || '').toLowerCase() === 'rejected'
              ) && (
                <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200 text-[11px] text-blue-900 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>
                    मागील Rejected क्लेम किंवा Rejected योजना पुन्हा नव्याने नोंदवता येतील (Allowed for Re-Entry). आधीचे Rejected रेकॉर्ड्स इतिहासात सुरक्षित राहतील; Approved / Pending योजना पुन्हा नोंदवता येणार नाहीत.
                  </span>
                </div>
              )}

              {displayedWorkerHistory.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                  या कामगाराचा कोणताही मागील क्लेम आढळला नाही. हा पहिला अर्ज आहे.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Claim ID</th>
                        <th className="py-2.5 px-3">Claim Date</th>
                        <th className="py-2.5 px-3">Ver. Date</th>
                        <th className="py-2.5 px-3">FY</th>
                        <th className="py-2.5 px-3">Taluka</th>
                        <th className="py-2.5 px-3">Scheme 1</th>
                        <th className="py-2.5 px-3">Amount 1</th>
                        <th className="py-2.5 px-3">Scheme 2</th>
                        <th className="py-2.5 px-3">Amount 2</th>
                        <th className="py-2.5 px-3 font-bold text-emerald-800">Approved</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">List No</th>
                        <th className="py-2.5 px-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {displayedWorkerHistory.map((h, i) => {
                        const fin = getClaimFinancials(h);
                        const stLower = (h.status || 'Pending').toLowerCase();
                        return (
                          <tr key={h.id || i} className={stLower === 'rejected' ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50'}>
                            <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">{i + 1}</td>
                            <td className="py-2 px-3 font-mono text-[11px] font-bold text-slate-700">{h.id}</td>
                            <td className="py-2 px-3 font-semibold text-slate-800">{formatDate(h.claimDate)}</td>
                            <td className="py-2 px-3 text-slate-600">{formatDate(h.verificationDate) || '-'}</td>
                            <td className="py-2 px-3 font-mono font-bold text-blue-900">{h.financialYear || '-'}</td>
                            <td className="py-2 px-3 text-slate-700">{h.taluka || '-'}</td>
                            <td className="py-2 px-3 font-medium text-slate-800">
                              <div>{h.scheme1Name}</div>
                              {h.scheme1Status && (
                                <span className={`inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                  h.scheme1Status === 'Approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : h.scheme1Status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {h.scheme1Status}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono">₹{h.scheme1Amount?.toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-slate-600">
                              <div>{h.scheme2Name || '-'}</div>
                              {h.scheme2Name && h.scheme2Status && (
                                <span className={`inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                  h.scheme2Status === 'Approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : h.scheme2Status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {h.scheme2Status}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono">{h.scheme2Amount ? `₹${h.scheme2Amount.toLocaleString('en-IN')}` : '-'}</td>
                            <td className="py-2 px-3 font-mono font-bold text-emerald-700">
                              {stLower === 'approved' || stLower === 'disbursed'
                                ? `₹${fin.totalApprovedAmount.toLocaleString('en-IN')}`
                                : stLower === 'rejected'
                                ? '₹0'
                                : `₹${(h.totalAmount || 0).toLocaleString('en-IN')} (Pending)`}
                            </td>
                            <td className="py-2 px-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                stLower === 'approved' || stLower === 'disbursed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : stLower === 'rejected'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                {h.status || 'Pending'}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-800">{h.listNumber || '-'}</td>
                            <td className="py-2 px-3 text-[11px] text-slate-600 max-w-[180px] truncate" title={h.remarks || ''}>
                              {h.remarks || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: SCHEME MASTER MANAGEMENT (DYNAMIC SCHEME MASTER)             */}
      {/* ==================================================================== */}
      {activeTab === 'scheme-master' && isAdmin && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-lg space-y-6 max-w-4xl mx-auto">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-purple-700" />
                <span>Dynamic Scheme Master (कल्याणकारी योजना मास्टर व्यवस्थापन)</span>
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                नवीन क्लेम अर्जांसाठी योजना व डीफॉल्ट रक्कम व्यवस्थापित करा. जुन्या क्लेमची मूळ रक्कम सुरक्षित राहते.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('claims')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              ← क्लेम यादीकडे जा
            </button>
          </div>

          {/* ADD NEW SCHEME FORM */}
          <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3">
            <h3 className="text-xs font-black text-purple-950 uppercase tracking-wider flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-purple-700" />
              <span>नवीन योजना जोडा (Add New Scheme)</span>
            </h3>

            <form onSubmit={handleAddScheme} className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Scheme Name (योजनेचे नाव) *
                </label>
                <input
                  type="text"
                  value={newSchemeName}
                  onChange={(e) => setNewSchemeName(e.target.value)}
                  placeholder="उदा. E01 किंवा विवाह सहाय्य योजना"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-purple-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-200"
                  required
                />
              </div>

              <div className="w-full sm:w-48">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Default Claim Amount (रक्कम ₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={newSchemeDefaultAmount}
                    onChange={(e) => setNewSchemeDefaultAmount(e.target.value)}
                    placeholder="5000"
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-white border border-purple-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-200"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAddingScheme || !newSchemeName.trim()}
                className="w-full sm:w-auto px-5 py-2.5 bg-purple-900 hover:bg-purple-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {isAddingScheme ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>+ ADD SCHEME</span>
              </button>
            </form>
          </div>

          {/* SAVED SCHEMES TABLE */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                उपलब्ध योजना यादी (Saved Schemes List: {claimSchemes.length})
              </h3>
              <button
                type="button"
                onClick={loadSchemes}
                className="text-xs text-purple-700 font-bold hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> रीफ्रेश करा
              </button>
            </div>

            {claimSchemes.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <SlidersHorizontal className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600">अद्याप कोणतीही योजना जोडलेली नाही.</p>
                <p className="text-[11px] text-slate-400">वरील फॉर्ममधून Admin ने योजना जोडाव्यात (e.g. E01 → ₹5000).</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4 min-w-[200px]">Scheme Name (योजना)</th>
                      <th className="py-3 px-4 min-w-[150px]">Default Amount (डीफॉल्ट रक्कम)</th>
                      <th className="py-3 px-4 min-w-[120px]">Status (स्थिती)</th>
                      <th className="py-3 px-4 text-right min-w-[160px]">Actions (कारवाई)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white font-medium">
                    {claimSchemes.map((s, idx) => (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{s.schemeName}</td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700 text-sm">
                          ₹{s.defaultAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              s.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-300'
                            }`}
                          >
                            {s.isActive ? 'Active (सक्रिय)' : 'Deactivated (निष्क्रिय)'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingScheme(s);
                                setEditSchemeName(s.schemeName);
                                setEditSchemeAmount(String(s.defaultAmount));
                                setEditSchemeError(null);
                              }}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSchemeStatus(s)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition border ${
                                s.isActive
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {s.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteScheme(s)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Delete or Deactivate"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SECTION 2: CLAIM LIST MANAGEMENT (AUTOMATIC LIST CREATION & TRACKING) */}
      {/* ==================================================================== */}
      {activeTab === 'list-view' && canAccessListView && (
        <ClaimListManagementSection
          claims={claims}
          onOpenPrintSlip={onOpenPrintSlip}
          onRefreshClaims={onRefreshClaims}
          currentUser={currentUser}
        />
      )}

      {/* ==================================================================== */}
      {/* TAB 4: OLD CLAIMS ARCHIVE MANAGER (INTEGRATED & PRESERVED)          */}
      {/* ==================================================================== */}
      {activeTab === 'old-claims' && (
        <OldClaimsManager currentUser={currentUser} />
      )}

      {/* ==================================================================== */}
      {/* TAB 5: ACTIVE CLAIMS LIST (TABLE NO CLAIM STATUS COLUMN)              */}
      {/* ==================================================================== */}
      {activeTab === 'claims' && (
        <div className="space-y-4">
          {/* SUMMARY METRIC CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Total Claims (एकूण क्लेम)
                </span>
                <span className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
                  {summaryMetrics.totalCount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
                <FileText className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Total Amount (एकूण रक्कम)
                </span>
                <span className="text-xl sm:text-2xl font-black text-emerald-700 font-mono">
                  ₹{summaryMetrics.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  This Month Claims (चालू महिना)
                </span>
                <span className="text-xl sm:text-2xl font-black text-blue-900 font-mono">
                  {summaryMetrics.thisMonthCount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700">
                <Calendar className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  This Month Amount (चालू महिना रक्कम)
                </span>
                <span className="text-xl sm:text-2xl font-black text-purple-800 font-mono">
                  ₹{summaryMetrics.thisMonthAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50 text-purple-700">
                <Sparkles className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* QUICK FILTER BAR (STATUS & DATE RANGE FOR HIGH VOLUME CLAIMS) */}
          {/* ============================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            {/* Header: Quick Filter Bar Title & Live Results Stats */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-900 flex items-center justify-center shrink-0">
                  <Filter className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Quick Filter Bar (द्रुत फिल्टर पट्टी)</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                      High Volume
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    स्थिती (Status) व तारीख (Date Range) नुसार जलद शोध घ्या व व्यवस्थापन करा.
                  </p>
                </div>
              </div>

              {/* Matching Count & Amount Badge */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                  <span>
                    सापडले: <strong className="font-mono font-black text-blue-900">{filteredClaims.length}</strong> / {claims.length} क्लेम
                  </span>
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-mono">
                  एकूण: ₹{summaryMetrics.totalAmount.toLocaleString('en-IN')}
                </span>
                {isAnyFilterActive && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                    title="सर्व फिल्टर रीसेट करा"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>रीसेट (Clear All)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Filter Section 1: STATUS FILTER BUTTONS */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider shrink-0 min-w-[70px]">
                स्थिती (Status):
              </span>
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('All');
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'All'
                      ? 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-400'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>सर्व (All: {claims.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('Pending');
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'Pending'
                      ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-300'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>⏳ प्रलंबित (Pending: {pendingCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('Approved');
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'Approved'
                      ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>✓ मंजूर (Approved: {approvedCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('Rejected');
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === 'Rejected'
                      ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-300'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>✕ नामंजूर (Rejected: {rejectedCount})</span>
                </button>
              </div>
            </div>

            {/* Quick Filter Section 2: DATE RANGE FILTER WITH PRESETS */}
            <div className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-r from-blue-50/70 to-indigo-50/50 border border-blue-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              {/* Date Inputs */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 font-bold text-blue-950">
                  <Calendar className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>तारीख (Date Range):</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-[11px] font-bold text-slate-600">पासून:</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-2.5 py-1.5 bg-white border border-blue-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 shadow-2xs"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-[11px] font-bold text-slate-600">पर्यंत:</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-2.5 py-1.5 bg-white border border-blue-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 shadow-2xs"
                  />
                </div>

                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => handleApplyDatePreset('clear')}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg border border-transparent hover:border-rose-200 transition"
                    title="तारीख फिल्टर क्लिअर करा"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-blue-900/70 uppercase tracking-wider mr-1">
                  द्रुत निवड:
                </span>
                <button
                  type="button"
                  onClick={() => handleApplyDatePreset('today')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition border cursor-pointer ${
                    fromDate === new Date().toISOString().split('T')[0] && toDate === new Date().toISOString().split('T')[0]
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-white hover:bg-blue-100 text-blue-950 border-blue-200'
                  }`}
                >
                  आज (Today)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyDatePreset('last7')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-blue-100 text-blue-950 border border-blue-200 transition cursor-pointer"
                >
                  गेले ७ दिवस
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyDatePreset('thisMonth')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-blue-100 text-blue-950 border border-blue-200 transition cursor-pointer"
                >
                  चालू महिना
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyDatePreset('thisFY')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-blue-100 text-blue-950 border border-blue-200 transition cursor-pointer"
                >
                  चालू वर्ष (FY)
                </button>
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => handleApplyDatePreset('clear')}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                  >
                    तारीख हटवा
                  </button>
                )}
              </div>
            </div>

            {/* Quick Filter Section 3: SEARCH BAR & ACTION TOOLBAR */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
              {/* Universal Search Bar */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={isAdmin ? "शोधा: कामगाराचे नाव, MH नंबर, मोबाईल किंवा लिस्ट नंबर..." : "शोधा: कामगाराचे नाव, MH नंबर, किंवा मोबाईल..."}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-700"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setCurrentPage(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* ACTION TOOLBAR: EXPORT / BULK APPROVE / BULK DELETE */}
              <div className="flex items-center gap-2">
                {selectedIds.size > 0 && (
                  <>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsBulkApproveModalOpen(true);
                          setBulkApproveListNumber('');
                          setBulkApproveRemarks('');
                          setBulkApproveError(null);
                        }}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                        title="निवडलेले सर्व क्लेम एकाच यादीमध्ये मंजूर करा"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>मंजूर करा ({selectedIds.size})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setBulkDeleteModal({
                          isOpen: true,
                          ids: Array.from(selectedIds),
                          count: selectedIds.size,
                        })
                      }
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>हटवा ({selectedIds.size})</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleExportClaimsToExcel}
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="Export filtered claims to Excel"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel Export</span>
                </button>
              </div>
            </div>

            {/* Quick Filter Section 4: ADVANCED DROPDOWNS BAR */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-1 text-xs">
              {/* Taluka filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">तालुका (Taluka):</label>
                <select
                  value={talukaFilter}
                  onChange={(e) => {
                    setTalukaFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="">सर्व तालुके (All)</option>
                  {availableTalukas.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Financial Year filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">आर्थिक वर्ष (FY):</label>
                <select
                  value={financialYearFilter}
                  onChange={(e) => {
                    setFinancialYearFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="All">सर्व आर्थिक वर्षे (All FY)</option>
                  {financialYearOptions.map((fy) => (
                    <option key={fy} value={fy}>
                      {fy}
                    </option>
                  ))}
                </select>
              </div>

              {/* Scheme filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">योजना (Scheme):</label>
                <select
                  value={schemeFilter}
                  onChange={(e) => {
                    setSchemeFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="All">सर्व योजना (All Schemes)</option>
                  {claimSchemes.map((s) => (
                    <option key={s.id} value={s.schemeName}>
                      {s.schemeName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Class / Year filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Class / Year:</label>
                <select
                  value={classYearFilter}
                  onChange={(e) => {
                    setClassYearFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="">सर्व Class / Year (All)</option>
                  {classYearOptions.map((opt) => (
                    <option key={opt.id} value={opt.name}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Mode filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Payment Mode:</label>
                <select
                  value={paymentModeFilter}
                  onChange={(e) => {
                    setPaymentModeFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value="">सर्व Payment Mode (All)</option>
                  <option value="Online Payment">Online Payment</option>
                  <option value="Offline Payment">Offline Payment</option>
                </select>
              </div>

              {/* List Number filter (Admin Only) */}
              {isAdmin && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">लिस्ट क्र. (List No):</label>
                  <input
                    type="text"
                    value={listNumberFilter}
                    onChange={(e) => {
                      setListNumberFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="उदा. 578"
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                  />
                </div>
              )}

              {/* Clear filters button */}
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold transition text-center cursor-pointer flex items-center justify-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>फिल्टर क्लिअर करा</span>
                </button>
              </div>
            </div>

            {/* Quick Filter Section 5: ACTIVE FILTER CHIPS (HIGH-VOLUME FEEDBACK) */}
            {isAnyFilterActive && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                  सक्रिय फिल्टर्स:
                </span>

                {statusFilter !== 'All' && (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    statusFilter === 'Pending'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : statusFilter === 'Approved'
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      : 'bg-rose-100 text-rose-900 border-rose-300'
                  }`}>
                    <span>स्थिती: {statusFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('All');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {(fromDate || toDate) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[11px] font-bold border border-blue-300">
                    <Calendar className="w-3 h-3 text-blue-700" />
                    <span>
                      {fromDate ? formatDate(fromDate) : 'आरंभ'} ते {toDate ? formatDate(toDate) : 'आज'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyDatePreset('clear')}
                      className="hover:text-rose-700 cursor-pointer ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {talukaFilter && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold border border-slate-300">
                    <span>तालुका: {talukaFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTalukaFilter('');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {financialYearFilter !== 'All' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold border border-slate-300">
                    <span>FY: {financialYearFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setFinancialYearFilter('All');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {schemeFilter !== 'All' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold border border-slate-300">
                    <span>योजना: {schemeFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSchemeFilter('All');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {classYearFilter && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-900 text-[11px] font-bold border border-blue-200">
                    <span>Class/Year: {classYearFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setClassYearFilter('');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {paymentModeFilter && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-900 text-[11px] font-bold border border-purple-200">
                    <span>Payment: {paymentModeFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModeFilter('');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {listNumberFilter.trim() && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-[11px] font-bold border border-blue-300">
                    <span>यादी क्र: {listNumberFilter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setListNumberFilter('');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {searchTerm.trim() && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold border border-slate-300">
                    <span>शोध: "{searchTerm}"</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="text-[11px] text-rose-600 hover:text-rose-800 underline font-bold ml-1 cursor-pointer"
                >
                  सर्व क्लिअर करा
                </button>
              </div>
            )}
          </div>

          {/* ================================================================ */}
          {/* CLAIMS TABLE (REQUIREMENT 36: NO CLAIM STATUS COLUMN)            */}
          {/* ================================================================ */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <TableSlideControls
              onSlideLeft={() => {
                if (claimTableRef.current) {
                  claimTableRef.current.scrollBy({ left: -300, behavior: 'smooth' });
                }
              }}
              onSlideRight={() => {
                if (claimTableRef.current) {
                  claimTableRef.current.scrollBy({ left: 300, behavior: 'smooth' });
                }
              }}
              title="↔ Slide Table / माहिती सरकवा"
            />

            <div ref={claimTableRef} className="overflow-x-auto scroll-smooth">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-3 w-10 text-center">
                      <div className="flex items-center justify-center">
                        <UiverseCheckbox
                          size={18}
                          checked={isAllCurrentPageSelected}
                          onChange={toggleSelectCurrentPage}
                          title={isAllCurrentPageSelected ? 'Deselect All' : 'Select All'}
                          id="claim-header-select-all"
                        />
                      </div>
                    </th>
                    <th className="py-3 px-3 w-12 text-center">Sr.</th>
                    <th className="py-3 px-4 min-w-[180px]">Worker Name</th>
                    <th className="py-3 px-4 min-w-[150px]">MH Number</th>
                    <th className="py-3 px-4 min-w-[120px]">Verification Date</th>
                    <th className="py-3 px-4 min-w-[110px]">Taluka</th>
                    <th className="py-3 px-4 min-w-[130px]">Class / Year</th>
                    <th className="py-3 px-4 min-w-[130px]">Payment Mode</th>
                    <th className="py-3 px-4 min-w-[150px]">Scheme 1</th>
                    <th className="py-3 px-4 min-w-[110px]">Amount 1</th>
                    <th className="py-3 px-4 min-w-[150px]">Scheme 2</th>
                    <th className="py-3 px-4 min-w-[110px]">Amount 2</th>
                    <th className="py-3 px-4 min-w-[120px] font-black text-emerald-800">Total</th>
                    <th className="py-3 px-4 min-w-[95px]">Financial Year</th>
                    <th className="py-3 px-4 min-w-[130px]">Status (स्थिती)</th>
                    {isAdmin && <th className="py-3 px-4 min-w-[110px]">List Number</th>}
                    <th className="py-3 px-4 min-w-[120px]">FROM</th>
                    <th className="py-3 px-4 min-w-[110px]">Claim Date</th>
                    <th className="py-3 px-4 min-w-[120px]">Created By</th>
                    <th className="py-3 px-4 text-right min-w-[180px]">Actions (कृती)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredClaims.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 20 : 19} className="text-center py-12 text-slate-400">
                        <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                        <p className="font-semibold text-sm">कोणतेही क्लेम रेकॉर्ड आढळले नाहीत.</p>
                        <p className="text-xs">No welfare claim records found matching criteria.</p>
                      </td>
                    </tr>
                  ) : (
                    paginatedClaims.map((claim, idx) => {
                      const absoluteIndex =
                        pageSize === -1 ? idx + 1 : (currentPage - 1) * pageSize + idx + 1;
                      const fy = claim.financialYear || getFinancialYearFromDate(claim.claimDate);

                      return (
                        <tr
                          key={claim.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            selectedIds.has(claim.id) ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          {/* Checkbox */}
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center justify-center">
                              <UiverseCheckbox
                                size={18}
                                checked={selectedIds.has(claim.id)}
                                onChange={() => toggleSelectId(claim.id)}
                                id={`claim-row-${claim.id}`}
                              />
                            </div>
                          </td>

                          {/* Sr */}
                          <td className="py-3 px-3 text-center font-mono text-slate-400">{absoluteIndex}</td>

                          {/* Worker Name */}
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{claim.workerName}</div>
                            {claim.mobileNumber && (
                              <div className="text-[10px] text-slate-500 font-mono">
                                📱 {claim.mobileNumber}
                                {claim.alternateMobileNumber ? ` / ${claim.alternateMobileNumber}` : ''}
                              </div>
                            )}
                          </td>

                          {/* MH Number with copy button */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono font-bold text-blue-900">
                              <span>{claim.mhNumber}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyMh(claim.mhNumber);
                                }}
                                className={`p-1 rounded border transition cursor-pointer ${
                                  copiedMh === claim.mhNumber
                                    ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                    : 'bg-slate-50 hover:bg-blue-50 text-slate-400 hover:text-blue-700 border-slate-200'
                                }`}
                                title="Copy MH Number"
                              >
                                {copiedMh === claim.mhNumber ? (
                                  <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* Verification Date */}
                          <td className="py-3 px-4 text-slate-700">
                            {formatDate(claim.verificationDate) || (
                              <span className="text-slate-400 italic">-</span>
                            )}
                          </td>

                          {/* Taluka */}
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            {claim.taluka || '-'}
                          </td>

                          {/* Class / Year */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              {claim.classYear && (
                                <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 font-bold text-[11px] inline-block">
                                  {claim.classYear}
                                </span>
                              )}
                              {claim.classYear2 && (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-[11px] inline-block">
                                  {claim.classYear2}
                                </span>
                              )}
                              {!claim.classYear && !claim.classYear2 && (
                                <span className="text-slate-400 italic text-[11px]">-</span>
                              )}
                            </div>
                          </td>

                          {/* Payment Mode */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {claim.paymentMode === 'Online Payment' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
                                Online Payment
                              </span>
                            ) : claim.paymentMode === 'Offline Payment' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                                Offline Payment
                              </span>
                            ) : claim.paymentMode ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">
                                {claim.paymentMode}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">-</span>
                            )}
                          </td>

                          {/* Scheme 1 */}
                          <td className="py-3 px-4">
                            {(() => {
                              const fin = getClaimFinancials(claim);
                              return (
                                <>
                                  <div className="font-bold text-slate-900">{claim.scheme1Name}</div>
                                  {claim.status === 'Approved' && (
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 mt-0.5 ${
                                        fin.scheme1Status === 'Approved'
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : fin.scheme1Status === 'Review Required'
                                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                                      }`}
                                    >
                                      {fin.scheme1Status === 'Approved'
                                        ? '● मंजूर'
                                        : fin.scheme1Status === 'Review Required'
                                        ? '● पडताळणी बाकी'
                                        : '● नामंजूर (₹0)'}
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                          </td>

                          {/* Amount 1 */}
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">
                            ₹{claim.scheme1Amount?.toLocaleString('en-IN')}
                          </td>

                          {/* Scheme 2 */}
                          <td className="py-3 px-4 text-slate-700">
                            {claim.scheme2Name ? (
                              (() => {
                                const fin = getClaimFinancials(claim);
                                return (
                                  <div>
                                    <div className="font-medium text-slate-900">{claim.scheme2Name}</div>
                                    {claim.status === 'Approved' && (
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 mt-0.5 ${
                                          fin.scheme2Status === 'Approved'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : fin.scheme2Status === 'Review Required'
                                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                        }`}
                                      >
                                        {fin.scheme2Status === 'Approved'
                                          ? '● मंजूर'
                                          : fin.scheme2Status === 'Review Required'
                                          ? '● पडताळणी बाकी'
                                          : '● नामंजूर (₹0)'}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>

                          {/* Amount 2 */}
                          <td className="py-3 px-4 font-mono text-slate-800">
                            {claim.scheme2Amount ? `₹${claim.scheme2Amount?.toLocaleString('en-IN')}` : '-'}
                          </td>

                          {/* Total */}
                          <td className="py-3 px-4 font-mono font-black text-emerald-700 text-sm whitespace-nowrap">
                            {(() => {
                              const fin = getClaimFinancials(claim);
                              const displayAmt = claim.status === 'Approved' ? fin.totalApprovedAmount : fin.totalClaimAmount;
                              return (
                                <>
                                  <div>₹{displayAmt.toLocaleString('en-IN')}</div>
                                  {claim.status === 'Approved' && fin.totalApprovedAmount !== fin.totalClaimAmount && (
                                    <div className="text-[10px] text-slate-400 font-normal line-through">
                                      एकूण: ₹{fin.totalClaimAmount.toLocaleString('en-IN')}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </td>

                          {/* Financial Year */}
                          <td className="py-3 px-4 font-mono text-slate-700">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold text-[11px]">
                              {fy}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {claim.status === 'Approved' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>मंजूर (Approved)</span>
                              </span>
                            ) : claim.status === 'Rejected' ? (
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 shadow-xs"
                                title={claim.remarks ? `शेरा: ${claim.remarks}` : 'नामंजूर'}
                              >
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                <span>नामंजूर (Rejected)</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>प्रलंबित (Pending)</span>
                              </span>
                            )}
                          </td>

                          {/* List Number (Admin Only) */}
                          {isAdmin && (
                            <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                              {claim.status === 'Approved' ? (
                                claim.listNumber ? (
                                  <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-blue-900 font-bold text-xs inline-block">
                                    #{claim.listNumber}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenApproveModal(claim)}
                                    className="text-xs text-blue-700 hover:text-blue-900 underline font-bold flex items-center gap-1 cursor-pointer"
                                    title="यादी क्रमांक जोडा"
                                  >
                                    <Plus className="w-3 h-3" /> यादी क्र. टाका
                                  </button>
                                )
                              ) : (
                                <span className="text-slate-400 font-mono text-xs italic">-</span>
                              )}
                            </td>
                          )}

                          {/* FROM */}
                          <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                            {claim.fromSource ? (
                              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold inline-block">
                                {claim.fromSource}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>

                          {/* Claim Date */}
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {formatDate(claim.claimDate)}
                          </td>

                          {/* Created By */}
                          <td className="py-3 px-4 text-slate-600 text-[11px]">
                            {claim.createdBy || claim.operatorName || '-'}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Admin-only Approval / Rejection / Status Change */}
                              {isAdmin && (
                                <>
                                  {/* Quick Approve Button (Prompts for List Number) */}
                                  {claim.status !== 'Approved' && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenApproveModal(claim)}
                                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                                      title="मंजूर करा आणि यादी क्रमांक जोडा"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>मंजूर करा</span>
                                    </button>
                                  )}

                                  {/* Quick Reject Button */}
                                  {claim.status !== 'Rejected' && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenRejectModal(claim)}
                                      className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                      title="नामंजूर करा"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>नाकारा</span>
                                    </button>
                                  )}

                                  {/* Approved: Option to edit List Number (Admin Only) */}
                                  {claim.status === 'Approved' && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenApproveModal(claim)}
                                      className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                      title="यादी क्रमांक संपादित करा"
                                    >
                                      <Edit className="w-3 h-3" />
                                      <span>यादी क्र. बदला</span>
                                    </button>
                                  )}

                                  {/* Reset to Pending button if already approved/rejected */}
                                  {(claim.status === 'Approved' || claim.status === 'Rejected') && (
                                    <button
                                      type="button"
                                      onClick={() => handleConfirmResetPending(claim)}
                                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-amber-700 border border-slate-200 transition cursor-pointer"
                                      title="पुन्हा प्रलंबित (Pending) करा"
                                    >
                                      <Clock className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}

                              {/* Audit & Remarks History */}
                              {claim.remarksHistory && claim.remarksHistory.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setViewHistoryClaim(claim)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-purple-100 text-purple-700 border border-slate-200 transition cursor-pointer"
                                  title="View Remarks & Change History"
                                >
                                  <History className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Print Slip */}
                              {onOpenPrintSlip && (
                                <button
                                  type="button"
                                  onClick={() => onOpenPrintSlip('claim', claim)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-emerald-700 border border-slate-200 transition cursor-pointer"
                                  title="Print Claim Receipt"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Edit Claim */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditClaim(claim)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-blue-700 border border-slate-200 transition cursor-pointer"
                                title="Edit Claim Details"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Claim */}
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirmItem({
                                    id: claim.id,
                                    name: claim.workerName,
                                    claimId: claim.id,
                                  })
                                }
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-600 border border-slate-200 transition cursor-pointer"
                                title="Delete Claim"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PAGINATION CONTROLS */}
            {filteredClaims.length > 0 && (
              <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div className="font-medium">
                  दाखवत आहे{' '}
                  <strong className="text-slate-900 font-bold">
                    {pageSize === -1 ? 1 : Math.min((currentPage - 1) * pageSize + 1, filteredClaims.length)}
                  </strong>{' '}
                  ते{' '}
                  <strong className="text-slate-900 font-bold">
                    {pageSize === -1 ? filteredClaims.length : Math.min(currentPage * pageSize, filteredClaims.length)}
                  </strong>{' '}
                  (एकूण <strong className="text-blue-900 font-bold">{filteredClaims.length}</strong> क्लेम)
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500">प्रति पान:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="bg-white border border-slate-300 rounded-lg py-1 px-2 text-xs font-bold"
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={-1}>All (सर्व)</option>
                    </select>
                  </div>

                  {pageSize !== -1 && totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="p-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="px-2 font-bold text-slate-800">
                        पान {currentPage} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="p-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: EDIT CLAIM DETAILS (NO STATUS DROPDOWN)                     */}
      {/* ==================================================================== */}
      {editingClaim && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setEditingClaim(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-base font-black text-slate-900">
                Edit Claim Details ({editingClaim.id})
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Worker: <strong className="text-slate-800">{editingClaim.workerName}</strong> ({editingClaim.mhNumber})
              </p>
            </div>

            <form onSubmit={handleSaveEditClaim} className="space-y-4">
              {/* SCHEME 1 & AMOUNT 1 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Scheme 1 <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <select
                    value={editForm.scheme1Name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const s = activeSchemes.find((sch) => sch.schemeName === name);
                      setEditForm((prev: any) => ({
                        ...prev,
                        scheme1Name: name,
                        scheme1Amount: s ? String(s.defaultAmount) : prev.scheme1Amount,
                        classYear: '', // Reset Class/Year 1 on scheme change
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
                    required
                  >
                    <option value="">-- Select Scheme 1 --</option>
                    {activeSchemes.map((s) => (
                      <option key={s.id} value={s.schemeName}>
                        {s.schemeName} (₹{s.defaultAmount})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount 1 (₹) *</label>
                  <input
                    type="number"
                    value={editForm.scheme1Amount}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, scheme1Amount: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                    required
                  />
                </div>
              </div>

              {/* CLASS / YEAR 1 (Dependent on Scheme 1) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Class / Year 1 (वर्ग / वर्ष 1) {editForm.scheme1Name ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">(Scheme 1 निवडा)</span>}
                </label>
                <select
                  value={editForm.classYear || ''}
                  disabled={!editForm.scheme1Name}
                  onChange={(e) => setEditForm((prev: any) => ({ ...prev, classYear: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                    !editForm.scheme1Name
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-white border-slate-300 text-slate-800'
                  }`}
                  required={!!editForm.scheme1Name}
                >
                  {!editForm.scheme1Name ? (
                    <option value="">-- आधी Scheme 1 निवडा (Select Scheme 1 First) --</option>
                  ) : (
                    <option value="">-- निवडा (Select Class / Year 1) --</option>
                  )}
                  {editForm.classYear && !classYearOptions.some((o) => o.name === editForm.classYear) && (
                    <option value={editForm.classYear}>{editForm.classYear} (ऐतिहासिक / Historical)</option>
                  )}
                  {classYearOptions.map((opt) => (
                    <option key={opt.id} value={opt.name}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* SCHEME 2 & AMOUNT 2 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Scheme 2 (Optional)</label>
                  <select
                    value={editForm.scheme2Name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const s = activeSchemes.find((sch) => sch.schemeName === name);
                      setEditForm((prev: any) => ({
                        ...prev,
                        scheme2Name: name,
                        scheme2Amount: s ? String(s.defaultAmount) : name ? prev.scheme2Amount : '',
                        classYear2: '', // Reset Class/Year 2 on scheme change or clear
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold"
                  >
                    <option value="">-- No Scheme 2 --</option>
                    {activeSchemes.map((s) => (
                      <option key={s.id} value={s.schemeName}>
                        {s.schemeName} (₹{s.defaultAmount})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount 2 (₹)</label>
                  <input
                    type="number"
                    value={editForm.scheme2Amount}
                    disabled={!editForm.scheme2Name}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, scheme2Amount: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border ${
                      !editForm.scheme2Name
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
              </div>

              {/* CLASS / YEAR 2 (Dependent on Scheme 2) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Class / Year 2 (वर्ग / वर्ष 2) {editForm.scheme2Name ? <span className="text-rose-500 font-bold">*</span> : <span className="text-slate-400 font-normal">(Scheme 2 निवडा)</span>}
                </label>
                <select
                  value={editForm.classYear2 || ''}
                  disabled={!editForm.scheme2Name}
                  onChange={(e) => setEditForm((prev: any) => ({ ...prev, classYear2: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                    !editForm.scheme2Name
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-white border-slate-300 text-slate-800'
                  }`}
                  required={!!editForm.scheme2Name}
                >
                  {!editForm.scheme2Name ? (
                    <option value="">-- आधी Scheme 2 निवडा (Select Scheme 2 First) --</option>
                  ) : (
                    <option value="">-- निवडा (Select Class / Year 2) --</option>
                  )}
                  {editForm.classYear2 && !classYearOptions.some((o) => o.name === editForm.classYear2) && (
                    <option value={editForm.classYear2}>{editForm.classYear2} (ऐतिहासिक / Historical)</option>
                  )}
                  {classYearOptions.map((opt) => (
                    <option key={opt.id} value={opt.name}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Verification Date</label>
                  <input
                    type="date"
                    value={editForm.verificationDate}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, verificationDate: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-700">Taluka</label>
                    {isAdmin && (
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
                    value={editForm.taluka}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, taluka: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold"
                  >
                    <option value="">-- Select Taluka --</option>
                    {buildTalukaOptionsWithValue(talukaNames, editForm.taluka).map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Payment Mode */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Payment Mode <span className="text-rose-500 font-bold">*</span>
                </label>
                <select
                  value={editForm.paymentMode || ''}
                  onChange={(e) => setEditForm((prev: any) => ({ ...prev, paymentMode: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
                  required
                >
                  <option value="">-- निवडा (Select) --</option>
                  <option value="Online Payment">Online Payment</option>
                  <option value="Offline Payment">Offline Payment</option>
                </select>
              </div>

              {/* STATUS & LIST NUMBER: ADMIN ONLY */}
              {isAdmin ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        फॉर्म स्थिती (Form Status)
                      </label>
                      <select
                        value={editForm.status}
                        onChange={(e) => {
                          const st = e.target.value as 'Pending' | 'Approved' | 'Rejected';
                          setEditForm((prev: any) => ({
                            ...prev,
                            status: st,
                            listNumber: st === 'Approved' ? prev.listNumber : '',
                          }));
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                          editForm.status === 'Approved'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : editForm.status === 'Rejected'
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                        }`}
                      >
                        <option value="Pending">⏳ प्रलंबित (Pending)</option>
                        <option value="Approved">✓ मंजूर (Approved)</option>
                        <option value="Rejected">✕ नामंजूर (Rejected)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        शासकीय यादी क्र. (List Number)
                        {editForm.status === 'Approved' && <span className="text-rose-500 font-bold ml-1">*</span>}
                      </label>
                      {editForm.status === 'Approved' ? (
                        <div>
                          <input
                            type="text"
                            value={editForm.listNumber}
                            onChange={(e) => setEditForm((prev: any) => ({ ...prev, listNumber: e.target.value }))}
                            placeholder="उदा. 578"
                            className="w-full px-3 py-2 bg-white border-2 border-emerald-500 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                            required
                          />
                          <p className="text-[10px] text-emerald-700 font-bold mt-1">✓ फॉर्म मंजूर आहे — यादी क्रमांक टाका.</p>
                        </div>
                      ) : (
                        <div>
                          <input
                            type="text"
                            disabled
                            value=""
                            placeholder="फॉर्म मंजूर झाल्यावर सुरू होईल"
                            className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-400 cursor-not-allowed"
                          />
                          <p className="text-[10px] text-amber-700 font-bold mt-1">🔒 फॉर्म मंजूर (Approve) केल्यावरच यादी क्र. सुरू होईल.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {editForm.status === 'Approved' && (
                    <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-2">
                      <div className="text-[11px] font-bold text-emerald-950">
                        योजना-निहाय मंजूरी स्थिती (Individual Scheme Approval)
                      </div>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setEditForm((prev: any) => ({ ...prev, scheme1Approved: !prev.scheme1Approved }))}
                        className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer select-none ${
                          editForm.scheme1Approved ? 'bg-white border-emerald-500' : 'bg-white/70 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            role="radio"
                            aria-checked={editForm.scheme1Approved}
                            className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                              editForm.scheme1Approved
                                ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-2 border-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.45)] scale-105'
                                : 'bg-white border-2 border-slate-300'
                            }`}
                          >
                            {editForm.scheme1Approved && <Check className="w-3 h-3 text-white stroke-[3.5]" />}
                          </div>
                          <span className="font-bold text-slate-900">
                            {editForm.scheme1Name || 'Scheme 1'} ({editForm.scheme1Approved ? 'मंजूर' : 'नामंजूर'})
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-800">
                          ₹{Number(editForm.scheme1Amount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {editForm.scheme2Name && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setEditForm((prev: any) => ({ ...prev, scheme2Approved: !prev.scheme2Approved }))}
                          className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer select-none ${
                            editForm.scheme2Approved ? 'bg-white border-emerald-500' : 'bg-white/70 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <div
                              role="radio"
                              aria-checked={editForm.scheme2Approved}
                              className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                                editForm.scheme2Approved
                                  ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-2 border-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.45)] scale-105'
                                  : 'bg-white border-2 border-slate-300'
                              }`}
                            >
                              {editForm.scheme2Approved && <Check className="w-3 h-3 text-white stroke-[3.5]" />}
                            </div>
                            <span className="font-bold text-slate-900">
                              {editForm.scheme2Name} ({editForm.scheme2Approved ? 'मंजूर' : 'नामंजूर'})
                            </span>
                          </div>
                          <span className="font-mono font-bold text-emerald-800">
                            ₹{Number(editForm.scheme2Amount || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between items-center pt-1 border-t border-emerald-200 text-[11px] font-bold">
                        <span className="text-emerald-900">एकूण मंजूर रक्कम (Total Approved):</span>
                        <span className="font-mono text-emerald-700">
                          ₹{(
                            (editForm.scheme1Approved ? Math.max(0, Number(editForm.scheme1Amount || 0)) : 0) +
                            (editForm.scheme2Name && editForm.scheme2Approved ? Math.max(0, Number(editForm.scheme2Amount || 0)) : 0)
                          ).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  )}

                  {paymentHistoryWarning?.hasCompletedPayment && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                      <div className="font-bold flex items-center gap-1.5 text-amber-900">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>पेमेंट हिस्ट्री संरक्षण चेतावणी (Payment History Warning)</span>
                      </div>
                      <ul className="list-disc pl-5 text-[11px] space-y-0.5 text-amber-900">
                        {paymentHistoryWarning.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                      <label className="flex items-start gap-2 text-[11px] font-bold text-amber-950 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={confirmPaymentHistoryChange}
                          onChange={(e) => setConfirmPaymentHistoryChange(e.target.checked)}
                          className="mt-0.5 rounded border-amber-400 text-amber-700"
                        />
                        <span>जुने पेमेंट रेकॉर्ड कायम ठेवून मंजूरी स्थिती बदलण्यास माझी (Admin) संमती आहे.</span>
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    फॉर्म स्थिती (Form Status)
                  </label>
                  <div className="py-1">
                    <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
                      editForm.status === 'Approved'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : editForm.status === 'Rejected'
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}>
                      {editForm.status === 'Approved' ? '✓ मंजूर (Approved)' : editForm.status === 'Rejected' ? '✕ नामंजूर (Rejected)' : '⏳ प्रलंबित (Pending)'}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FromSourceSelect
                    id="claim-edit-fromSource"
                    name="fromSource"
                    label="From (माध्यम / स्त्रोत)"
                    value={editForm.fromSource}
                    onChange={(val) => setEditForm((prev: any) => ({ ...prev, fromSource: val }))}
                    placeholder="Enter From"
                    required
                    currentUser={currentUser}
                    moduleType="claim"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Alt Mobile (10 digits)</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={editForm.alternateMobileNumber}
                    onChange={(e) => setEditForm((prev: any) => ({ ...prev, alternateMobileNumber: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={editForm.remarks}
                  onChange={(e) => setEditForm((prev: any) => ({ ...prev, remarks: e.target.value }))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingClaim(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  {isSavingEdit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>बदल सेव्ह करा (Save Changes)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: EDIT SCHEME MASTER (ADMIN)                                  */}
      {/* ==================================================================== */}
      {editingScheme && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setEditingScheme(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-black text-slate-900">Edit Scheme ({editingScheme.schemeName})</h3>

            {editSchemeError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="font-semibold">{editSchemeError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateScheme} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Scheme Name *</label>
                <input
                  type="text"
                  value={editSchemeName}
                  onChange={(e) => {
                    setEditSchemeName(e.target.value);
                    if (editSchemeError) setEditSchemeError(null);
                  }}
                  className={`w-full px-3 py-2 bg-white border rounded-xl text-xs font-bold text-slate-900 ${
                    editSchemeError ? 'border-rose-400 ring-1 ring-rose-300' : 'border-slate-300'
                  }`}
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Default Amount (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={editSchemeAmount}
                  onChange={(e) => setEditSchemeAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingScheme(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingScheme}
                  className="px-5 py-2 bg-purple-900 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  {isUpdatingScheme ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Save Scheme</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 3: REMARKS & AUDIT HISTORY                                     */}
      {/* ==================================================================== */}
      {viewHistoryClaim && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setViewHistoryClaim(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-purple-700" />
              <h3 className="text-base font-black text-slate-900">
                Remarks & Audit History ({viewHistoryClaim.id})
              </h3>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Worker: <strong className="text-slate-800">{viewHistoryClaim.workerName}</strong> ({viewHistoryClaim.mhNumber})
            </p>

            <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
              {viewHistoryClaim.remarksHistory && viewHistoryClaim.remarksHistory.length > 0 ? (
                viewHistoryClaim.remarksHistory.map((h, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-purple-900">{h.action}</span>
                      <span className="text-slate-400">{new Date(h.date).toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-slate-800 font-medium">"{h.remarks || 'No remarks recorded.'}"</p>
                    <div className="text-[10px] text-slate-400">By: {h.operator}</div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-400 text-xs">कोणताही इतिहास उपलब्ध नाही.</div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setViewHistoryClaim(null)}
                className="py-2 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                बंद करा (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 4: DELETE CONFIRMATION                                         */}
      {/* ==================================================================== */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-black text-slate-900">क्लेम नोंद कायमची हटवायची आहे का?</h3>
              <p className="text-xs text-slate-500">
                कामगार: <strong className="text-slate-800">{deleteConfirmItem.name}</strong> ({deleteConfirmItem.claimId})
              </p>
              <p className="text-[11px] text-rose-600 font-bold">हा बदल परत करता येणार नाही (Permanent Action).</p>
            </div>

            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                रद्द करा (Cancel)
              </button>
              <button
                type="button"
                onClick={handleExecuteSingleDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDeleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>होय, हटवा (Yes, Delete)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 5: BULK DELETE CONFIRMATION                                    */}
      {/* ==================================================================== */}
      {bulkDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900">
                निवडलेल्या {bulkDeleteModal.count} क्लेम नोंदी हटवायच्या आहेत का?
              </h3>
              <p className="text-xs text-slate-500">
                या सर्व नोंदी कायमच्या काढून टाकल्या जातील.
              </p>
            </div>

            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBulkDeleteModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                रद्द करा (Cancel)
              </button>
              <button
                type="button"
                onClick={handleExecuteBulkDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDeleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>होय, सर्व हटवा (Delete All)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 6: APPROVE CLAIM MODAL (ENABLES LIST NUMBER INPUT) - ADMIN ONLY */}
      {/* ==================================================================== */}
      {isAdmin && approvingClaim && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => setApprovingClaim(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  क्लेम अर्ज मंजूर करा (Approve Claim Form)
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  शासकीय यादी क्रमांक (List Number) प्रविष्ट करून अर्ज मंजूर करा.
                </p>
              </div>
            </div>

            {/* Worker Summary Card */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-slate-900 text-sm">{approvingClaim.workerName}</span>
                <span className="font-mono font-bold text-blue-900 bg-white px-2 py-0.5 rounded border border-blue-200">
                  {approvingClaim.mhNumber}
                </span>
              </div>

              {/* Scheme Approval Section with Enhanced Single Radio Button */}
              <div className="space-y-2 pt-2 border-t border-emerald-200/70">
                {/* Scheme 1: Single Approval Radio Button */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setScheme1Approved((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setScheme1Approved((prev) => !prev);
                    }
                  }}
                  className={`group relative flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 cursor-pointer select-none ${
                    scheme1Approved
                      ? 'bg-white border-emerald-500 shadow-sm ring-1 ring-emerald-200'
                      : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {/* ONLY ONE Radio Button beside Scheme 1 */}
                    <div
                      role="radio"
                      aria-checked={scheme1Approved}
                      tabIndex={0}
                      className={`relative w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ease-out outline-none ${
                        scheme1Approved
                          ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-2 border-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.5)] ring-2 ring-emerald-200/80 scale-105'
                          : 'bg-white border-2 border-slate-300 shadow-xs group-hover:border-emerald-400 group-hover:shadow-sm group-hover:scale-105 active:scale-95'
                      }`}
                    >
                      {scheme1Approved && (
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5] animate-in zoom-in-50 duration-150 ease-out" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 text-xs">
                        {approvingClaim.scheme1Name}
                      </div>
                      <div className="text-[10px] font-semibold mt-0.5">
                        {scheme1Approved ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block animate-pulse"></span>
                            मंजूर (Approved)
                          </span>
                        ) : (
                          <span className="text-slate-500">नामंजूर (Unselected = Rejected)</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-black text-xs text-emerald-800">
                      ₹{(approvingClaim.scheme1Amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Scheme 2: Single Approval Radio Button (if Scheme 2 exists) */}
                {approvingClaim.scheme2Name && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setScheme2Approved((prev) => !prev)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        setScheme2Approved((prev) => !prev);
                      }
                    }}
                    className={`group relative flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 cursor-pointer select-none ${
                      scheme2Approved
                        ? 'bg-white border-emerald-500 shadow-sm ring-1 ring-emerald-200'
                        : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* ONLY ONE Radio Button beside Scheme 2 */}
                      <div
                        role="radio"
                        aria-checked={scheme2Approved}
                        tabIndex={0}
                        className={`relative w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ease-out outline-none ${
                          scheme2Approved
                            ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-2 border-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.5)] ring-2 ring-emerald-200/80 scale-105'
                            : 'bg-white border-2 border-slate-300 shadow-xs group-hover:border-emerald-400 group-hover:shadow-sm group-hover:scale-105 active:scale-95'
                        }`}
                      >
                        {scheme2Approved && (
                          <Check className="w-3.5 h-3.5 text-white stroke-[3.5] animate-in zoom-in-50 duration-150 ease-out" />
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-xs">
                          {approvingClaim.scheme2Name}
                        </div>
                        <div className="text-[10px] font-semibold mt-0.5">
                          {scheme2Approved ? (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 inline-block animate-pulse"></span>
                              मंजूर (Approved)
                            </span>
                          ) : (
                            <span className="text-slate-500">नामंजूर (Unselected = Rejected)</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-black text-xs text-emerald-800">
                        ₹{(approvingClaim.scheme2Amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Approved Amount Calculations Breakdown */}
              <div className="pt-2.5 border-t border-emerald-200/70 space-y-1.5 text-xs">
                <div className="flex justify-between items-center text-slate-600">
                  <span>योजना १ मंजूर रक्कम (Scheme 1 Approved):</span>
                  <span className="font-mono font-bold text-slate-800">
                    ₹{(scheme1Approved ? (approvingClaim.scheme1Amount || 0) : 0).toLocaleString('en-IN')}
                    {!scheme1Approved && <span className="text-[10px] text-rose-600 font-bold ml-1.5">● नामंजूर (₹0)</span>}
                  </span>
                </div>
                {approvingClaim.scheme2Name && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>योजना २ मंजूर रक्कम (Scheme 2 Approved):</span>
                    <span className="font-mono font-bold text-slate-800">
                      ₹{(scheme2Approved ? (approvingClaim.scheme2Amount || 0) : 0).toLocaleString('en-IN')}
                      {!scheme2Approved && <span className="text-[10px] text-rose-600 font-bold ml-1.5">● नामंजूर (₹0)</span>}
                    </span>
                  </div>
                )}
                <div className="pt-1.5 border-t border-emerald-300/80 flex justify-between items-center font-bold">
                  <span className="text-emerald-950 font-black">एकूण मंजूर रक्कम (Total Approved Amount):</span>
                  <span className="font-black text-emerald-700 font-mono text-base">
                    ₹{((scheme1Approved ? (approvingClaim.scheme1Amount || 0) : 0) + (approvingClaim.scheme2Name && scheme2Approved ? (approvingClaim.scheme2Amount || 0) : 0)).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[11px] text-slate-500 pt-0.5">
                  <span>मूळ एकूण क्लेम रक्कम (Original Claim Amount):</span>
                  <span className="font-mono font-medium text-slate-600">
                    ₹{(approvingClaim.totalAmount || ((approvingClaim.scheme1Amount || 0) + (approvingClaim.scheme2Amount || 0))).toLocaleString('en-IN')}
                  </span>
                </div>
                {!scheme1Approved && (!approvingClaim.scheme2Name || !scheme2Approved) && (
                  <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-1.5 mt-1 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                    <span>दोन्ही योजना अनसेलेक्ट असल्याने एकूण मंजूर रक्कम ₹० राहील.</span>
                  </div>
                )}
              </div>
            </div>

            {paymentHistoryWarning?.hasCompletedPayment && (
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-950 text-xs rounded-xl space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>पेमेंट हिस्ट्री संरक्षण चेतावणी (Payment History Protection)</span>
                </div>
                <ul className="list-disc pl-5 text-[11px] space-y-0.5 text-amber-900">
                  {paymentHistoryWarning.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <label className="flex items-start gap-2 text-[11px] font-bold text-amber-950 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={confirmPaymentHistoryChange}
                    onChange={(e) => setConfirmPaymentHistoryChange(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-amber-700"
                  />
                  <span>जुने पेमेंट रेकॉर्ड कायम ठेवून मंजूरी बदल सेव्ह करण्यास माझी (Admin) खात्री आहे.</span>
                </label>
              </div>
            )}

            {approveError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{approveError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmApprove();
              }}
              className="space-y-4"
            >
              {/* List Number Input */}
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  शासकीय यादी क्रमांक (Government List Number) *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={approveListNumber}
                  onChange={(e) => setApproveListNumber(e.target.value)}
                  placeholder="उदा. 578 किंवा 612"
                  className="w-full px-3.5 py-2.5 bg-white border-2 border-emerald-500 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                  required
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  हा फॉर्म मंजूर केल्यावर सदर यादी क्रमांकामध्ये जोडला जाईल.
                </p>

                {/* Quick List Number suggestions */}
                {existingListNumbers.length > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-500 font-bold">अलीकडील यादी क्र.:</span>
                    {existingListNumbers.slice(0, 6).map((ln) => (
                      <button
                        key={ln}
                        type="button"
                        onClick={() => setApproveListNumber(ln)}
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                          approveListNumber === ln
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        #{ln}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Remarks / शेरा */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  मंजुरी शेरा / टिप्पणी (Approval Remarks - ऐच्छिक)
                </label>
                <textarea
                  rows={2}
                  value={approveRemarks}
                  onChange={(e) => setApproveRemarks(e.target.value)}
                  placeholder="उदा. शासकीय यादी क्र. 578 मध्ये मंजूर"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setApprovingClaim(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApprove}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingApprove ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>मंजूर करा आणि यादी जोडा (Approve & Save)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 7: REJECT CLAIM MODAL                                          */}
      {/* ==================================================================== */}
      {rejectingClaim && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative space-y-4 animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => setRejectingClaim(null)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <XCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  क्लेम अर्ज नामंजूर करा (Reject Claim)
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  कामगाराचा क्लेम अर्ज नाकारण्यासाठी कारण प्रविष्ट करा.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-rose-50/60 border border-rose-200 text-xs">
              <span className="font-bold text-slate-900">{rejectingClaim.workerName}</span>{' '}
              <span className="font-mono text-slate-600">({rejectingClaim.mhNumber})</span>
            </div>

            {paymentHistoryWarning?.hasCompletedPayment && (
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-950 text-xs rounded-xl space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>पेमेंट हिस्ट्री संरक्षण चेतावणी (Payment History Protection)</span>
                </div>
                <ul className="list-disc pl-5 text-[11px] space-y-0.5 text-amber-900">
                  {paymentHistoryWarning.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <label className="flex items-start gap-2 text-[11px] font-bold text-amber-950 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={confirmPaymentHistoryChange}
                    onChange={(e) => setConfirmPaymentHistoryChange(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-amber-700"
                  />
                  <span>जुने पेमेंट रेकॉर्ड जतन ठेवून हा क्लेम नामंजूर करण्यास माझी (Admin) संमती आहे.</span>
                </label>
              </div>
            )}

            {rejectError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{rejectError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmReject();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  नामंजूर करण्याचे कारण / शेरा (Rejection Reason) *
                </label>
                <textarea
                  rows={3}
                  autoFocus
                  value={rejectRemarks}
                  onChange={(e) => setRejectRemarks(e.target.value)}
                  placeholder="उदा. कागदपत्रे अपूर्ण आहेत / बँक पासबुक अस्पष्ट आहे / मंडळ नियमानुसार अपात्र."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-500"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRejectingClaim(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReject}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReject ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span>नामंजूर करा (Confirm Reject)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 8: BULK APPROVE MODAL (BATCH ASSIGN LIST NUMBER) - ADMIN ONLY */}
      {/* ==================================================================== */}
      {isAdmin && isBulkApproveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => setIsBulkApproveModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  निवडलेले {selectedIds.size} क्लेम अर्ज मंजूर करा (Bulk Approve)
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  निवडलेले सर्व अर्ज एकाच शासकीय यादी क्रमांकामध्ये (List Number) मंजूर केले जातील.
                </p>
              </div>
            </div>

            {bulkApproveError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bulkApproveError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmBulkApprove();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  शासकीय यादी क्रमांक (Government List Number) *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={bulkApproveListNumber}
                  onChange={(e) => setBulkApproveListNumber(e.target.value)}
                  placeholder="उदा. 578"
                  className="w-full px-3.5 py-2.5 bg-white border-2 border-emerald-500 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                  required
                />
                {existingListNumbers.length > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-500 font-bold">अलीकडील यादी क्र.:</span>
                    {existingListNumbers.slice(0, 6).map((ln) => (
                      <button
                        key={ln}
                        type="button"
                        onClick={() => setBulkApproveListNumber(ln)}
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg border transition cursor-pointer ${
                          bulkApproveListNumber === ln
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        #{ln}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  शेरा / टिप्पणी (Optional Remarks)
                </label>
                <textarea
                  rows={2}
                  value={bulkApproveRemarks}
                  onChange={(e) => setBulkApproveRemarks(e.target.value)}
                  placeholder="उदा. यादी क्र. 578 अंतर्गत मंजूर"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsBulkApproveModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  रद्द करा (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBulkApprove}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingBulkApprove ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>सर्व {selectedIds.size} अर्ज मंजूर करा (Confirm Bulk Approve)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: MANAGE CLASS / YEAR DROPDOWN OPTIONS (ADMIN ONLY)             */}
      {/* ==================================================================== */}
      {isClassYearModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl relative space-y-4 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => {
                setIsClassYearModalOpen(false);
                setClassYearDeleteConfirm(null);
                setNewClassYearInput('');
              }}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Settings className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Class / Year पर्याय व्यवस्थापन (Manage Options)
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  क्लेम फॉर्ममधील Class / Year चे पर्याय जोडा किंवा हटवा.
                </p>
              </div>
            </div>

            {/* Add New Option Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddClassYearOption();
              }}
              className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2"
            >
              <label className="block text-xs font-bold text-slate-800">
                नवीन पर्याय जोडा (Add New Class / Year):
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newClassYearInput}
                  onChange={(e) => setNewClassYearInput(e.target.value)}
                  placeholder="उदा. 1ली, 10 वी, FY B.Com, 2026-2027"
                  className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={isAddingClassYear || !newClassYearInput.trim()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isAddingClassYear ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>जोडा (Add)</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-500">
                * नवीन जोडलेले पर्याय डेटाबेसमध्ये कायमस्वरूपी सेव्ह होतात आणि पुढील क्लेमसाठी उपलब्ध राहतात.
              </p>
            </form>

            {/* Delete Confirmation Alert if an item is selected for deletion */}
            {classYearDeleteConfirm && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-900">
                      तुम्हाला नक्की '{classYearDeleteConfirm.name}' हा पर्याय हटवायचा आहे का?
                    </p>
                    <p className="text-[11px] text-rose-700">
                      हा पर्याय मास्टर यादीतून काढून टाकला जाईल. ऐतिहासिक क्लेम रेकॉर्ड्स सुरक्षित राहतील.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setClassYearDeleteConfirm(null)}
                    className="px-3 py-1 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    रद्द करा
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingClassYear}
                    onClick={() => handleDeleteClassYearOption(classYearDeleteConfirm)}
                    className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {isDeletingClassYear ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>होय, हटवा</span>
                  </button>
                </div>
              </div>
            )}

            {/* Existing Options List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[160px] max-h-[320px]">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 pb-1 border-b border-slate-100">
                <span>उपलब्ध पर्याय ({classYearOptions.length})</span>
                <span>वापर (Usage) / कृती (Actions)</span>
              </div>

              {isLoadingClassYears ? (
                <div className="py-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                  <span>पर्याय लोड होत आहेत...</span>
                </div>
              ) : classYearOptions.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  कोणताही पर्याय उपलब्ध नाही.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {classYearOptions.map((opt) => {
                    const isUsed = Boolean(opt.usageCount && opt.usageCount > 0);
                    return (
                      <div
                        key={opt.id}
                        className="py-2 px-1 flex items-center justify-between hover:bg-slate-50 rounded-lg transition"
                      >
                        <div className="font-bold text-xs text-slate-800">
                          {opt.name}
                        </div>
                        <div className="flex items-center gap-2">
                          {isUsed ? (
                            <span
                              className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200"
                              title={`${opt.usageCount} क्लेम रेकॉर्ड्समध्ये वापरलेले`}
                            >
                              🛡️ {opt.usageCount} क्लेम (संरक्षित)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                              वापरात नाही
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (isUsed) {
                                toast.error(`'${opt.name}' हा पर्याय ${opt.usageCount} क्लेम रेकॉर्ड्समध्ये वापरलेला आहे, त्यामुळे तो हटवता येणार नाही.`);
                                return;
                              }
                              setClassYearDeleteConfirm(opt);
                            }}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isUsed
                                ? 'bg-slate-100 text-slate-300 hover:text-slate-400 cursor-not-allowed'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-600'
                            }`}
                            title={isUsed ? 'वापरात असल्याने हटवता येत नाही' : 'पर्याय हटवा'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsClassYearModalOpen(false);
                  setClassYearDeleteConfirm(null);
                  setNewClassYearInput('');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                बंद करा (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      <ManageTalukasModal
        isOpen={isManageTalukasOpen}
        onClose={() => setIsManageTalukasOpen(false)}
        currentUser={currentUser}
        onTalukaAdded={(newName) => {
          if (editingClaim && editForm) {
            if (!editForm.taluka) {
              setEditForm((prev: any) => (prev ? { ...prev, taluka: newName } : prev));
            }
          } else if (!formTaluka) {
            setFormTaluka(newName);
          }
        }}
        onTalukaRenamed={(oldName, newName) => {
          if (formTaluka && formTaluka.trim().toLowerCase() === oldName.trim().toLowerCase()) {
            setFormTaluka(newName);
          }
          if (editForm?.taluka && String(editForm.taluka).trim().toLowerCase() === oldName.trim().toLowerCase()) {
            setEditForm((prev: any) => (prev ? { ...prev, taluka: newName } : prev));
          }
        }}
      />
    </div>
  );
};
