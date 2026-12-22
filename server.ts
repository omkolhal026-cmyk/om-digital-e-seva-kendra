import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { google } from 'googleapis';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { GoogleGenAI, Type } from '@google/genai';
import {
  initMySQL,
  getPool,
  isMySQLConnected,
  getMySQLStatus,
  authenticateMySQLUser,
  getMySQLUserById,
  getMySQLUsers,
  createMySQLUser,
  updateMySQLUser,
  deleteMySQLUser,
  changeMySQLUserPassword,
  getMySQLRegistrations,
  createMySQLRegistration,
  updateMySQLRegistration,
  updateMySQLRegistrationByMH,
  deleteMySQLRegistration,
  deleteMySQLRegistrationsBulk,
  clearMySQLRegistrations,
  getMySQLRenewals,
  getRenewalByMhNumber,
  createMySQLRenewal,
  updateMySQLRenewal,
  deleteMySQLRenewal,
  deleteMySQLRenewalsBulk,
  clearMySQLRenewals,
  getWorkerRenewalHistory,
  checkDuplicateRenewal,
  createDoubleRenewal,
  getMySQLClaims,
  getWorkerClaimHistory,
  getWorkerByMhNumber,
  checkMySQLClaimDuplicate,
  getClaimsByListNumber,
  getMySQLClaimSchemes,
  createMySQLClaimScheme,
  updateMySQLClaimScheme,
  deleteOrDeactivateMySQLClaimScheme,
  createMySQLClaim,
  updateMySQLClaim,
  deleteMySQLClaim,
  deleteMySQLClaimsBulk,
  clearMySQLClaims,
  getMySQLOldClaims,
  getMySQLClaimClassYears,
  addMySQLClaimClassYear,
  deleteMySQLClaimClassYear,
  getMySQLDistinctFromSources,
  getMySQLFromSourcesList,
  addMySQLFromSource,
  updateMySQLFromSourceName,
  deleteMySQLFromSource,
  mergeDuplicateFromSources,
  getPersonUsage,
  getWorkerAssignedFrom,
  getMySQLVerificationTalukasList,
  addMySQLVerificationTaluka,
  updateMySQLVerificationTaluka,
  deleteMySQLVerificationTaluka,
  resolveValidVerificationTaluka,
  createMySQLOldClaim,
  insertMySQLOldClaimsBulk,
  updateMySQLOldClaim,
  deleteMySQLOldClaim,
  deleteMySQLOldClaimsBulk,
  clearMySQLOldClaims,
  getMySQLApprovals,
  createMySQLApproval,
  bulkCreateMySQLApprovals,
  updateMySQLApproval,
  deleteMySQLApproval,
  clearMySQLApprovals,
  addMySQLLog,
  getMySQLLogs,
  clearMySQLLogs,
  getMySQLSettings,
  updateMySQLSettings,
  getMySQLReports,
  createMySQLReport,
  getMySQLFollowups,
  createMySQLFollowup,
  completeMySQLFollowup,
  updateMySQLFollowup,
  deleteMySQLFollowup,
  getMySQLVerificationReminders,
  upsertMySQLVerificationReminder,
  getMySQLMaterialDistributions,
  updateMySQLMaterialStatus,
  getMySQLMaterialInventory,
  adjustMySQLMaterialInventory,
  saveCustomerMaterialDistribution,
  getMySQLWhatsappGroupTrackings,
  updateMySQLWhatsappGroupTrackingStatus,
  importMySQLWhatsappGroupTrackingsBulk,
  deleteMySQLWhatsappGroupTracking,
  deleteMySQLWhatsappGroupTrackingsBulk,
  hashPassword,
  createMySQLIwbmsJob,
  fetchNextPendingIwbmsJob,
  startIwbmsJob,
  completeIwbmsJob,
  failIwbmsJob,
  retryIwbmsJob,
  getMySQLIwbmsJobById,
  getLatestMySQLIwbmsJobByMh,
  listMySQLIwbmsJobs,
  recordWorkerHeartbeat,
  getWorkerHeartbeatStatus,
  getMySQLIwbmsJobCounts,
  createMySQLIwbmsBatchJobs,
  retryAllFailedIwbmsJobs,
  recoverStaleProcessingIwbmsJobs,
  getIwbmsCheckHistory,
  getMySQLSubAgentStats,
  getMySQLAllSubAgentsSummary,
  getMySQLSubAgentRegistrations,
  getMySQLSubAgentRenewals,
  getMySQLSubAgentClaims,
  getMySQLCommissionSettings,
  updateMySQLCommissionSettings,
  getMySQLClaimPaymentLists,
  getMySQLClaimPaymentListByNumber,
  createMySQLClaimPaymentList,
  updateMySQLClaimPaymentList,
  deleteMySQLClaimPaymentList,
  checkClaimListLinkedRecords,
  getMySQLClaimPaymentWorkers,
  getMySQLClaimPaymentWorkerById,
  updateMySQLClaimPaymentWorker,
  deleteMySQLClaimPaymentWorker,
  importMySQLClaimPaymentWorkers,
  addMySQLClaimCommissionCollection,
  deleteMySQLClaimCommissionCollection,
  getMySQLClaimCommissionCollections,
  getMySQLClaimPaymentExpenses,
  createMySQLClaimPaymentExpense,
  deleteMySQLClaimPaymentExpense,
  getMySQLClaimOfficerCommissions,
  updateMySQLClaimOfficerCommission,
  getMySQLAdhikariCommissions,
  getMySQLAdhikariCommissionByListAndTaluka,
  upsertMySQLAdhikariCommission,
  getMySQLCompletedLists,
  setMySQLListPaymentCompleted,
  checkClaimPaymentHistory,
  getMySQLClaimPaymentsDashboardStats,
  getMySQLIncomeCollections,
  syncIncomeCollectionRecord,
  deleteIncomeCollectionBySource,
  resetMySQLIncomeCollections,
  searchMySQLUniversal,
  getMySQLDashboardSummary,
  insertMySQLRegistrationsBulk,
  insertMySQLRenewalsBulk,
  generateNextRenewalBatchId,
  previewRenewalCheckExcel,
  confirmRenewalCheckBatch,
  createRenewalCheckBatchWithItems,
  getRenewalCheckBatches,
  getRenewalCheckBatchDetails,
  getRenewalCheckWorkerHistory,
  updateRenewalCheckQueueItemStatus,
  assignRenewalCheckQueueItems,
  getRenewalCheckAuditLogs,
  getRenewalCheckExportData,
  deleteRenewalCheckQueueItem,
  deleteRenewalCheckQueueItemsBulk,
  updateRenewalCheckQueueItemsBulkStatus,
  deleteRenewalCheckBatch,
  getStaffAttendanceList,
  upsertStaffAttendanceRecord,
  deleteStaffAttendanceRecord,
  getStaffSalariesList,
  upsertStaffSalaryRecord,
  deleteStaffSalaryRecord,
  generateMonthEndPayroll,
  finalizeMonthEndPayroll,
  adjustFinalizedSalary,
  recordSalaryPayment,
  deleteSalaryPayment,
  getSalaryPaymentsList,
  addPayrollAuditLog,
  getPayrollAuditLogs,
  getCustomerCommissionFollowupStatuses,
  createCustomerCommissionFollowupStatus,
  updateCustomerCommissionFollowupStatus,
  deleteCustomerCommissionFollowupStatus,
  getCustomerCommissionFollowups,
  createCustomerCommissionFollowup,
  listMySQLPdfProjects,
  getMySQLPdfProjectById,
  upsertMySQLPdfProject,
  deleteMySQLPdfProject,
  listMySQLPdfFormHistory,
  getMySQLPdfFormHistoryById,
  upsertMySQLPdfFormHistory,
  deleteMySQLPdfFormHistory,
} from './src/db/mysql.js';
import { SCHEMES_LIST } from './src/data/mockData.js';
import {
  WorkerRegistration,
  WorkerRenewal,
  WorkerClaim,
  OldWorkerClaim,
  ApprovalRecord,
  ActivityLog,
  User,
  OfficeSettings,
  IwbmsResultStatus,
} from './src/types.js';
import {
  normalizeRenewalYear,
  getFinancialYearFromDate,
  getNextRenewalYear,
} from './src/utils/renewalYearUtils.js';
import { normalizeDateToYMD, getTodayIST } from './src/utils/dateUtils.js';

const __filename_val = typeof __filename !== 'undefined'
  ? __filename
  : (typeof import.meta !== 'undefined' && import.meta.url ? fileURLToPath(import.meta.url) : '');
const __dirname_val = typeof __dirname !== 'undefined'
  ? __dirname
  : path.dirname(__filename_val);

const SPREADSHEET_ID = '157MB8ZZaXOkOf8vde_3ofgyTr0rToCF70w0SUrvLIu8';
function parsePort(): number {
  if (process.env.PORT && !isNaN(Number(process.env.PORT))) {
    return Number(process.env.PORT);
  }
  const args = process.argv;
  const portArgIdx = args.findIndex((arg) => arg === '--port' || arg === '-p');
  if (portArgIdx !== -1 && args[portArgIdx + 1] && !isNaN(Number(args[portArgIdx + 1]))) {
    return Number(args[portArgIdx + 1]);
  }
  return 3000;
}
const PORT = parsePort();
let savedGoogleAccessToken: string | null = null;

// Helper function to get Google Sheets client with OAuth access token or ADC fallback
function getSheetsClient(token?: string) {
  const activeToken = token || savedGoogleAccessToken;
  if (activeToken) {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: activeToken });
    return google.sheets({ version: 'v4', auth });
  }
  const auth = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

// Append Registration row to Google Sheets
async function appendRegistrationToSheet(reg: WorkerRegistration, token?: string) {
  try {
    const activeToken = token || savedGoogleAccessToken;
    if (!activeToken) return;
    const sheets = getSheetsClient(activeToken);
    const values = [
      [
        'REGISTRATION',
        reg.id,
        reg.registrationDate,
        reg.verificationDate || '',
        reg.mhNumber,
        reg.workerName,
        reg.gender || '',
        reg.dob || '',
        reg.mobileNumber,
        reg.aadhaarNumber,
        reg.taluka,
        reg.address || '',
        reg.category || '',
        reg.natureOfWork || '',
        reg.feePaid,
        reg.status,
        reg.operatorName,
      ],
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values },
    });
    console.log(`[Google Sheets] Synced registration ${reg.id} to sheet.`);
  } catch (err: any) {
    console.log(`[Google Sheets Note]: Background sync skipped (${err?.message || err}). Record saved in MySQL.`);
  }
}

// Append Renewal row to Google Sheets
async function appendRenewalToSheet(ren: WorkerRenewal, token?: string) {
  try {
    const activeToken = token || savedGoogleAccessToken;
    if (!activeToken) return;
    const sheets = getSheetsClient(activeToken);
    const values = [
      [
        'RENEWAL',
        ren.id,
        ren.renewalDate,
        ren.verificationDate || '',
        ren.mhNumber,
        ren.workerName,
        '',
        '',
        ren.mobileNumber,
        '',
        ren.taluka,
        `Renewed ${ren.renewedYears || ren.renewalPeriodYears || 1} Yrs (Receipt: ${ren.receiptNumber || 'N/A'}, Expiry: ${ren.newExpiryDate || ren.validTill || ''})`,
        '',
        '',
        ren.feeAmount || 0,
        ren.status,
        ren.operatorName,
      ],
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'A1',
      valueInputOption: 'USER_ENTERED',
      requestBody: { values },
    });
    console.log(`[Google Sheets] Synced renewal ${ren.id} to sheet.`);
  } catch (err: any) {
    console.log(`[Google Sheets Note]: Background sync skipped (${err?.message || err}). Record saved in MySQL.`);
  }
}

// Full Sync to Google Sheets from MySQL
async function syncAllToGoogleSheet(token?: string) {
  const sheets = getSheetsClient(token);
  const registrations = await getMySQLRegistrations();
  const renewals = await getMySQLRenewals();

  const headers = [
    'TYPE',
    'ID',
    'Registration / Renewal Date',
    'Verification Date',
    'MH Number',
    'Worker Name',
    'Gender',
    'DOB',
    'Mobile',
    'Aadhaar',
    'Taluka',
    'Address / Details',
    'Category',
    'Nature of Work',
    'Fee Paid (₹)',
    'Status',
    'Operator',
  ];

  const regRows = registrations.map(r => [
    'REGISTRATION',
    r.id,
    r.registrationDate,
    r.verificationDate || '',
    r.mhNumber,
    r.workerName,
    r.gender || '',
    r.dob || '',
    r.mobileNumber,
    r.aadhaarNumber,
    r.taluka,
    r.address || '',
    r.category || '',
    r.natureOfWork || '',
    r.feePaid,
    r.status,
    r.operatorName,
  ]);

  const renRows = renewals.map(r => [
    'RENEWAL',
    r.id,
    r.renewalDate,
    r.verificationDate || '',
    r.mhNumber,
    r.workerName,
    '',
    '',
    r.mobileNumber,
    '',
    r.taluka,
    `Renewed ${r.renewedYears || r.renewalPeriodYears || 1} Yrs (Receipt: ${r.receiptNumber || 'N/A'}, Expiry: ${r.newExpiryDate || r.validTill || ''})`,
    '',
    '',
    r.feeAmount || 0,
    r.status,
    r.operatorName,
  ]);

  const allValues = [headers, ...regRows, ...renRows];

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: 'A1',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: allValues },
  });
}

function addLog(username: string, role: any, action: any, details: string, ip: string = '127.0.0.1') {
  const newLog: ActivityLog = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    username,
    userRole: role,
    action,
    details,
    ipAddress: ip,
  };
  addMySQLLog(newLog).catch(console.error);
}

// User Management & Admin Route Protection Interfaces and Guards
export interface AuthenticatedRequest extends express.Request {
  user?: {
    id: string | number;
    username: string;
    role: string;
    name?: string;
  };
}

export let authenticateToken: (req: express.Request, res: express.Response, next: express.NextFunction) => void = (_req, _res, next) => next();

// Middleware for Admin Only Routes
export function requireAdmin(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Unauthorized: Authentication required' });
  }
  const role = String(req.user.role || '').toUpperCase();
  if (role === 'ADMIN') {
    return next();
  }
  return res.status(403).json({ success: false, message: 'Access Denied: Admin privileges required' });
}

async function startServer() {
  let dbInitCompleted = false;
  let dbInitError: string | null = null;
  let dbInitPromise: Promise<void> = Promise.resolve();

  const startDbInitialization = () => {
    dbInitError = null;
    dbInitPromise = initMySQL()
      .then(() => {
        dbInitCompleted = true;
        dbInitError = null;
      })
      .catch((err: any) => {
        dbInitCompleted = false;
        dbInitError = err?.message || String(err);
        console.error('====================================================');
        console.error('[DATABASE INIT ERROR] TiDB connection failed:');
        console.error(dbInitError);
        console.error('====================================================');
      });
    return dbInitPromise;
  };

  // Start TiDB initialization in parallel so port 3000 binds immediately
  startDbInitialization();

  const app = express();
  const defaultJsonParser = express.json({ limit: '10mb' });
  const pdfEditorJsonParser = express.json({ limit: '40mb' });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/pdf-editor')) {
      return pdfEditorJsonParser(req, res, next);
    }
    return defaultJsonParser(req, res, next);
  });

  // Basic Security Headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // In-memory rate limiter for POST /api/auth/login (max 10 attempts per 15 minutes per IP)
  const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
  const LOGIN_RATE_MAX_ATTEMPTS = 10;
  const loginAttemptsMap = new Map<string, { count: number; resetAt: number }>();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of loginAttemptsMap.entries()) {
      if (now >= entry.resetAt) {
        loginAttemptsMap.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref();

  function loginRateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
    const forwardedFor = req.headers['x-forwarded-for'];
    const clientIp =
      (Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0]
        : '')?.trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    const existing = loginAttemptsMap.get(clientIp);
    if (!existing || now >= existing.resetAt) {
      loginAttemptsMap.set(clientIp, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
      return next();
    }

    if (existing.count >= LOGIN_RATE_MAX_ATTEMPTS) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `खूप जास्त लॉगिन प्रयत्न झाले आहेत. कृपया ${Math.ceil(retryAfterSec / 60)} मिनिटांनंतर पुन्हा प्रयत्न करा (Too many login attempts. Please try again later).`,
      });
    }

    existing.count += 1;
    return next();
  }

  // JWT Secret & Token Generator
  // ISSUE 2 FIX: Read secret strictly from process.env.JWT_SECRET (NO hardcoded fallback)
  const rawJwtSecret = process.env.JWT_SECRET?.trim();
  if (!rawJwtSecret) {
    console.error('====================================================');
    console.error('[FATAL SECURITY ERROR] Server startup aborted:');
    console.error('JWT_SECRET environment variable is missing or empty.');
    console.error('Please configure a secure JWT_SECRET in your .env or server environment.');
    console.error('====================================================');
    process.exit(1);
  }
  const JWT_SECRET: string = rawJwtSecret;

  function generateJwtToken(user: { id: string | number; username: string; role: string; name?: string }): string {
    return jwt.sign(
      {
        id: String(user.id),
        username: user.username,
        role: user.role,
        name: user.name || user.username,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
  }

  // ============================================================================
  // JWT-BASED AUTHENTICATION MIDDLEWARE: COMPLETE ROUTE PROTECTION
  // ISSUE 1 FIX: Eliminates all insecure header-based authentication and Admin bypasses.
  // All protected API routes strictly require a valid JWT Bearer token verified against TiDB.
  // ============================================================================
  async function jwtAuthMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
    const fullPath = (req.originalUrl || req.url || req.path || '').split('?')[0];
    const reqMethod = req.method.toUpperCase();

    // Whitelist public and system routes (strictly minimal)
    const isPublic =
      fullPath === '/api/auth/login' ||
      fullPath === '/api/health' ||
      (fullPath === '/api/settings' && reqMethod === 'GET') ||
      fullPath === '/api/iwbms/worker/heartbeat' ||
      fullPath === '/api/iwbms/jobs/next' ||
      /^\/api\/iwbms\/jobs\/[^/]+\/(complete|fail)$/.test(fullPath);

    if (isPublic) {
      return next();
    }

    // Direct unauthenticated URL requests without valid Authorization header are blocked
    let token = '';
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    } else if (req.headers['x-auth-token']) {
      token = String(req.headers['x-auth-token']).trim();
    } else if (
      fullPath === '/api/events' &&
      reqMethod === 'GET' &&
      typeof req.query?.token === 'string' &&
      req.query.token.trim().length > 0
    ) {
      // Exclusively allow ?token=<jwt> on GET /api/events since browser EventSource cannot set custom headers
      token = req.query.token.trim();
    }

    // ISSUE 1 FIX: Unauthenticated requests without a JWT must return HTTP 401
    // NEVER fall back to x-user-id or x-user-username headers!
    if (!token) {
      return res.status(401).json({
        error: 'अनधिकृत प्रवेश: वैध ऑथेंटिकेशन टोकन आवश्यक आहे (Unauthorized: Valid JWT Bearer token required).',
        code: 'AUTH_TOKEN_REQUIRED'
      });
    }

    // Verify token signature and expiration
    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err: any) {
      return res.status(401).json({
        error: 'सत्र समाप्त झाले आहे किंवा टोकन अवैध आहे. कृपया पुन्हा लॉगिन करा (Unauthorized: Invalid or expired token).',
        code: 'AUTH_TOKEN_INVALID'
      });
    }

    if (!decoded || !decoded.id) {
      return res.status(401).json({
        error: 'अवैध टोकन पेलोड (Unauthorized: Invalid token payload).',
        code: 'AUTH_TOKEN_MALFORMED'
      });
    }

    // ISSUE 1 FIX: Fetch and verify the actual user and role directly from the database (single-row indexed lookup)
    try {
      const dbUser = await getMySQLUserById(String(decoded.id));

      if (!dbUser) {
        return res.status(401).json({
          error: 'वापरकर्ता अस्तित्वात नाही (Unauthorized: User no longer exists in database).',
          code: 'AUTH_USER_NOT_FOUND'
        });
      }

      if (dbUser.status === 'disabled') {
        return res.status(403).json({
          error: 'हे खाते प्रशासकाकडून निष्क्रिय करण्यात आले आहे (Forbidden: Account disabled by administrator).',
          code: 'ACCOUNT_DISABLED'
        });
      }

      // Attach authoritative user from database to request (role cannot be forged)
      (req as any).user = {
        id: String(dbUser.id),
        username: dbUser.username,
        mobile: dbUser.mobile,
        email: dbUser.email,
        role: String(dbUser.role || 'operator').toLowerCase(),
        name: dbUser.name || dbUser.username,
        photoUrl: dbUser.photoUrl,
        permissions: dbUser.permissions,
        status: dbUser.status,
        createdAt: dbUser.createdAt,
        lastLogin: dbUser.lastLogin,
      };

      return next();
    } catch (dbErr: any) {
      console.error('[jwtAuthMiddleware DB Error]', dbErr);
      return res.status(500).json({
        error: 'ऑथेंटिकेशन सर्व्हर त्रुटी (Authentication verification error).',
        code: 'AUTH_SERVER_ERROR'
      });
    }
  }

  authenticateToken = jwtAuthMiddleware;

  // Ensure TiDB pool is initialized before serving DB-backed /api/* routes (except /api/health)
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') {
      return next();
    }
    if (!dbInitCompleted) {
      if (dbInitError) {
        await startDbInitialization();
      } else {
        await dbInitPromise;
      }
    }
    if (!isMySQLConnected()) {
      return res.status(503).json({
        error: dbInitError || 'Database connection is initializing. Please retry shortly.',
      });
    }
    return next();
  });

  app.use('/api', jwtAuthMiddleware);

  // ============================================================================
  // REAL-TIME SERVER-SENT EVENTS (SSE) BROADCASTER & NO-STORE CACHE HEADERS
  // Zero external dependencies: streams live entity-change events to all open clients.
  // ============================================================================
  const sseClients = new Set<express.Response>();

  function broadcastDataChange(entity: string, action: string = 'update', meta?: Record<string, any>) {
    if (sseClients.size === 0) return;
    const payload = JSON.stringify({
      entity,
      action,
      ts: Date.now(),
      ...(meta || {}),
    });
    const frame = `event: change\ndata: ${payload}\n\n`;
    for (const client of sseClients) {
      if (client.writableEnded || client.destroyed) {
        sseClients.delete(client);
        continue;
      }
      try {
        client.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  // Keep SSE connections alive across Render / reverse proxies (every 25s)
  const sseHeartbeatInterval = setInterval(() => {
    if (sseClients.size === 0) return;
    for (const client of sseClients) {
      if (client.writableEnded || client.destroyed) {
        sseClients.delete(client);
        continue;
      }
      try {
        client.write(': ping\n\n');
      } catch {
        sseClients.delete(client);
      }
    }
  }, 25_000);
  if (typeof sseHeartbeatInterval.unref === 'function') {
    sseHeartbeatInterval.unref();
  }

  function mapApiWriteToEntities(reqPath: string, method: string): { entities: string[]; action: string } | null {
    const p = (reqPath || '').replace(/\/+$/, '');
    const m = method.toUpperCase();

    // Exclude auth, read-only lookup, and high-frequency worker polling routes
    if (
      p === '/auth/login' ||
      p === '/auth/logout' ||
      p === '/verify-mh-live' ||
      p === '/iwbms/worker/heartbeat' ||
      p === '/iwbms/jobs/next' ||
      p.startsWith('/ai/') ||
      p.startsWith('/ocr')
    ) {
      return null;
    }

    const action =
      m === 'DELETE' || p.endsWith('/delete') || p.includes('/bulk-delete') || p.endsWith('/clear')
        ? 'delete'
        : m === 'POST'
          ? 'create'
          : 'update';

    if (p.startsWith('/registrations')) {
      return {
        entities: ['registrations', 'income-collections', 'material-distributions', 'whatsapp-group', 'activity-logs'],
        action,
      };
    }
    if (p.startsWith('/renewals')) {
      return {
        entities: ['renewals', 'income-collections', 'material-distributions', 'whatsapp-group', 'activity-logs'],
        action,
      };
    }
    if (p.startsWith('/claims') || p.startsWith('/claim-schemes') || p.startsWith('/claim-class-years')) {
      return { entities: ['claims', 'activity-logs'], action };
    }
    if (p.startsWith('/old-claims')) {
      return { entities: ['old-claims', 'activity-logs'], action };
    }
    if (
      p.startsWith('/claim-payments') ||
      p.startsWith('/adhikari-commissions') ||
      p.startsWith('/claim-list-payment-status') ||
      p.startsWith('/approvals') ||
      p.startsWith('/customer-commission')
    ) {
      return { entities: ['claim-payments', 'claims', 'activity-logs'], action };
    }
    if (p.startsWith('/material-distributions')) {
      return { entities: ['material-distributions', 'material-inventory', 'activity-logs'], action };
    }
    if (p.startsWith('/material-inventory')) {
      return { entities: ['material-inventory', 'activity-logs'], action };
    }
    if (p.startsWith('/whatsapp-group-trackings')) {
      return { entities: ['whatsapp-group', 'activity-logs'], action };
    }
    if (p.startsWith('/renewal-check')) {
      return { entities: ['renewal-check', 'renewals', 'activity-logs'], action };
    }
    if (p.startsWith('/followups')) {
      return { entities: ['followups'], action };
    }
    if (p.startsWith('/verification-reminders')) {
      return { entities: ['verification-reminders'], action };
    }
    if (p.startsWith('/persons') || p.startsWith('/verification-talukas')) {
      return { entities: ['persons', 'activity-logs'], action };
    }
    if (p.startsWith('/staff-attendance')) {
      return { entities: ['attendance', 'activity-logs'], action };
    }
    if (p.startsWith('/staff-salaries') || p.startsWith('/staff-salary-payments')) {
      return { entities: ['salaries', 'activity-logs'], action };
    }
    if (p.startsWith('/users') || p.startsWith('/sub-agents')) {
      return { entities: ['users', 'activity-logs'], action };
    }
    if (p.startsWith('/settings')) {
      return { entities: ['settings', 'activity-logs'], action };
    }
    if (p.startsWith('/activity-logs')) {
      return { entities: ['activity-logs'], action };
    }
    if (p.startsWith('/income-collections') || p.startsWith('/reports')) {
      return { entities: ['income-collections'], action };
    }
    if (p.startsWith('/iwbms')) {
      return { entities: ['iwbms', 'registrations', 'renewals', 'claims'], action };
    }
    if (p.startsWith('/pdf-editor')) {
      return { entities: ['pdf-editor'], action };
    }
    if (p.startsWith('/restore')) {
      return { entities: ['*'], action: 'restore' };
    }

    return null;
  }

  // Enforce no-store on all dynamic GET /api/* responses and broadcast changes after successful writes
  app.use('/api', (req, res, next) => {
    const method = req.method.toUpperCase();
    if (method === 'GET' && req.path !== '/events') {
      res.setHeader('Cache-Control', 'no-store');
    } else if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      const mapping = mapApiWriteToEntities(req.path, method);
      if (mapping && mapping.entities.length > 0) {
        res.on('finish', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            const actorId = (req as any).user?.id ? String((req as any).user.id) : undefined;
            for (const entity of mapping.entities) {
              broadcastDataChange(entity, mapping.action, actorId ? { actorId } : undefined);
            }
          }
        });
      }
    }
    next();
  });

  // Authenticated Server-Sent Events (SSE) stream for real-time cross-client sync
  app.get('/api/events', (req, res) => {
    if (!(req as any).user) {
      return res.status(401).json({
        error: 'अनधिकृत प्रवेश: वैध ऑथेंटिकेशन टोकन आवश्यक आहे (Unauthorized: Valid JWT token required).',
        code: 'AUTH_TOKEN_REQUIRED',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    sseClients.add(res);
    try {
      res.write(': connected\n\n');
      res.write(`event: ready\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`);
    } catch {
      sseClients.delete(res);
      return;
    }

    const cleanup = () => {
      sseClients.delete(res);
    };
    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  // Health check & status (Sanitized for Render uptime and public monitoring)
  app.get('/api/health', (_req, res) => {
    const isDbConnected = isMySQLConnected();
    const initializing = !dbInitCompleted && !dbInitError;
    const statusCode = isDbConnected || initializing ? 200 : 503;
    res.status(statusCode).json({
      status: isDbConnected ? 'ok' : initializing ? 'initializing' : 'unhealthy',
      app: 'OM DIGITAL E-SEVA KENDRA',
      database: {
        connected: isDbConnected,
        initializing,
      },
    });
  });

  // MySQL Status (Admin Only)
  app.get('/api/mysql/status', async (req, res) => {
    const perm = await checkUserPermission(req, 'adminOnly');
    if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
    res.json(getMySQLStatus());
  });

  // Technical Login Report PDF (Admin Only)
  app.get('/api/login-report-pdf', async (req, res) => {
    const perm = await checkUserPermission(req, 'adminOnly');
    if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
    const candidatePaths = [
      path.join(process.cwd(), 'private_reports', 'Login_System_Technical_Report.pdf'),
      path.join(__dirname_val, 'private_reports', 'Login_System_Technical_Report.pdf'),
      path.join(__dirname_val, '..', 'private_reports', 'Login_System_Technical_Report.pdf'),
    ];
    const filePath = candidatePaths.find((p) => fs.existsSync(p));
    if (filePath) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="Login_System_Technical_Report.pdf"');
      return res.sendFile(filePath);
    }
    return res.status(404).send('PDF not found');
  });

  // Helper to resolve or regenerate Audit Report PDF if missing
  function getAuditReportPdfPath(): string {
    const candidatePaths = [
      path.join(process.cwd(), 'private_reports', 'Complete_Software_Technical_Audit_Report.pdf'),
      path.join(__dirname_val, 'private_reports', 'Complete_Software_Technical_Audit_Report.pdf'),
      path.join(__dirname_val, '..', 'private_reports', 'Complete_Software_Technical_Audit_Report.pdf'),
    ];
    for (const p of candidatePaths) {
      if (fs.existsSync(p) && fs.statSync(p).size > 1000) {
        return p;
      }
    }
    // If not found, dynamically regenerate via child_process
    try {
      const scriptPath = path.join(process.cwd(), 'scripts', 'generate_audit_report_pdf.cjs');
      if (fs.existsSync(scriptPath)) {
        execSync(`node "${scriptPath}"`, { stdio: 'ignore' });
        const primary = path.join(process.cwd(), 'private_reports', 'Complete_Software_Technical_Audit_Report.pdf');
        if (fs.existsSync(primary)) return primary;
      }
    } catch (err) {
      console.error('[Generate Audit PDF Error]', err);
    }
    return candidatePaths[0];
  }

  // Unified Audit Report PDF Endpoint (Admin Only): supports both View (inline) and Download (attachment)
  const handleAuditReportPdf = async (req: express.Request, res: express.Response) => {
    const perm = await checkUserPermission(req, 'adminOnly');
    if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

    const pdfPath = getAuditReportPdfPath();
    if (!fs.existsSync(pdfPath)) {
      return res.status(404).send('Complete_Software_Technical_Audit_Report.pdf could not be found on server.');
    }

    const isDownload =
      req.path.endsWith('/download') ||
      req.query.download === 'true' ||
      req.query.download === '1' ||
      req.query.action === 'download';

    const stat = fs.statSync(pdfPath);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache');

    if (isDownload) {
      res.setHeader('Content-Disposition', 'attachment; filename="Complete_Software_Technical_Audit_Report.pdf"');
    } else {
      res.setHeader('Content-Disposition', 'inline; filename="Complete_Software_Technical_Audit_Report.pdf"');
    }

    return res.sendFile(pdfPath);
  };

  app.get('/api/audit-report-pdf', handleAuditReportPdf);
  app.get('/api/audit-report-pdf/view', handleAuditReportPdf);
  app.get('/api/audit-report-pdf/download', handleAuditReportPdf);

  // Auth Endpoints
  async function checkUserPermission(
    req: express.Request,
    requiredPerm:
      | 'canRegister'
      | 'canRenew'
      | 'canClaim'
      | 'canExport'
      | 'canSeeIwbmsChecker'
      | 'canSeeWhatsappGroup'
      | 'canManagePersons'
      | 'adminOnly'
      | 'canSeeSubAgentManagement'
      | 'canSeeClaimPayments'
      | 'canManageClaimPayments'
      | 'canManageCommissionSettings'
      | 'canManageExpenses'
      | 'canManageOfficerCommission'
      | 'canExportClaimPayments'
  ) {
    const user = (req as any).user;
    if (!user || !user.id) {
      return { allowed: false, status: 401, error: 'Unauthorized: Authentication required.' };
    }

    if (user.status === 'disabled') {
      return { allowed: false, status: 403, error: 'This operator account is disabled by Admin.' };
    }

    // Role is strictly derived from the verified database record loaded by jwtAuthMiddleware
    const userRole = String(user.role || '').toLowerCase();
    const isAdmin = userRole === 'admin';

    if (isAdmin) {
      return { allowed: true, user };
    }

    if (requiredPerm === 'adminOnly') {
      return { allowed: false, status: 403, error: 'Access Denied: Admin role required for this operation.' };
    }

    if (requiredPerm === 'canSeeSubAgentManagement') {
      if (user.permissions?.canSeeSubAgentManagement) {
        return { allowed: true, user };
      }
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for Sub-Agent Management.' };
    }

    if (requiredPerm === 'canManageCommissionSettings') {
      if (user.permissions?.canManageCommissionSettings) {
        return { allowed: true, user };
      }
      return { allowed: false, status: 403, error: 'Access Denied: Only Admin can modify Commission Settings.' };
    }

    // Sub-Agents permissions
    if (userRole === 'sub_agent') {
      if (requiredPerm === 'canRegister' || requiredPerm === 'canRenew' || requiredPerm === 'canClaim' || requiredPerm === 'canSeeClaimPayments' || requiredPerm === 'canManageClaimPayments') {
        return { allowed: true, user };
      }
      if (requiredPerm === 'canExport' || requiredPerm === 'canExportClaimPayments') {
        return (user.permissions?.canExport || user.permissions?.canExportClaimPayments)
          ? { allowed: true, user }
          : { allowed: false, status: 403, error: 'Access Denied: You do not have permission to export data.' };
      }
      return { allowed: false, status: 403, error: 'Access Denied for this module.' };
    }

    if (requiredPerm === 'canRegister' && !user.permissions?.canRegister) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for Registration module.' };
    }

    if (requiredPerm === 'canRenew' && !user.permissions?.canRenew) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for Renewal module.' };
    }

    if (requiredPerm === 'canClaim' && !user.permissions?.canClaim) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for Claim Management module.' };
    }

    if (requiredPerm === 'canExport' && !user.permissions?.canExport) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to export data.' };
    }

    if (requiredPerm === 'canSeeIwbmsChecker' && !user.permissions?.canSeeIwbmsChecker) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for IWBMS Status Checker.' };
    }

    if (requiredPerm === 'canSeeWhatsappGroup' && !user.permissions?.canSeeWhatsappGroup) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for WhatsApp Group Pending module.' };
    }

    if (requiredPerm === 'canManagePersons' && !(user.permissions?.canRegister || user.permissions?.canRenew || user.permissions?.canClaim)) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to manage persons.' };
    }

    if (requiredPerm === 'canSeeClaimPayments' && !user.permissions?.canSeeClaimPayments) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission for Claim Payments module.' };
    }

    if (requiredPerm === 'canManageClaimPayments' && !user.permissions?.canManageClaimPayments) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to manage Claim Payments.' };
    }

    if (requiredPerm === 'canManageExpenses' && !user.permissions?.canManageExpenses) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to manage Expenses.' };
    }

    if (requiredPerm === 'canManageOfficerCommission' && !user.permissions?.canManageOfficerCommission) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to manage Officer Commission.' };
    }

    if (requiredPerm === 'canExportClaimPayments' && !user.permissions?.canExportClaimPayments) {
      return { allowed: false, status: 403, error: 'Access Denied: You do not have permission to export Claim Payments.' };
    }

    return { allowed: true, user };
  }

  app.get('/api/auth/me', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser || !authUser.id) {
        return res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      }

      const user = await getMySQLUserById(String(authUser.id));

      if (!user) {
        return res.status(404).json({ error: 'User not found in database.' });
      }

      if (user.status === 'disabled') {
        return res.status(403).json({ error: 'User account is disabled.' });
      }

      res.json(user);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching current user' });
    }
  });

  app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
    try {
      const { usernameOrMobile, password } = req.body;
      if (!usernameOrMobile || typeof usernameOrMobile !== 'string' || !usernameOrMobile.trim()) {
        return res.status(400).json({ error: 'Please enter username or mobile number' });
      }
      if (!password || typeof password !== 'string' || !password.trim()) {
        return res.status(400).json({ error: 'Please enter your password' });
      }

      const mysqlUser = await authenticateMySQLUser(usernameOrMobile.trim(), password);
      if (mysqlUser) {
        if (mysqlUser.status === 'disabled') {
          return res.status(403).json({ error: 'This user account is currently disabled by Admin.' });
        }
        addLog(mysqlUser.username, mysqlUser.role, 'LOGIN', `User ${mysqlUser.name} (${mysqlUser.role}) logged in successfully via MySQL.`);
        const jwtToken = generateJwtToken(mysqlUser);
        return res.json({
          success: true,
          user: mysqlUser,
          token: jwtToken,
          database: 'mysql',
        });
      }

      return res.status(401).json({ error: 'Invalid username or password' });
    } catch (e: any) {
      return res.status(500).json({ error: 'Database error during authentication' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const { username, role } = req.body;
    if (username) {
      addLog(username, role || 'operator', 'LOGOUT', `User ${username} logged out.`);
    }
    res.json({ success: true });
  });

  app.post('/api/auth/change-password', async (req, res) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body;
      const authUser = (req as any).user;
      if (!authUser || !authUser.id) {
        return res.status(401).json({ error: 'वापरकर्ता सत्र सापडले नाही. कृपया पुन्हा लॉगिन करा.' });
      }

      // If body specifies a different userId, only an admin may change another user password
      let targetUserId = String(authUser.id);
      if (req.body.userId && String(req.body.userId) !== String(authUser.id)) {
        if (authUser.role !== 'admin') {
          return res.status(403).json({ error: 'Access Denied: Only Admin can change another user password.' });
        }
        targetUserId = String(req.body.userId);
      }

      if (!currentPassword) {
        return res.status(400).json({ error: 'कृपया सध्याचा चालू पासवर्ड प्रविष्ट करा (Current password required).' });
      }

      if (!newPassword || typeof newPassword !== 'string') {
        return res.status(400).json({ error: 'कृपया नवीन पासवर्ड प्रविष्ट करा (New password required).' });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'नवीन पासवर्ड किमान ८ अक्षरांचा असावा (New password must be at least 8 characters long).' });
      }

      if (newPassword !== confirmPassword) {
        return res.status(400).json({ error: 'नवीन पासवर्ड आणि कन्फर्म पासवर्ड मॅच होत नाहीत! (New passwords do not match!)' });
      }

      const result = await changeMySQLUserPassword(targetUserId, currentPassword, newPassword);
      if (!result.success) {
        return res.status(400).json({ error: result.error || 'Failed to update password' });
      }

      const logUser = authUser.username || targetUserId;
      addLog(logUser, authUser.role || 'user', 'PASSWORD_CHANGE', `User ${logUser} changed security password successfully.`);

      return res.json({ success: true, message: 'पासवर्ड यशस्वीरित्या बदलला गेला आहे! (Password updated successfully!)' });
    } catch (e: any) {
      console.error('Password change error:', e);
      return res.status(500).json({ error: e?.message || 'Error updating password' });
    }
  });

  // Fast Aggregated Dashboard Stats API
  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser || !authUser.id) {
        return res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      }
      const userIdFilter = authUser.role === 'sub_agent' ? String(authUser.id) : undefined;
      const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayIST();
      const stats = await getMySQLDashboardSummary(userIdFilter, targetDate);
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Dashboard stats error' });
    }
  });

  // Distinct From Sources API for high-performance autocomplete
  app.get('/api/from-sources', async (req, res) => {
    try {
      const type = typeof req.query.type === 'string' ? req.query.type : 'all';
      const search = typeof req.query.q === 'string' ? req.query.q : '';
      const sources = await getMySQLDistinctFromSources(type, search);
      res.json(sources);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching from sources' });
    }
  });

  // ============================================================================
  // GLOBAL PERSON / FROM SOURCES MANAGEMENT API
  // Shared person database with add, edit, delete, merge, and usage tracking
  // ============================================================================

  // 1. Get all persons with usage breakdown
  app.get('/api/persons', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const includeInactive = req.query.includeInactive === 'true';
      const persons = await getMySQLFromSourcesList(search, includeInactive);
      res.json(persons);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Failed to fetch persons list' });
    }
  });

  // 2. Check usage count for a single person name
  app.get('/api/persons/usage/:name', async (req, res) => {
    try {
      const name = req.params.name;
      const usage = await getPersonUsage(name);
      res.json(usage);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Failed to check person usage' });
    }
  });

  // 3. Add new person
  app.post('/api/persons', async (req, res) => {
    try {
      const user = (req as any).user;
      const name = req.body.name;
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'व्यक्तीचे नाव आवश्यक आहे (Person name is required).' });
      }

      const createdBy = user?.name || user?.username || 'Operator';
      const result = await addMySQLFromSource(name, createdBy);

      // Log activity
      try {
        addLog(
          user?.username || 'user',
          user?.role || 'operator',
          'PERSON_CREATE',
          `Added new person "${result.name}" (ID: ${result.id}) to global From sources`
        );
      } catch (_logErr) {}

      res.status(201).json({ success: true, person: result });
    } catch (e: any) {
      const msg = e?.message || 'Failed to add person';
      const status = msg.includes('already exists') || msg.includes('आधीच') ? 409 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // 4. Edit / Rename person
  app.put('/api/persons/:id?', async (req, res) => {
    try {
      const user = (req as any).user;
      const idOrOldName = req.params.id || req.body.id || req.body.oldName;
      const newName = req.body.newName || req.body.name;

      if (!idOrOldName || !idOrOldName.trim()) {
        return res.status(400).json({ error: 'बदलण्यासाठी व्यक्ती ओळख (ID किंवा जुने नाव) आवश्यक आहे.' });
      }
      if (!newName || !newName.trim()) {
        return res.status(400).json({ error: 'नवीन नाव आवश्यक आहे (New name is required).' });
      }

      const updatedBy = user?.name || user?.username || 'Operator';
      const result = await updateMySQLFromSourceName(idOrOldName, newName, updatedBy);

      // Log activity
      try {
        addLog(
          user?.username || 'user',
          user?.role || 'operator',
          'PERSON_EDIT',
          `Renamed person "${result.oldName}" to "${result.newName}". Updated ${result.affectedRecords} referencing records across tables.`
        );
      } catch (_logErr) {}

      res.json({ success: true, ...result });
    } catch (e: any) {
      const msg = e?.message || 'Failed to update person';
      const status = msg.includes('already exists') || msg.includes('वापरलेले') ? 409 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // 5. Delete, Archive, or Merge person
  app.delete('/api/persons/:id?', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManagePersons');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const user = perm.user;
      const idOrName = req.params.id || req.body.id || req.body.name || (req.query.name as string);
      const mergeIntoName = req.body.mergeInto || (req.query.mergeInto as string);
      const archiveOnly = req.body.archiveOnly === true || req.query.archiveOnly === 'true';

      if (!idOrName || !String(idOrName).trim()) {
        return res.status(400).json({ error: 'हटवण्यासाठी व्यक्ती ओळख आवश्यक आहे.' });
      }

      const result = await deleteMySQLFromSource(String(idOrName).trim(), {
        mergeIntoName: mergeIntoName ? String(mergeIntoName).trim() : undefined,
        archiveOnly,
        user: user?.name || user?.username || 'Operator',
      });

      // Log activity
      try {
        addLog(
          user?.username || 'user',
          user?.role || 'operator',
          result.action === 'merged' ? 'PERSON_MERGE' : 'PERSON_DELETE',
          `Person ${result.action} for "${idOrName}": ${result.message}`
        );
      } catch (_logErr) {}

      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Failed to delete/merge person' });
    }
  });

  // =========================================================================
  // VERIFICATION TALUKA MASTER MANAGEMENT API ENDPOINTS
  // =========================================================================

  // 1. Get all active Verification Talukas with usage breakdown (All authenticated users)
  app.get('/api/verification-talukas', async (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const talukas = await getMySQLVerificationTalukasList(search);
      res.json(talukas);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Failed to fetch Verification Talukas' });
    }
  });

  // 2. Add new Verification Taluka (Admin Only)
  app.post('/api/verification-talukas', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const user = perm.user;
      const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
      if (!rawName.trim()) {
        return res.status(400).json({ error: 'तालुक्याचे नाव आवश्यक आहे (Taluka name is required).' });
      }

      const createdBy = user?.name || user?.username || 'Admin';
      const taluka = await addMySQLVerificationTaluka(rawName, createdBy);

      try {
        addLog(
          user?.username || 'admin',
          user?.role || 'admin',
          'TALUKA_CREATE',
          `Added new Verification Taluka "${taluka.name}"`
        );
      } catch (_logErr) {}

      res.status(201).json({ success: true, taluka });
    } catch (e: any) {
      const msg = e?.message || 'Failed to add Taluka';
      const status = msg.includes('already exists') || msg.includes('आधीच') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // 3. Edit Verification Taluka name (Admin Only)
  app.put('/api/verification-talukas/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const user = perm.user;
      const id = String(req.params.id || '').trim();
      const rawName = typeof req.body?.name === 'string' ? req.body.name : '';

      if (!id) {
        return res.status(400).json({ error: 'Taluka ID is required.' });
      }
      if (!rawName.trim()) {
        return res.status(400).json({ error: 'तालुक्याचे नवीन नाव आवश्यक आहे (New Taluka name is required).' });
      }

      const result = await updateMySQLVerificationTaluka(id, rawName);

      try {
        addLog(
          user?.username || 'admin',
          user?.role || 'admin',
          'TALUKA_EDIT',
          `Renamed Verification Taluka "${result.oldName}" to "${result.newName}"`
        );
      } catch (_logErr) {}

      res.json({ success: true, taluka: result.record, oldName: result.oldName, newName: result.newName });
    } catch (e: any) {
      const msg = e?.message || 'Failed to update Taluka';
      const status = msg.includes('not found')
        ? 404
        : msg.includes('already exists') || msg.includes('आधीच')
        ? 409
        : 400;
      res.status(status).json({ error: msg });
    }
  });

  // 4. Safe Delete Verification Taluka (Admin Only - Blocked if in use)
  app.delete('/api/verification-talukas/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const user = perm.user;
      const id = String(req.params.id || '').trim();

      if (!id) {
        return res.status(400).json({ error: 'Taluka ID is required.' });
      }

      const result = await deleteMySQLVerificationTaluka(id);
      if (!result.deleted) {
        const parts: string[] = [];
        if (result.usage.registrations > 0) parts.push(`${result.usage.registrations} Registration`);
        if (result.usage.renewals > 0) parts.push(`${result.usage.renewals} Renewal`);
        if (result.usage.claims > 0) parts.push(`${result.usage.claims} Claim`);
        if (result.usage.oldClaims > 0) parts.push(`${result.usage.oldClaims} Old Claim`);
        if (result.usage.other > 0) parts.push(`${result.usage.other} Other`);
        return res.status(409).json({
          success: false,
          inUse: true,
          usage: result.usage,
          error: `"${result.name}" हा तालुका आधीच ${result.usage.total} नोंदींमध्ये वापरलेला आहे (${parts.join(', ')}). जुन्या नोंदी सुरक्षित ठेवण्यासाठी हा तालुका हटवता येणार नाही. (Taluka "${result.name}" is already in use in ${result.usage.total} existing record(s) and cannot be deleted.)`,
        });
      }

      try {
        addLog(
          user?.username || 'admin',
          user?.role || 'admin',
          'TALUKA_DELETE',
          `Deleted unused Verification Taluka "${result.name}"`
        );
      } catch (_logErr) {}

      res.json({
        success: true,
        message: `"${result.name}" तालुका यशस्वीरित्या हटवला गेला.`,
      });
    } catch (e: any) {
      const msg = e?.message || 'Failed to delete Taluka';
      const status = msg.includes('not found') ? 404 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // 6. Bulk Merge Duplicates
  app.post('/api/persons/merge', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManagePersons');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const user = perm.user;
      const { sources, target } = req.body;

      if (!Array.isArray(sources) || sources.length === 0) {
        return res.status(400).json({ error: 'विलीन करण्यासाठी डुप्लिकेट व्यक्तींची यादी आवश्यक आहे.' });
      }
      if (!target || !String(target).trim()) {
        return res.status(400).json({ error: 'राखून ठेवण्यासाठी लक्ष्य व्यक्ती (Target) आवश्यक आहे.' });
      }

      const result = await mergeDuplicateFromSources(sources, target, user?.name || user?.username || 'Operator');

      try {
        addLog(
          user?.username || 'user',
          user?.role || 'operator',
          'PERSON_MERGE',
          `Merged duplicate persons (${sources.join(', ')}) into "${target}". Affected records: ${result.affectedRecords}`
        );
      } catch (_logErr) {}

      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Failed to merge duplicates' });
    }
  });

  // Automatically fetch worker's already-assigned From value
  app.get('/api/workers/assigned-from/:mhNumber', async (req, res) => {
    try {
      const mhNumber = req.params.mhNumber as string;
      const assignedFrom = await getWorkerAssignedFrom(mhNumber);
      res.json({ mhNumber, assignedFrom: assignedFrom || 'OFFICE' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching worker assigned from' });
    }
  });

  // Fast Indexed Universal Search API
  app.get('/api/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category = typeof req.query.category === 'string' ? (req.query.category as any) : 'all';
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const fromSource = typeof req.query.fromSource === 'string' ? req.query.fromSource : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      const userId = (req.headers['x-user-id'] as string) || '';
      const userRole = (req.headers['x-user-role'] as string) || '';
      const userIdFilter = userRole === 'sub_agent' ? userId : undefined;

      const results = await searchMySQLUniversal(q, {
        category,
        taluka,
        status,
        fromSource,
        limit,
        userIdFilter,
      });
      res.json(results);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Search error' });
    }
  });

  // Registrations API
  app.get('/api/registrations', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const filterUserId = perm.user?.role === 'sub_agent' ? perm.user.id : undefined;
      const fromSource = typeof req.query.fromSource === 'string' ? req.query.fromSource : undefined;
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
      const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
      const oldDataFilter = typeof req.query.oldDataFilter === 'string' ? (req.query.oldDataFilter as any) : undefined;
      const verificationFromDate = typeof req.query.verificationFromDate === 'string' ? req.query.verificationFromDate : undefined;
      const verificationToDate = typeof req.query.verificationToDate === 'string' ? req.query.verificationToDate : undefined;

      const mysqlRegs = await getMySQLRegistrations(filterUserId, false, {
        fromSource,
        taluka,
        status,
        fromDate,
        toDate,
        oldDataFilter,
        verificationFromDate,
        verificationToDate,
      });
      res.json(mysqlRegs);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching registrations' });
    }
  });

  app.post('/api/registrations/bulk', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const records = Array.isArray(req.body.records)
        ? req.body.records
        : (Array.isArray(req.body.registrations)
          ? req.body.registrations
          : (Array.isArray(req.body) ? req.body : []));
      if (records.length === 0) return res.json({ success: true, count: 0, data: [] });

      const processed = records.map((r: any) => ({
        ...r,
        createdByUserId: perm.user?.id || r.createdByUserId || undefined,
        createdBy: perm.user?.name || perm.user?.username || r.createdBy || undefined,
        operatorName: (r.operatorName && String(r.operatorName).trim())
          ? String(r.operatorName).trim()
          : (perm.user?.name || perm.user?.username || 'Operator'),
      }));

      const inserted = await insertMySQLRegistrationsBulk(processed);
      res.json({ success: true, count: inserted.length, data: inserted });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Bulk registration error' });
    }
  });

  app.post('/api/registrations', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const currentSettings = await getMySQLSettings();
      const bodyData = { ...req.body };
      delete bodyData.id;
      delete bodyData['Sr No'];
      delete bodyData['SR NO'];
      delete bodyData['ID'];

      const isOldData = Boolean(req.body.isOldData);
      const newRegData: WorkerRegistration = {
        ...bodyData,
        registrationDate: req.body.registrationDate || new Date().toISOString().split('T')[0],
        status: req.body.status || 'Active',
        feePaid: req.body.feePaid || currentSettings?.registrationFee || 100,
        paymentAmount: req.body.paymentAmount !== undefined && req.body.paymentAmount !== '' && !isNaN(Number(req.body.paymentAmount)) 
          ? Number(req.body.paymentAmount) 
          : (req.body.paymentMode === 'N/A' ? 0 : undefined),
        paymentMode: req.body.paymentMode === 'Online' ? 'Online' : (req.body.paymentMode === 'N/A' ? 'N/A' : 'Cash'),
        mhNumber: req.body.mhNumber || '',
        createdByUserId: perm.user?.id || req.body.createdByUserId || undefined,
        createdBy: perm.user?.name || perm.user?.username || req.body.createdBy || undefined,
        operatorName: (req.body.operatorName && String(req.body.operatorName).trim())
          ? String(req.body.operatorName).trim()
          : (perm.user?.name || perm.user?.username || 'Operator'),
        isOldData: isOldData,
        remarks: req.body.remarks !== undefined ? req.body.remarks : (isOldData ? 'OLD DATA ENTRY — Historical record entered into software later.' : undefined),
      };

      const googleAccessToken = (req.headers['x-google-access-token'] as string) || req.body.googleAccessToken;
      if (googleAccessToken) {
        savedGoogleAccessToken = googleAccessToken;
      }

      const savedReg = await createMySQLRegistration(newRegData);
      appendRegistrationToSheet(savedReg, googleAccessToken);
      addLog(
        savedReg.operatorName || 'System',
        (perm.user?.role as any) || 'operator',
        'REGISTRATION_CREATE',
        `Registered worker ${savedReg.workerName} (${savedReg.mhNumber}) in Taluka ${savedReg.taluka}.${perm.user?.role === 'sub_agent' ? ' (Sub-Agent entry)' : ''}`
      );

      // Auto sync with Income Collection if amount is valid
      await syncIncomeCollectionRecord({
        sourceType: 'Registration',
        sourceId: String(savedReg.id),
        workerName: savedReg.workerName,
        mhNumber: savedReg.mhNumber || '',
        paymentDate: savedReg.registrationDate || new Date().toISOString().split('T')[0],
        paymentAmount: savedReg.paymentAmount,
        paymentMode: savedReg.paymentMode,
        operatorName: savedReg.operatorName || 'Operator',
        taluka: savedReg.taluka || '',
        createdByUserId: perm.user?.id || savedReg.createdByUserId,
        createdByUserRole: perm.user?.role,
      });

      res.status(201).json(savedReg);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error creating registration' });
    }
  });

  app.put('/api/registrations/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const updatePayload = {
        ...req.body,
        updatedBy: perm.user?.name || perm.user?.username || 'Operator',
      };
      const updated = await updateMySQLRegistration(id, updatePayload);
      addLog(
        req.body.operatorName || 'Admin',
        'admin',
        'REGISTRATION_EDIT',
        `Updated registration record ${id}.`
      );

      const finalRecord = updated || { id, ...req.body };
      await syncIncomeCollectionRecord({
        sourceType: 'Registration',
        sourceId: String(id),
        workerName: finalRecord.workerName,
        mhNumber: finalRecord.mhNumber || '',
        paymentDate: finalRecord.registrationDate || new Date().toISOString().split('T')[0],
        paymentAmount: finalRecord.paymentAmount,
        paymentMode: finalRecord.paymentMode,
        operatorName: finalRecord.operatorName || 'Operator',
        taluka: finalRecord.taluka || '',
        createdByUserId: perm.user?.id || finalRecord.createdByUserId,
        createdByUserRole: perm.user?.role,
      });

      res.json(finalRecord);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating registration' });
    }
  });

  app.delete('/api/registrations/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await deleteIncomeCollectionBySource('Registration', id);
      await deleteMySQLRegistration(id);
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'REGISTRATION_DELETE',
        `Deleted registration ${id}.`
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting registration' });
    }
  });

  app.post('/api/registrations/bulk-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRegister');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const ids: string[] = Array.isArray(req.body.ids) ? req.body.ids.filter(Boolean) : [];
      if (ids.length === 0) {
        return res.status(400).json({ error: 'No registration IDs provided' });
      }

      for (const id of ids) {
        await deleteIncomeCollectionBySource('Registration', id);
      }
      const count = await deleteMySQLRegistrationsBulk(ids);
      addLog(
        (req.query.operator as string) || perm.user?.username || 'Admin',
        'admin',
        'REGISTRATION_DELETE',
        `Bulk deleted ${ids.length} registration records.`
      );
      res.json({ success: true, count });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error bulk deleting registrations' });
    }
  });

  app.delete('/api/registrations', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLRegistrations();
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'REGISTRATION_CLEAR',
        'Cleared all registration entries.'
      );
      res.json({ success: true, message: 'All registrations cleared.' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error clearing registrations' });
    }
  });

  // Renewals API
  app.get('/api/renewals/history', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const mhNumber = req.query.mhNumber as string;
      const aadhaarNumber = req.query.aadhaarNumber as string;
      const mobileNumber = req.query.mobileNumber as string;
      const identifier = req.query.identifier as string;

      let searchMh = mhNumber;
      let searchAadhaar = aadhaarNumber;
      let searchMobile = mobileNumber;

      if (identifier && !searchMh && !searchAadhaar && !searchMobile) {
        const clean = identifier.trim();
        if (/^MH/i.test(clean)) {
          searchMh = clean;
        } else if (/^\d{12}$/.test(clean)) {
          searchAadhaar = clean;
        } else if (/^\d{10}$/.test(clean)) {
          searchMobile = clean;
        } else {
          searchMh = clean;
        }
      }

      const history = await getWorkerRenewalHistory({
        mhNumber: searchMh,
        aadhaarNumber: searchAadhaar,
        mobileNumber: searchMobile,
      });

      res.json(history);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching renewal history' });
    }
  });

  app.get('/api/renewals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const filterUserId = perm.user?.role === 'sub_agent' ? perm.user.id : undefined;
      const fromSource = typeof req.query.fromSource === 'string' ? req.query.fromSource : undefined;
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
      const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
      const oldDataFilter = typeof req.query.oldDataFilter === 'string' ? (req.query.oldDataFilter as any) : undefined;
      const verificationFromDate = typeof req.query.verificationFromDate === 'string' ? req.query.verificationFromDate : undefined;
      const verificationToDate = typeof req.query.verificationToDate === 'string' ? req.query.verificationToDate : undefined;

      const mysqlRenewals = await getMySQLRenewals(filterUserId, false, {
        fromSource,
        taluka,
        status,
        fromDate,
        toDate,
        oldDataFilter,
        verificationFromDate,
        verificationToDate,
      });
      res.json(mysqlRenewals);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching renewals' });
    }
  });

  app.post('/api/renewals/bulk', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      const records = Array.isArray(req.body.records) ? req.body.records : (Array.isArray(req.body) ? req.body : []);
      if (records.length === 0) return res.json({ success: true, count: 0, data: [] });

      const processed = records.map((r: any) => ({
        ...r,
        createdByUserId: perm.user?.id || r.createdByUserId || undefined,
        createdBy: perm.user?.name || perm.user?.username || r.createdBy || undefined,
        operatorName: (r.operatorName && String(r.operatorName).trim())
          ? String(r.operatorName).trim()
          : (perm.user?.name || perm.user?.username || 'Operator'),
      }));

      const inserted = await insertMySQLRenewalsBulk(processed);
      res.json({ success: true, count: inserted.length, data: inserted });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Bulk renewal error' });
    }
  });

  app.post('/api/renewals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const rawMh = req.body.mhNumber ? String(req.body.mhNumber).trim() : '';
      const rawAadhaar = req.body.aadhaarNumber ? String(req.body.aadhaarNumber).trim() : '';
      const rawMobile = req.body.mobileNumber ? String(req.body.mobileNumber).trim() : '';

      const targetYear = req.body.renewalYear
        ? normalizeRenewalYear(req.body.renewalYear)
        : getFinancialYearFromDate(req.body.renewalDate);

      // Check duplicate renewal for targetYear (skip if allowDuplicate is confirmed)
      if ((rawMh || rawAadhaar || rawMobile) && !req.body.allowDuplicate && !req.body.forceSave) {
        const dupCheck = await checkDuplicateRenewal({
          mhNumber: rawMh,
          aadhaarNumber: rawAadhaar,
          mobileNumber: rawMobile,
          renewalYear: targetYear,
          excludeId: req.body.id || undefined,
        });

        if (dupCheck.isDuplicate) {
          return res.status(400).json({
            error: `This renewal year (${targetYear}) is already completed. (या कामगारासाठी ${targetYear} या वर्षाचे नूतनीकरण आधीच पूर्ण झाले आहे!)`,
            isDuplicate: true,
            existingRenewal: dupCheck.existingRenewal,
          });
        }
      }

      const currentSettings = await getMySQLSettings();
      const generateUniqueRenewalId = () => {
        const year = new Date().getFullYear();
        const ts = Date.now().toString(36).toUpperCase();
        const rnd = Math.random().toString(36).substring(2, 8).toUpperCase();
        return `REN-${year}-${ts}-${rnd}`;
      };

      const isOldData = Boolean(req.body.isOldData);
      const newRenewal: WorkerRenewal = {
        ...req.body,
        id: (req.body.id && typeof req.body.id === 'string' && req.body.id.trim().length > 0)
          ? req.body.id.trim()
          : generateUniqueRenewalId(),
        renewalDate: req.body.renewalDate || new Date().toISOString().split('T')[0],
        renewalYear: targetYear,
        aadhaarNumber: rawAadhaar || undefined,
        status: req.body.status || 'Pending',
        feeAmount: req.body.feeAmount || currentSettings?.renewalFee || 50,
        paymentAmount: req.body.paymentAmount !== undefined && req.body.paymentAmount !== '' && !isNaN(Number(req.body.paymentAmount)) 
          ? Number(req.body.paymentAmount) 
          : (req.body.paymentMode === 'N/A' ? 0 : undefined),
        paymentMode: req.body.paymentMode === 'Online' ? 'Online' : (req.body.paymentMode === 'N/A' ? 'N/A' : 'Cash'),
        createdByUserId: perm.user?.id || req.body.createdByUserId || undefined,
        createdBy: perm.user?.name || perm.user?.username || req.body.createdBy || undefined,
        operatorName: (req.body.operatorName && String(req.body.operatorName).trim())
          ? String(req.body.operatorName).trim()
          : (perm.user?.name || perm.user?.username || 'Operator'),
        isOldData: isOldData,
        remarks: req.body.remarks !== undefined ? req.body.remarks : (isOldData ? 'OLD DATA ENTRY — Historical record entered into software later.' : undefined),
      };

      const googleAccessToken = (req.headers['x-google-access-token'] as string) || req.body.googleAccessToken;
      if (googleAccessToken) {
        savedGoogleAccessToken = googleAccessToken;
      }

      const savedRenewal = await createMySQLRenewal(newRenewal);
      appendRenewalToSheet(savedRenewal, googleAccessToken);
      addLog(
        savedRenewal.operatorName || 'System',
        (perm.user?.role as any) || 'operator',
        'RENEWAL_CREATE',
        `Processed renewal ${savedRenewal.id} (${savedRenewal.renewalYear}) for MH No: ${savedRenewal.mhNumber} (${savedRenewal.workerName}). Status: ${savedRenewal.status}${perm.user?.role === 'sub_agent' ? ' (Sub-Agent entry)' : ''}`
      );

      // Auto sync with Income Collection if amount is valid
      await syncIncomeCollectionRecord({
        sourceType: 'Renewal',
        sourceId: String(savedRenewal.id),
        workerName: savedRenewal.workerName,
        mhNumber: savedRenewal.mhNumber || '',
        paymentDate: savedRenewal.renewalDate || new Date().toISOString().split('T')[0],
        paymentAmount: savedRenewal.paymentAmount,
        paymentMode: savedRenewal.paymentMode,
        operatorName: savedRenewal.operatorName || 'Operator',
        taluka: savedRenewal.taluka || '',
        createdByUserId: perm.user?.id || savedRenewal.createdByUserId,
        createdByUserRole: perm.user?.role,
      });

      res.status(201).json(savedRenewal);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error creating renewal' });
    }
  });

  app.put('/api/renewals/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const updatePayload = {
        ...req.body,
        updatedBy: perm.user?.name || perm.user?.username || 'Operator',
      };
      const updated = await updateMySQLRenewal(id, updatePayload);
      addLog(
        req.body.operatorName || 'Admin',
        'admin',
        'RENEWAL_EDIT',
        `Updated renewal record ${id}. Status set to: ${req.body.status || updated?.status}`
      );

      const finalRecord = updated || { id, ...req.body };
      await syncIncomeCollectionRecord({
        sourceType: 'Renewal',
        sourceId: String(id),
        workerName: finalRecord.workerName,
        mhNumber: finalRecord.mhNumber || '',
        paymentDate: finalRecord.renewalDate || new Date().toISOString().split('T')[0],
        paymentAmount: finalRecord.paymentAmount,
        paymentMode: finalRecord.paymentMode,
        operatorName: finalRecord.operatorName || 'Operator',
        taluka: finalRecord.taluka || '',
        createdByUserId: perm.user?.id || finalRecord.createdByUserId,
        createdByUserRole: perm.user?.role,
      });

      res.json(finalRecord);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating renewal' });
    }
  });

  app.delete('/api/renewals/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await deleteIncomeCollectionBySource('Renewal', id);
      await deleteMySQLRenewal(id);
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'RENEWAL_EDIT',
        `Deleted renewal record ${id}.`
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting renewal' });
    }
  });

  app.post('/api/renewals/bulk-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canRenew');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const ids: string[] = Array.isArray(req.body.ids) ? req.body.ids.filter(Boolean) : [];
      if (ids.length === 0) {
        return res.status(400).json({ error: 'No renewal IDs provided' });
      }

      for (const id of ids) {
        await deleteIncomeCollectionBySource('Renewal', id);
      }
      const count = await deleteMySQLRenewalsBulk(ids);
      addLog(
        (req.query.operator as string) || perm.user?.username || 'Admin',
        'admin',
        'RENEWAL_EDIT',
        `Bulk deleted ${ids.length} renewal records.`
      );
      res.json({ success: true, count });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error bulk deleting renewals' });
    }
  });

  app.delete('/api/renewals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLRenewals();
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'RENEWAL_CLEAR',
        'Cleared all renewal entries.'
      );
      res.json({ success: true, message: 'All renewals cleared.' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error clearing renewals' });
    }
  });

  // Claims API
  app.get('/api/claims/worker-by-mh/:mhNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const mhNumber = req.params.mhNumber as string;
      const result = await getWorkerByMhNumber(mhNumber);
      if (!result.found) {
        return res.status(404).json({
          found: false,
          error: 'Worker not found in the software.',
          claimsHistory: result.claimsHistory || [],
        });
      }
      res.json(result);
    } catch (e: any) {
      console.error('Error finding worker by MH:', e);
      res.status(500).json({ error: e?.message || 'Error looking up worker by MH' });
    }
  });

  app.get('/api/claims/worker/:mhNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const mhNumber = req.params.mhNumber as string;
      const result = await getWorkerByMhNumber(mhNumber);
      res.json(result.claimsHistory || []);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching worker claims' });
    }
  });

  app.get('/api/claims/list/:listNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      if (perm.user?.role !== 'admin') {
        return res.status(403).json({ error: 'Only admin can view claims by list number.' });
      }

      const listNumber = req.params.listNumber as string;
      const result = await getClaimsByListNumber(listNumber);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching claims by list number' });
    }
  });

  app.get('/api/claims/worker-lookup', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const mhNumber = req.query.mhNumber as string;
      const mobileNumber = req.query.mobileNumber as string;
      const identifier = req.query.identifier as string;

      const result = await getWorkerClaimHistory({
        mhNumber,
        mobileNumber,
        identifier,
      });

      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error looking up worker claim details' });
    }
  });

  app.get('/api/claims', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const filterUserId = perm.user?.role === 'sub_agent' ? perm.user.id : undefined;
      const fromSource = typeof req.query.fromSource === 'string' ? req.query.fromSource : undefined;
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
      const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
      const financialYear = typeof req.query.financialYear === 'string' ? req.query.financialYear : undefined;
      const classYear = typeof req.query.classYear === 'string' ? req.query.classYear : undefined;
      const paymentMode = typeof req.query.paymentMode === 'string' ? req.query.paymentMode : undefined;
      const listNumber = typeof req.query.listNumber === 'string' ? req.query.listNumber : undefined;
      const scheme = typeof req.query.scheme === 'string' ? req.query.scheme : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;

      const mysqlClaims = await getMySQLClaims(filterUserId, false, {
        fromSource,
        taluka,
        status,
        fromDate,
        toDate,
        financialYear,
        classYear,
        paymentMode,
        listNumber,
        scheme,
        search,
      });
      res.json(mysqlClaims);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching claims' });
    }
  });

  // Scheme Master API (Dynamic Scheme System)
  app.get('/api/claim-schemes', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const includeInactive = req.query.includeInactive === 'true' || req.query.all === 'true';
      const schemes = await getMySQLClaimSchemes(includeInactive);
      res.json(schemes);
    } catch (e: any) {
      console.error('Error fetching claim schemes:', e);
      res.status(500).json({ error: e?.message || 'Error fetching claim schemes' });
    }
  });

  app.post('/api/claim-schemes', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const schemeName = String(req.body.schemeName || '').trim();
      const defaultAmount = Number(req.body.defaultAmount);

      if (!schemeName) {
        return res.status(400).json({ error: 'Scheme Name is required' });
      }
      if (isNaN(defaultAmount) || defaultAmount <= 0) {
        return res.status(400).json({ error: 'Default Claim Amount must be greater than 0' });
      }

      const createdBy = perm.user?.name || perm.user?.username || 'Admin';
      const scheme = await createMySQLClaimScheme({
        schemeName,
        defaultAmount,
        createdBy,
      });

      addLog(
        createdBy,
        (perm.user?.role as any) || 'admin',
        'SCHEME_CREATE',
        `Created claim scheme ${scheme.schemeName} with default amount ₹${scheme.defaultAmount}`
      );

      res.status(201).json(scheme);
    } catch (e: any) {
      console.error('Error creating claim scheme:', e);
      res.status(400).json({ error: e?.message || 'Error creating claim scheme' });
    }
  });

  app.patch('/api/claim-schemes/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const { schemeName, defaultAmount, isActive } = req.body;
      const updatedBy = perm.user?.name || perm.user?.username || 'Admin';

      const updated = await updateMySQLClaimScheme(id, {
        schemeName,
        defaultAmount,
        isActive,
        updatedBy,
      });

      if (!updated) {
        return res.status(404).json({ error: 'Scheme not found' });
      }

      addLog(
        updatedBy,
        (perm.user?.role as any) || 'admin',
        'SCHEME_UPDATE',
        `Updated claim scheme ${updated.schemeName}`
      );

      res.json(updated);
    } catch (e: any) {
      console.error('Error updating claim scheme:', e);
      res.status(400).json({ error: e?.message || 'Error updating claim scheme' });
    }
  });

  app.patch('/api/claim-schemes/:id/status', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : false;
      const updatedBy = perm.user?.name || perm.user?.username || 'Admin';

      const updated = await updateMySQLClaimScheme(id, {
        isActive,
        updatedBy,
      });

      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Error updating scheme status' });
    }
  });

  app.delete('/api/claim-schemes/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const updatedBy = perm.user?.name || perm.user?.username || 'Admin';

      const result = await deleteOrDeactivateMySQLClaimScheme(id, updatedBy);
      addLog(
        updatedBy,
        (perm.user?.role as any) || 'admin',
        'SCHEME_DELETE',
        result.message
      );

      res.json(result);
    } catch (e: any) {
      console.error('Error deleting scheme:', e);
      res.status(400).json({ error: e?.message || 'Error deleting scheme' });
    }
  });

  app.get('/api/schemes', async (_req, res) => {
    try {
      const schemes = await getMySQLClaimSchemes(false);
      res.json(schemes);
    } catch {
      res.json([]);
    }
  });

  // Claim Class / Year Management API
  app.get('/api/claim-class-years', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const list = await getMySQLClaimClassYears();
      res.json(list);
    } catch (e: any) {
      console.error('Error fetching claim class years:', e);
      res.status(500).json({ error: e?.message || 'Error fetching claim class years' });
    }
  });

  app.post('/api/claim-class-years', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(403).json({ error: 'फक्त Admin वापरकर्त्यांना Class / Year पर्याय जोडण्याची परवानगी आहे.' });
      }

      const name = String(req.body.name || '').trim();
      if (!name) {
        return res.status(400).json({ error: 'Class / Year नाव आवश्यक आहे.' });
      }

      const createdBy = perm.user?.name || perm.user?.username || 'Admin';
      const created = await addMySQLClaimClassYear(name, createdBy);

      addLog(
        createdBy,
        'admin',
        'CLASS_YEAR_CREATE',
        `Added new Claim Class / Year option: ${created.name}`
      );

      res.status(201).json(created);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Error adding claim class year' });
    }
  });

  app.delete('/api/claim-class-years/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(403).json({ error: 'फक्त Admin वापरकर्त्यांना Class / Year पर्याय हटवण्याची परवानगी आहे.' });
      }

      const { id } = req.params;
      const operatorName = perm.user?.name || perm.user?.username || 'Admin';

      await deleteMySQLClaimClassYear(id);

      addLog(
        operatorName,
        'admin',
        'CLASS_YEAR_DELETE',
        `Deleted Claim Class / Year option ID: ${id}`
      );

      res.json({ success: true, message: 'Class / Year पर्याय यशस्वीरित्या हटवला.' });
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Error deleting claim class year' });
    }
  });

  app.post('/api/claims', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const body = req.body || {};

      // 1. MH Number Search / Verification (or Direct Manual Entry)
      const rawMh = String(body.mhNumber || '').trim().toUpperCase();
      if (!rawMh || !rawMh.startsWith('MH')) {
        return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
      }

      const numericPart = rawMh.substring(2);
      if (!/^\d*$/.test(numericPart) || numericPart.length < 12) {
        return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
      }
      if (numericPart.length > 12) {
        return res.status(400).json({ error: 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.' });
      }
      const mhNumber = `MH${numericPart}`;

      // Payment Mode (Mandatory: Online Payment or Offline Payment)
      const paymentMode = body.paymentMode ? String(body.paymentMode).trim() : '';
      if (!paymentMode || (paymentMode !== 'Online Payment' && paymentMode !== 'Offline Payment')) {
        return res.status(400).json({ error: 'कृपया Payment Mode निवडा.' });
      }

      // Check if worker exists in software (informational & auto-contact)
      const workerCheck = await getWorkerByMhNumber(mhNumber);
      const isManualEntry = Boolean(body.isManualEntry) || !workerCheck.found;

      // 4. Worker Name (Mandatory)
      const workerName = String(body.workerName || (workerCheck.found ? workerCheck.worker?.workerName : '') || '').trim();
      if (!workerName) {
        return res.status(400).json({ error: 'Worker Name is required.' });
      }

      // 3. Verification Date (Mandatory - Manual entry only)
      const verificationDate = body.verificationDate ? String(body.verificationDate).trim() : '';
      if (!verificationDate) {
        return res.status(400).json({ error: 'Please select Verification Date.' });
      }

      // 4. Taluka (Mandatory - Validated against DB-managed Verification Talukas)
      const rawTaluka = body.taluka ? String(body.taluka).trim() : '';
      const resolvedTaluka = await resolveValidVerificationTaluka(rawTaluka);
      if (!resolvedTaluka) {
        return res.status(400).json({ error: 'Please select a valid Verification Taluka.' });
      }
      const taluka = resolvedTaluka;

      // 5. Scheme 1 & Claim Amount 1 (Mandatory)
      const scheme1Name = String(body.scheme1Name || '').trim();
      const scheme1Id = String(body.scheme1Id || scheme1Name || '').trim();
      if (!scheme1Name) {
        return res.status(400).json({ error: 'Please select Scheme 1.' });
      }
      const rawAmt1 = Number(body.scheme1Amount);
      if (isNaN(rawAmt1) || rawAmt1 <= 0) {
        return res.status(400).json({ error: 'Claim Amount 1 must be a valid positive number.' });
      }
      const scheme1Amount = rawAmt1;

      // Class / Year 1 (Mandatory when Scheme 1 is selected)
      const classYear = body.classYear ? String(body.classYear).trim() : '';
      if (!classYear) {
        return res.status(400).json({ error: 'कृपया Scheme 1 साठी Class / Year 1 निवडा.' });
      }

      // 6. Scheme 2 & Claim Amount 2 (Optional: workers can apply for 1 or 2 schemes)
      const scheme2Name = String(body.scheme2Name || '').trim();
      const scheme2Id = scheme2Name ? String(body.scheme2Id || scheme2Name).trim() : '';
      let scheme2Amount = 0;
      let classYear2 = '';
      if (scheme2Name) {
        const rawAmt2 = Number(body.scheme2Amount);
        if (isNaN(rawAmt2) || rawAmt2 <= 0) {
          return res.status(400).json({ error: 'Claim Amount 2 must be a valid positive number when Scheme 2 is selected.' });
        }
        scheme2Amount = rawAmt2;

        // Class / Year 2 (Mandatory when Scheme 2 is selected)
        classYear2 = body.classYear2 ? String(body.classYear2).trim() : '';
        if (!classYear2) {
          return res.status(400).json({ error: 'कृपया Scheme 2 साठी Class / Year 2 निवडा.' });
        }
      }

      // 7. Total (Auto-calculated on backend: NEVER trust frontend total)
      const totalAmount = scheme1Amount + scheme2Amount;

      // 8. From (Mandatory)
      const fromSource = body.fromSource ? String(body.fromSource).trim() : '';
      if (!fromSource) {
        return res.status(400).json({ error: 'Please enter From.' });
      }

      // 9. Alternate Mobile Number (Mandatory: 10-digit Indian mobile number)
      const rawAltMobile = String(body.alternateMobileNumber || '').trim().replace(/\D/g, '');
      if (!rawAltMobile || rawAltMobile.length !== 10) {
        return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      }
      const alternateMobileNumber = rawAltMobile;

      // 10. Remarks (Mandatory: blank or whitespace-only not allowed)
      const remarks = String(body.remarks || '').trim();
      if (!remarks) {
        return res.status(400).json({ error: 'Please enter remarks.' });
      }

      // 11. Claim Date (Mandatory, default today)
      const claimDate = body.claimDate ? normalizeDateToYMD(body.claimDate) : new Date().toISOString().split('T')[0];
      if (!claimDate) {
        return res.status(400).json({ error: 'Please enter Claim Date.' });
      }

      // 12. Financial Year (Mandatory)
      const financialYear = String(body.financialYear || '').trim() || getFinancialYearFromDate(claimDate);
      if (!financialYear) {
        return res.status(400).json({ error: 'Please enter Financial Year.' });
      }

      // 13. List Number (Optional on creation; assigned once form is Approved)
      const listNumber = body.listNumber ? String(body.listNumber).trim() : undefined;
      const initialStatus = (body.status as any) || 'Pending';

      // 14. Duplicate Claim Protection (MH Number + Financial Year + Active/Approved Scheme)
      const dupCheck = await checkMySQLClaimDuplicate(mhNumber, financialYear, scheme1Name, scheme2Name);
      if (dupCheck.isDuplicate) {
        const ex = dupCheck.existingClaim;
        const blockedList =
          dupCheck.blockedSchemes && dupCheck.blockedSchemes.length > 0
            ? dupCheck.blockedSchemes.join(', ')
            : [scheme1Name, scheme2Name].filter(Boolean).join(', ');
        return res.status(409).json({
          error: `⚠️ This worker already has an active/approved (${ex?.status || 'Pending'}) claim for "${blockedList}" in FY ${financialYear}. Only Rejected claims/schemes can be re-entered.`,
          blockedSchemes: dupCheck.blockedSchemes,
          existingClaim: ex
            ? {
                id: ex.id,
                status: ex.status,
                claimDate: ex.claimDate,
                scheme1Name: ex.scheme1Name,
                scheme1Status: ex.scheme1Status,
                scheme2Name: ex.scheme2Name,
                scheme2Status: ex.scheme2Status,
                totalAmount: ex.totalAmount,
                listNumber: ex.listNumber,
                financialYear: ex.financialYear,
              }
            : undefined,
        });
      }

      // 15. Created By from authenticated user (Never trust frontend)
      const operatorName = perm.user?.name || perm.user?.username || 'Operator';
      const createdByUserId = perm.user?.id || undefined;
      const createdBy = operatorName;

      const newClaim: WorkerClaim = {
        id: `CLM-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 90)}`,
        mhNumber,
        workerName,
        taluka,
        scheme1Id: scheme1Id || 'sch-1',
        scheme1Name,
        scheme1Amount,
        scheme2Id: scheme2Id || 'sch-2',
        scheme2Name,
        scheme2Amount,
        totalAmount,
        mobileNumber: String(body.mobileNumber || workerCheck.worker?.mobileNumber || '').trim(),
        alternateMobileNumber,
        verificationDate,
        claimDate,
        financialYear,
        classYear,
        classYear2: classYear2 || undefined,
        paymentMode,
        listNumber: listNumber || undefined,
        fromSource,
        status: initialStatus,
        remarks,
        remarksHistory: [
          {
            date: new Date().toISOString(),
            operator: operatorName,
            action: 'CREATED',
            status: initialStatus,
            remarks,
          },
        ],
        operatorName,
        createdByUserId,
        createdBy,
        updatedBy: operatorName,
      };

      const savedClaim = await createMySQLClaim(newClaim);
      addLog(
        savedClaim.operatorName || 'System',
        (perm.user?.role as any) || 'operator',
        'CLAIM_SUBMIT',
        `Submitted claim ${savedClaim.id} for ${savedClaim.workerName} (MH: ${savedClaim.mhNumber}, List: ${savedClaim.listNumber}, Schemes: ${savedClaim.scheme1Name} + ${savedClaim.scheme2Name}, Total: ₹${savedClaim.totalAmount}, FY: ${savedClaim.financialYear}).`
      );

      res.status(201).json(savedClaim);
    } catch (e: any) {
      console.error('Error creating claim:', e);
      res.status(500).json({ error: e?.message || 'Error creating claim' });
    }
  });

  app.get('/api/claims/:id/payment-history', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const history = await checkClaimPaymentHistory(req.params.id);
      res.json({ success: true, ...history });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error checking claim payment history' });
    }
  });

  app.put('/api/claims/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const body = req.body || {};
      const currentClaims = await getMySQLClaims(undefined, true);
      const existing = currentClaims.find((c) => c.id === id);
      if (!existing) {
        return res.status(404).json({ error: 'Claim not found.' });
      }

      // From Source validation if supplied
      if (body.fromSource !== undefined) {
        const fromSource = String(body.fromSource).trim();
        if (!fromSource) {
          return res.status(400).json({ error: 'Please enter From.' });
        }
        body.fromSource = fromSource;
      }

      // Class / Year 1 and 2 validation if supplied
      if (body.classYear !== undefined) {
        body.classYear = String(body.classYear).trim() || null;
      }
      if (body.classYear2 !== undefined) {
        body.classYear2 = String(body.classYear2).trim() || null;
      }

      // Payment Mode validation if supplied
      if (body.paymentMode !== undefined) {
        const pm = String(body.paymentMode).trim();
        if (!pm || (pm !== 'Online Payment' && pm !== 'Offline Payment')) {
          return res.status(400).json({ error: 'कृपया Payment Mode निवडा.' });
        }
        body.paymentMode = pm;
      }

      // MH Number validation if supplied
      if (body.mhNumber !== undefined) {
        const rawMh = String(body.mhNumber || '').trim().toUpperCase();
        if (!rawMh.startsWith('MH')) {
          return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
        }
        const numericPart = rawMh.substring(2);
        if (!/^\d*$/.test(numericPart) || numericPart.length < 12) {
          return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
        }
        if (numericPart.length > 12) {
          return res.status(400).json({ error: 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.' });
        }
        body.mhNumber = `MH${numericPart}`;
      }

      // Backend recalculates Total before saving (preserve original scheme amounts)
      let s1Amt = body.scheme1Amount !== undefined ? Number(body.scheme1Amount) : existing.scheme1Amount;
      let s2Amt = body.scheme2Amount !== undefined ? (body.scheme2Amount !== '' ? Number(body.scheme2Amount) : 0) : (existing.scheme2Amount || 0);
      const totalAmount = Math.max(0, s1Amt) + Math.max(0, s2Amt);
      const hasScheme2 = Boolean(String(body.scheme2Name !== undefined ? body.scheme2Name : (existing.scheme2Name || '')).trim());

      const targetStatus = body.status || existing.status;
      const targetLower = String(targetStatus).toLowerCase();

      let scheme1Status = body.scheme1Status !== undefined ? body.scheme1Status : existing.scheme1Status;
      let scheme2Status = body.scheme2Status !== undefined ? (hasScheme2 ? body.scheme2Status : null) : (hasScheme2 ? existing.scheme2Status : null);
      let approvedAmount: number | null = 0;

      if (targetLower === 'rejected') {
        scheme1Status = 'Rejected';
        scheme2Status = hasScheme2 ? 'Rejected' : null;
        approvedAmount = 0;
      } else if (targetLower === 'pending' || targetLower === 'submitted' || targetLower === 'under scrutiny') {
        scheme1Status = 'Pending';
        scheme2Status = hasScheme2 ? 'Pending' : null;
        approvedAmount = 0;
      } else if (targetLower === 'approved' || targetLower === 'disbursed') {
        const s1Approved = String(scheme1Status || '').toLowerCase() === 'approved';
        const s2Approved = hasScheme2 && String(scheme2Status || '').toLowerCase() === 'approved';
        if ((scheme1Status !== undefined && scheme1Status !== null) || (scheme2Status !== undefined && scheme2Status !== null)) {
          approvedAmount = (s1Approved ? s1Amt : 0) + (s2Approved ? s2Amt : 0);
        } else if (body.approvedAmount !== undefined && body.approvedAmount !== null) {
          approvedAmount = Number(body.approvedAmount);
        } else if (existing.approvedAmount !== undefined && existing.approvedAmount !== null) {
          approvedAmount = Number(existing.approvedAmount);
        } else {
          // Do not assume old/unreviewed schemes are approved
          approvedAmount = null;
        }
      } else {
        approvedAmount = 0;
      }

      const approvalChanging =
        (body.status !== undefined && body.status !== existing.status) ||
        (body.scheme1Status !== undefined && body.scheme1Status !== existing.scheme1Status) ||
        (body.scheme2Status !== undefined && body.scheme2Status !== existing.scheme2Status) ||
        (approvedAmount !== null && existing.approvedAmount !== null && approvedAmount !== Number(existing.approvedAmount));

      if (approvalChanging) {
        const paymentHistory = await checkClaimPaymentHistory(id);
        if (paymentHistory.hasCompletedPayment) {
          if (perm.user?.role !== 'admin') {
            return res.status(403).json({
              error: 'या क्लेम किंवा शासकीय यादीचे पेमेंट/कमिशन आधीच जमा झाले आहे. पेमेंट हिस्ट्री संरक्षणासाठी फक्त Admin बदल करू शकतात.',
              paymentHistory,
            });
          }
          if (!body.confirmPaymentHistoryChange) {
            return res.status(409).json({
              error: 'या क्लेम/यादीचे पेमेंट आधीच पूर्ण किंवा जमा झाले आहे. मंजूरी स्थिती बदलल्यास जुने पेमेंट रेकॉर्ड जतन राहतील. कृपया Admin खात्री करून पुढे जा.',
              requiresConfirmation: true,
              paymentHistory,
            });
          }
        }
      }

      const operatorName = perm.user?.name || perm.user?.username || 'Operator';
      const remarksHistory = Array.isArray(existing.remarksHistory) ? [...existing.remarksHistory] : [];
      
      const isAmountChanged = existing.totalAmount !== totalAmount;
      const isSchemeStatusChanged =
        (scheme1Status !== existing.scheme1Status) || (scheme2Status !== existing.scheme2Status);
      if (body.remarks || isAmountChanged || isSchemeStatusChanged || (body.status && body.status !== existing.status)) {
        remarksHistory.push({
          date: new Date().toISOString(),
          operator: operatorName,
          action: isAmountChanged ? 'AMOUNT_CHANGE' : (body.status !== existing.status || isSchemeStatusChanged) ? 'STATUS_CHANGE' : 'UPDATED',
          status: body.status || existing.status || 'Submitted',
          remarks: body.remarks || (isAmountChanged ? `Amount updated to ₹${totalAmount}` : isSchemeStatusChanged ? `Scheme status updated (S1: ${scheme1Status || 'Pending'}, S2: ${scheme2Status || 'N/A'}, Approved: ₹${approvedAmount ?? 0})` : 'Claim updated'),
        });
      }

      const { confirmPaymentHistoryChange: _ignoreConfirm, ...cleanBody } = body;
      const updates: Partial<WorkerClaim> = {
        ...cleanBody,
        scheme1Amount: s1Amt,
        scheme2Amount: s2Amt,
        scheme1Status,
        scheme2Status,
        approvedAmount: approvedAmount === null ? undefined : approvedAmount,
        totalAmount,
        remarksHistory,
        updatedBy: operatorName,
      };

      await updateMySQLClaim(id, updates);
      addLog(
        operatorName,
        perm.user?.role || 'operator',
        'CLAIM_UPDATE',
        `Updated claim record ${id} for worker ${existing.workerName}. Total: ₹${totalAmount}, Approved: ₹${approvedAmount ?? 0} (S1: ${scheme1Status || 'N/A'}, S2: ${scheme2Status || 'N/A'})`
      );
      res.json({ success: true, id, ...updates, approvedAmount });
    } catch (e: any) {
      console.error('Error updating claim:', e);
      res.status(500).json({ error: e?.message || 'Error updating claim' });
    }
  });

  app.patch('/api/claims/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const body = req.body || {};
      const currentClaims = await getMySQLClaims(undefined, true);
      const existing = currentClaims.find((c) => c.id === id);
      if (!existing) {
        return res.status(404).json({ error: 'Claim not found.' });
      }

      // From Source validation if supplied
      if (body.fromSource !== undefined) {
        const fromSource = String(body.fromSource).trim();
        if (!fromSource) {
          return res.status(400).json({ error: 'Please enter From.' });
        }
        body.fromSource = fromSource;
      }

      // Class / Year 1 and 2 validation if supplied
      if (body.classYear !== undefined) {
        body.classYear = String(body.classYear).trim() || null;
      }
      if (body.classYear2 !== undefined) {
        body.classYear2 = String(body.classYear2).trim() || null;
      }

      // Payment Mode validation if supplied
      if (body.paymentMode !== undefined) {
        const pm = String(body.paymentMode).trim();
        if (!pm || (pm !== 'Online Payment' && pm !== 'Offline Payment')) {
          return res.status(400).json({ error: 'कृपया Payment Mode निवडा.' });
        }
        body.paymentMode = pm;
      }

      // MH Number validation if supplied
      if (body.mhNumber !== undefined) {
        const rawMh = String(body.mhNumber || '').trim().toUpperCase();
        if (!rawMh.startsWith('MH')) {
          return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
        }
        const numericPart = rawMh.substring(2);
        if (!/^\d*$/.test(numericPart) || numericPart.length < 12) {
          return res.status(400).json({ error: 'MH Number मध्ये नेमके 12 अंक असणे आवश्यक आहे.' });
        }
        if (numericPart.length > 12) {
          return res.status(400).json({ error: 'MH Number मध्ये 12 पेक्षा जास्त अंक टाकता येणार नाहीत.' });
        }
        body.mhNumber = `MH${numericPart}`;
      }

      let s1Amt = body.scheme1Amount !== undefined ? Number(body.scheme1Amount) : existing.scheme1Amount;
      let s2Amt = body.scheme2Amount !== undefined ? (body.scheme2Amount !== '' ? Number(body.scheme2Amount) : 0) : (existing.scheme2Amount || 0);
      const totalAmount = Math.max(0, s1Amt) + Math.max(0, s2Amt);
      const hasScheme2 = Boolean(String(body.scheme2Name !== undefined ? body.scheme2Name : (existing.scheme2Name || '')).trim());

      const targetStatus = body.status || existing.status;
      const targetLower = String(targetStatus).toLowerCase();

      let scheme1Status = body.scheme1Status !== undefined ? body.scheme1Status : existing.scheme1Status;
      let scheme2Status = body.scheme2Status !== undefined ? (hasScheme2 ? body.scheme2Status : null) : (hasScheme2 ? existing.scheme2Status : null);
      let approvedAmount: number | null = 0;

      if (targetLower === 'rejected') {
        scheme1Status = 'Rejected';
        scheme2Status = hasScheme2 ? 'Rejected' : null;
        approvedAmount = 0;
      } else if (targetLower === 'pending' || targetLower === 'submitted' || targetLower === 'under scrutiny') {
        scheme1Status = 'Pending';
        scheme2Status = hasScheme2 ? 'Pending' : null;
        approvedAmount = 0;
      } else if (targetLower === 'approved' || targetLower === 'disbursed') {
        const s1Approved = String(scheme1Status || '').toLowerCase() === 'approved';
        const s2Approved = hasScheme2 && String(scheme2Status || '').toLowerCase() === 'approved';
        if ((scheme1Status !== undefined && scheme1Status !== null) || (scheme2Status !== undefined && scheme2Status !== null)) {
          approvedAmount = (s1Approved ? s1Amt : 0) + (s2Approved ? s2Amt : 0);
        } else if (body.approvedAmount !== undefined && body.approvedAmount !== null) {
          approvedAmount = Number(body.approvedAmount);
        } else if (existing.approvedAmount !== undefined && existing.approvedAmount !== null) {
          approvedAmount = Number(existing.approvedAmount);
        } else {
          approvedAmount = null;
        }
      } else {
        approvedAmount = 0;
      }

      const approvalChanging =
        (body.status !== undefined && body.status !== existing.status) ||
        (body.scheme1Status !== undefined && body.scheme1Status !== existing.scheme1Status) ||
        (body.scheme2Status !== undefined && body.scheme2Status !== existing.scheme2Status) ||
        (approvedAmount !== null && existing.approvedAmount !== null && approvedAmount !== Number(existing.approvedAmount));

      if (approvalChanging) {
        const paymentHistory = await checkClaimPaymentHistory(id);
        if (paymentHistory.hasCompletedPayment) {
          if (perm.user?.role !== 'admin') {
            return res.status(403).json({
              error: 'या क्लेम किंवा शासकीय यादीचे पेमेंट/कमिशन आधीच जमा झाले आहे. पेमेंट हिस्ट्री संरक्षणासाठी फक्त Admin बदल करू शकतात.',
              paymentHistory,
            });
          }
          if (!body.confirmPaymentHistoryChange) {
            return res.status(409).json({
              error: 'या क्लेम/यादीचे पेमेंट आधीच पूर्ण किंवा जमा झाले आहे. मंजूरी स्थिती बदलल्यास जुने पेमेंट रेकॉर्ड जतन राहतील. कृपया Admin खात्री करून पुढे जा.',
              requiresConfirmation: true,
              paymentHistory,
            });
          }
        }
      }

      const operatorName = perm.user?.name || perm.user?.username || 'Operator';
      const remarksHistory = Array.isArray(existing.remarksHistory) ? [...existing.remarksHistory] : [];
      
      const isAmountChanged = existing.totalAmount !== totalAmount;
      const isSchemeStatusChanged =
        (scheme1Status !== existing.scheme1Status) || (scheme2Status !== existing.scheme2Status);
      if (body.remarks || isAmountChanged || isSchemeStatusChanged || (body.status && body.status !== existing.status)) {
        remarksHistory.push({
          date: new Date().toISOString(),
          operator: operatorName,
          action: isAmountChanged ? 'AMOUNT_CHANGE' : (body.status !== existing.status || isSchemeStatusChanged) ? 'STATUS_CHANGE' : 'UPDATED',
          status: body.status || existing.status || 'Submitted',
          remarks: body.remarks || (isAmountChanged ? `Amount updated to ₹${totalAmount}` : isSchemeStatusChanged ? `Scheme status updated (S1: ${scheme1Status || 'Pending'}, S2: ${scheme2Status || 'N/A'}, Approved: ₹${approvedAmount ?? 0})` : 'Claim updated'),
        });
      }

      const { confirmPaymentHistoryChange: _ignoreConfirm, ...cleanBody } = body;
      const updates: Partial<WorkerClaim> = {
        ...cleanBody,
        scheme1Amount: s1Amt,
        scheme2Amount: s2Amt,
        scheme1Status,
        scheme2Status,
        approvedAmount: approvedAmount === null ? undefined : approvedAmount,
        totalAmount,
        remarksHistory,
        updatedBy: operatorName,
      };

      await updateMySQLClaim(id, updates);
      res.json({ success: true, id, ...updates, approvedAmount });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating claim' });
    }
  });

  app.delete('/api/claims/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await deleteMySQLClaim(id);
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'CLAIM_DELETE',
        `Deleted claim record ${id}.`
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting claim' });
    }
  });

  app.post('/api/claims/bulk-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const ids: string[] = Array.isArray(req.body.ids) ? req.body.ids.filter(Boolean) : [];
      if (ids.length === 0) {
        return res.status(400).json({ error: 'No claim IDs provided' });
      }

      const count = await deleteMySQLClaimsBulk(ids);
      addLog(
        (req.query.operator as string) || perm.user?.username || 'Admin',
        'admin',
        'CLAIM_DELETE',
        `Bulk deleted ${ids.length} claim records.`
      );
      res.json({ success: true, count });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error bulk deleting claims' });
    }
  });

  app.post('/api/claims/bulk-status', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { ids, status, listNumber, remarks, confirmPaymentHistoryChange } = req.body || {};
      const validIds: string[] = Array.isArray(ids) ? ids.filter(Boolean) : [];
      if (validIds.length === 0) {
        return res.status(400).json({ error: 'No claim IDs provided.' });
      }
      if (!status) {
        return res.status(400).json({ error: 'Status is required.' });
      }

      const allClaims = await getMySQLClaims(undefined, true);
      const claimMap = new Map(allClaims.map((c) => [c.id, c]));

      for (const id of validIds) {
        const paymentHistory = await checkClaimPaymentHistory(id);
        if (paymentHistory.hasCompletedPayment) {
          if (perm.user?.role !== 'admin') {
            return res.status(403).json({
              error: `निवडलेल्या क्लेम (${id}) चे पेमेंट/कमिशन आधीच जमा आहे. पेमेंट हिस्ट्री संरक्षणासाठी फक्त Admin बदल करू शकतात.`,
              paymentHistory,
            });
          }
          if (!confirmPaymentHistoryChange) {
            return res.status(409).json({
              error: `निवडलेल्या क्लेम (${id}) चे पेमेंट आधीच पूर्ण/जमा झाले आहे. कृपया Admin खात्री करून पुढे जा.`,
              requiresConfirmation: true,
              paymentHistory,
            });
          }
        }
      }

      const operatorName = perm.user?.name || perm.user?.username || 'Operator';
      for (const id of validIds) {
        const existing = claimMap.get(id);
        const hasScheme2 = Boolean(String(existing?.scheme2Name || '').trim());
        const updates: Partial<WorkerClaim> = {
          status,
          updatedBy: operatorName,
        };
        if (status === 'Approved') {
          if (listNumber) updates.listNumber = String(listNumber).trim();
          // Preserve per-scheme status if already recorded; do not fabricate approval for unreviewed claims
        } else if (status === 'Rejected') {
          updates.scheme1Status = 'Rejected';
          updates.scheme2Status = hasScheme2 ? 'Rejected' : null;
          updates.approvedAmount = 0;
        } else if (status === 'Pending') {
          updates.scheme1Status = 'Pending';
          updates.scheme2Status = hasScheme2 ? 'Pending' : null;
          updates.approvedAmount = 0;
        }
        if (remarks) {
          updates.remarks = String(remarks).trim();
        }
        await updateMySQLClaim(id, updates);
      }

      addLog(
        operatorName,
        perm.user?.role || 'operator',
        'CLAIM_UPDATE',
        `Bulk updated status to "${status}" for ${validIds.length} claim(s)${listNumber ? ` with List Number #${listNumber}` : ''}.`
      );

      res.json({ success: true, count: validIds.length });
    } catch (e: any) {
      console.error('Error in bulk claim status update:', e);
      res.status(500).json({ error: e?.message || 'Error updating claims in bulk' });
    }
  });

  app.delete('/api/claims', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLClaims();
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'CLAIMS_CLEAR',
        'Reset all claims entries.'
      );
      res.json({ success: true, message: 'All claims reset successfully' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error resetting claims' });
    }
  });

  // Old Claims (जुना क्लेम डेटा Archive) API
  app.get('/api/old-claims', async (req, res) => {
    try {
      const fromSource = typeof req.query.fromSource === 'string' ? req.query.fromSource : undefined;
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const scheme = typeof req.query.scheme === 'string' ? req.query.scheme : undefined;
      const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
      const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;

      const oldClaims = await getMySQLOldClaims({
        fromSource,
        taluka,
        scheme,
        fromDate,
        toDate,
      });
      res.json(oldClaims);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching old claims' });
    }
  });

  app.post('/api/old-claims', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const newOldClaim: OldWorkerClaim = {
        ...req.body,
        id: req.body.id || `OLD-CLM-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        created_by: perm.user?.name || perm.user?.username || 'Operator',
      };

      const saved = await createMySQLOldClaim(newOldClaim);
      addLog(
        perm.user?.name || perm.user?.username || 'Operator',
        (perm.user?.role as any) || 'operator',
        'OLD_CLAIM_CREATE',
        `Added old claim record for ${saved.workerName} (${saved.mhNumber}) - Amount ₹${saved.totalAmount}`
      );
      res.status(201).json(saved);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error saving old claim' });
    }
  });

  app.post('/api/old-claims/bulk-import', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const claimsToImport = req.body.claims;
      if (!Array.isArray(claimsToImport) || claimsToImport.length === 0) {
        return res.status(400).json({ error: 'No claims data provided for import' });
      }

      const formattedClaims: OldWorkerClaim[] = claimsToImport.map((c: any, index: number) => ({
        id: c.id || `OLD-CLM-${Date.now()}-${index}-${Math.floor(100 + Math.random() * 900)}`,
        srNo: c.srNo ? Number(c.srNo) : index + 1,
        workerName: String(c.workerName || '').trim(),
        mhNumber: String(c.mhNumber || '').trim(),
        verificationDate: String(c.verificationDate || '').trim(),
        taluka: String(c.taluka || '').trim(),
        scheme1: String(c.scheme1 || 'E05').trim(),
        scheme2: c.scheme2 ? String(c.scheme2).trim() : '0',
        scheme1Amount: Number(c.scheme1Amount) || 0,
        scheme2Amount: Number(c.scheme2Amount) || 0,
        totalAmount: Number(c.totalAmount) || ((Number(c.scheme1Amount) || 0) + (Number(c.scheme2Amount) || 0)),
        fromSource: String(c.fromSource || 'OFFICE').trim(),
        mobileNumber: String(c.mobileNumber || '').trim(),
        formFill: c.formFill ? String(c.formFill).trim() : '',
        status: c.status || 'Old Record',
        remarks: c.remarks || '',
        created_by: perm.user?.name || perm.user?.username || 'Operator',
      }));

      const count = await insertMySQLOldClaimsBulk(formattedClaims);
      addLog(
        perm.user?.name || perm.user?.username || 'Operator',
        (perm.user?.role as any) || 'operator',
        'OLD_CLAIMS_IMPORT',
        `Imported ${count} old claim records via Excel/CSV import`
      );

      res.status(200).json({
        success: true,
        importedCount: count,
        message: `यशस्वीरित्या ${count} जुने क्लेम रेकॉर्ड्स सेव्ह झाले आहेत.`,
      });
    } catch (e: any) {
      console.error('Bulk import old claims error:', e);
      res.status(500).json({ error: e?.message || 'Error bulk importing old claims' });
    }
  });

  app.put('/api/old-claims/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await updateMySQLOldClaim(id, req.body);
      res.json({ success: true, message: 'Old claim record updated' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating old claim' });
    }
  });

  app.delete('/api/old-claims/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await deleteMySQLOldClaim(id);
      addLog(
        perm.user?.name || perm.user?.username || 'Operator',
        (perm.user?.role as any) || 'operator',
        'OLD_CLAIM_DELETE',
        `Deleted old claim record ID ${id}`
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting old claim' });
    }
  });

  app.post('/api/old-claims/bulk-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: 'No IDs provided' });
      }
      const count = await deleteMySQLOldClaimsBulk(ids);
      addLog(
        perm.user?.name || perm.user?.username || 'Operator',
        (perm.user?.role as any) || 'operator',
        'OLD_CLAIMS_BULK_DELETE',
        `Bulk deleted ${count} old claim records`
      );
      res.json({ success: true, count });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error bulk deleting old claims' });
    }
  });

  app.delete('/api/old-claims', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLOldClaims();
      addLog(
        (req.query.operator as string) || 'Admin',
        'admin',
        'OLD_CLAIMS_CLEAR',
        'Reset all old claims entries.'
      );
      res.json({ success: true, message: 'All old claims reset successfully' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error resetting old claims' });
    }
  });

  // Follow-ups API
  app.get('/api/followups', async (req, res) => {
    try {
      const mysqlFollowups = await getMySQLFollowups();
      res.json(mysqlFollowups);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching follow-ups' });
    }
  });

  app.post('/api/followups', async (req, res) => {
    try {
      const createdBy = req.body.createdBy || (req.headers['x-user-username'] as string) || 'Operator';
      const newFollowup = await createMySQLFollowup({
        ...req.body,
        createdBy,
      });
      addLog(
        createdBy,
        'operator',
        'FOLLOWUP_CREATE' as any,
        `Created follow-up for ${newFollowup.workerName || 'Worker'} on ${newFollowup.followupDate}`
      );
      res.status(201).json(newFollowup);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error creating follow-up' });
    }
  });

  app.put('/api/followups/:id/complete', async (req, res) => {
    try {
      const { id } = req.params;
      const completedBy = req.body.completedBy || (req.headers['x-user-username'] as string) || 'Operator';
      const completedDate = req.body.completedDate || new Date().toISOString().split('T')[0];
      const updated = await completeMySQLFollowup(id, completedBy, completedDate);

      // If next follow-up details provided, create next follow-up automatically
      if (req.body.nextFollowupDate && req.body.nextFollowupNote) {
        const nextFollowup = await createMySQLFollowup({
          module: updated?.module || req.body.module || 'General',
          recordId: updated?.recordId,
          mhNumber: updated?.mhNumber,
          workerName: updated?.workerName,
          mobileNumber: updated?.mobileNumber,
          followupDate: req.body.nextFollowupDate,
          followupTime: req.body.nextFollowupTime || '10:00',
          followupNote: req.body.nextFollowupNote,
          assignedUser: req.body.nextAssignedUser || completedBy,
          createdBy: completedBy,
          status: 'Pending',
        });
        if (updated) {
          await updateMySQLFollowup(updated.id, { nextFollowupId: nextFollowup.id });
        }
      }

      addLog(
        completedBy,
        'operator',
        'FOLLOWUP_COMPLETE' as any,
        `Completed follow-up #${id} for ${updated?.workerName || 'Worker'}`
      );
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error completing follow-up' });
    }
  });

  app.put('/api/followups/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await updateMySQLFollowup(id, req.body);
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating follow-up' });
    }
  });

  app.delete('/api/followups/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await deleteMySQLFollowup(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting follow-up' });
    }
  });

  // ==========================================================================
  // CUSTOMER COMMISSION MANAGEMENT FOLLOW-UP SYSTEM API
  // ==========================================================================

  app.get('/api/customer-commission/followup-statuses', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      const includeInactive = String(req.query.includeInactive || '').toLowerCase() === 'true';
      const statuses = await getCustomerCommissionFollowupStatuses(includeInactive);
      res.json(statuses);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error fetching follow-up statuses' });
    }
  });

  app.post('/api/customer-commission/followup-statuses', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      if (perm.user.role !== 'admin' && perm.user.role !== 'operator') {
        return res.status(403).json({ error: 'Only Admin or authorized Operators can manage follow-up statuses.' });
      }
      const createdBy = perm.user.name || perm.user.username || 'Operator';
      const created = await createCustomerCommissionFollowupStatus(req.body?.name || '', createdBy);
      addLog(
        createdBy,
        perm.user.role as any,
        'CUSTOMER_COMMISSION_FOLLOWUP_STATUS_ADD' as any,
        `Added custom follow-up status '${created.name}'`
      );
      res.status(201).json(created);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error adding follow-up status' });
    }
  });

  app.put('/api/customer-commission/followup-statuses/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      if (perm.user.role !== 'admin' && perm.user.role !== 'operator') {
        return res.status(403).json({ error: 'Only Admin or authorized Operators can manage follow-up statuses.' });
      }
      const updated = await updateCustomerCommissionFollowupStatus(req.params.id, req.body?.name || '');
      addLog(
        perm.user.name || perm.user.username || 'Operator',
        perm.user.role as any,
        'CUSTOMER_COMMISSION_FOLLOWUP_STATUS_EDIT' as any,
        `Updated custom follow-up status #${req.params.id} to '${updated.name}'`
      );
      res.json(updated);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error updating follow-up status' });
    }
  });

  app.delete('/api/customer-commission/followup-statuses/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      if (perm.user.role !== 'admin' && perm.user.role !== 'operator') {
        return res.status(403).json({ error: 'Only Admin or authorized Operators can manage follow-up statuses.' });
      }
      const result = await deleteCustomerCommissionFollowupStatus(req.params.id);
      addLog(
        perm.user.name || perm.user.username || 'Operator',
        perm.user.role as any,
        'CUSTOMER_COMMISSION_FOLLOWUP_STATUS_DELETE' as any,
        `${result.action === 'deactivated' ? 'Deactivated (in use)' : 'Deleted'} custom follow-up status '${result.name}'`
      );
      res.json(result);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error deleting follow-up status' });
    }
  });

  app.get('/api/customer-commission/followups', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      const listNumber = typeof req.query.listNumber === 'string' ? req.query.listNumber : undefined;
      const claimId = typeof req.query.claimId === 'string' ? req.query.claimId : undefined;
      const rows = await getCustomerCommissionFollowups({ listNumber, claimId });
      res.json(rows);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error fetching follow-up records' });
    }
  });

  app.post('/api/customer-commission/followups', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canClaim');
      if (!perm.allowed || !perm.user) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }
      const updatedBy = perm.user.name || perm.user.username || 'Admin / Operator';
      const created = await createCustomerCommissionFollowup({
        claimId: req.body?.claimId,
        listNumber: req.body?.listNumber,
        mhNumber: req.body?.mhNumber,
        customerName: req.body?.customerName,
        statusId: req.body?.statusId,
        followUpStatus: req.body?.followUpStatus,
        followUpDate: req.body?.followUpDate,
        nextFollowUpDate: req.body?.nextFollowUpDate || null,
        remarks: req.body?.remarks || null,
        updatedByUserId: String(perm.user.id),
        updatedBy,
      });
      addLog(
        updatedBy,
        perm.user.role as any,
        'CUSTOMER_COMMISSION_FOLLOWUP_SAVE' as any,
        `Saved follow-up '${created.followUpStatus}' on ${created.followUpDate} for ${created.customerName} (${created.mhNumber})`
      );
      res.status(201).json(created);
    } catch (e: any) {
      res.status(e?.status || 500).json({ error: e?.message || 'Error saving follow-up record' });
    }
  });

  // Verification Reminders API
  app.get('/api/verification-reminders', async (_req, res) => {
    try {
      const reminders = await getMySQLVerificationReminders();
      res.json(reminders);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching verification reminders' });
    }
  });

  app.post('/api/verification-reminders', async (req, res) => {
    try {
      const updated = await upsertMySQLVerificationReminder(req.body);
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error saving verification reminder' });
    }
  });

  // Material Distribution API
  app.get('/api/material-distributions', async (_req, res) => {
    try {
      const records = await getMySQLMaterialDistributions();
      res.json(records);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching material distributions' });
    }
  });

  // Material Inventory Stock API
  app.get('/api/material-inventory', async (_req, res) => {
    try {
      const inventory = await getMySQLMaterialInventory();
      res.json(inventory);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching material inventory' });
    }
  });

  // Material Inventory Stock Adjustment (Admin only)
  app.post('/api/material-inventory/adjust', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error || 'Only Admin can manually adjust material inventory.' });
      }
      const { kitType, quantityChange, mode } = req.body;
      const username = perm.user?.username || perm.user?.name || 'Admin';

      if (!['bhandi', 'peti', 'bag'].includes(kitType)) {
        return res.status(400).json({ error: 'Invalid kit type. Allowed: bhandi, peti, bag' });
      }

      const updated = await adjustMySQLMaterialInventory(kitType, Number(quantityChange) || 0, mode || 'add');

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: 'admin',
        action: 'INVENTORY_STOCK_UPDATE',
        details: `Adjusted inventory for '${kitType}'. Available Stock: ${updated?.availableStock}`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json({ success: true, item: updated });
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Error adjusting inventory stock' });
    }
  });

  // Multi-Kit Customer Submit / Update API with Dual-Click & Duplicate Submission Protection
  app.post('/api/material-distributions/customer-submit', async (req, res) => {
    try {
      const userRole = (req.headers['x-user-role'] as string) || 'operator';
      const username = (req.headers['x-user-username'] as string) || req.body.updatedBy || 'Operator';
      const todayStr = new Date().toISOString().split('T')[0];

      const {
        mhNumber,
        workerName,
        mobileNumber,
        taluka,
        sourceType,
        bhandiStatus,
        petiStatus,
        bagStatus,
        isLegacyVerification,
        bhandiReason,
        petiReason,
        bagReason,
        submissionId,
      } = req.body;

      if (!mhNumber || !String(mhNumber).trim()) {
        return res.status(400).json({ error: 'MH Number is required.' });
      }

      const updatedRecord = await saveCustomerMaterialDistribution({
        mhNumber: String(mhNumber).trim(),
        workerName,
        mobileNumber,
        taluka,
        sourceType,
        fromSource: req.body.fromSource || '',
        bhandiStatus: bhandiStatus || 'Pending',
        petiStatus: petiStatus || 'Pending',
        bagStatus: bagStatus || 'Pending',
        updatedBy: username,
        updatedDate: req.body.updatedDate || todayStr,
        isLegacyVerification: Boolean(isLegacyVerification),
        bhandiReason,
        petiReason,
        bagReason,
        submissionId,
      });

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: isLegacyVerification ? 'MATERIAL_LEGACY_VERIFIED' : 'MATERIAL_DISTRIBUTION_SUBMIT',
        details: `Saved kit distribution for worker ${updatedRecord.workerName} (MH: ${updatedRecord.mhNumber}). Statuses: भांडी=${updatedRecord.bhandiStatus}, पेटी=${updatedRecord.petiStatus}, बॅग=${updatedRecord.bagStatus}`,
        ipAddress: req.ip || '127.0.0.1',
      });

      const currentInventory = await getMySQLMaterialInventory();

      res.json({
        success: true,
        record: updatedRecord,
        inventory: currentInventory,
        message: 'Material distribution saved successfully.',
      });
    } catch (e: any) {
      const msg = e?.message || 'Error saving material distribution';
      // Return 400 for stock shortage or validation errors so UI displays friendly warning
      res.status(400).json({ error: msg });
    }
  });

  app.put('/api/material-distributions/:id/status', async (req, res) => {
    try {
      const { id } = req.params;
      const { materialType, newStatus, updatedBy, updatedDate, reason } = req.body;
      const userRole = (req.headers['x-user-role'] as string) || 'operator';
      const username = (req.headers['x-user-username'] as string) || updatedBy || 'Operator';

      const updated = await updateMySQLMaterialStatus(
        id,
        materialType,
        newStatus,
        username,
        updatedDate || new Date().toISOString().split('T')[0],
        reason
      );

      if (!updated) {
        return res.status(404).json({ error: 'Material distribution record not found' });
      }

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: newStatus === 'Not Eligible' ? 'MATERIAL_ELIGIBILITY_UPDATE' : 'MATERIAL_DISTRIBUTION_UPDATE',
        details: `Material '${materialType}' status changed to '${newStatus}' for worker ${updated.workerName} (MH: ${updated.mhNumber}). Reason: ${reason || 'N/A'}`,
        ipAddress: req.ip || '127.0.0.1',
      });

      const currentInventory = await getMySQLMaterialInventory();

      res.json({
        ...updated,
        inventory: currentInventory,
      });
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Error updating material distribution status' });
    }
  });

  // WhatsApp Group Tracking API
  app.get('/api/whatsapp-group-trackings', async (req, res) => {
    try {
      const records = await getMySQLWhatsappGroupTrackings();
      res.json(records);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching WhatsApp group trackings' });
    }
  });

  app.put('/api/whatsapp-group-trackings/:mhNumber/status', async (req, res) => {
    try {
      const { mhNumber } = req.params;
      const { status, remark, isRestore } = req.body;
      const reqUser = (req as any).user;
      const userRole = reqUser?.role || (req.headers['x-user-role'] as string) || 'operator';
      const username = reqUser?.username || reqUser?.name || (req.headers['x-user-username'] as string) || 'Operator';

      const validStatus: 'Added' | 'No WhatsApp' | 'Skipped' | 'Pending' =
        status === 'Added'
          ? 'Added'
          : status === 'No WhatsApp'
          ? 'No WhatsApp'
          : status === 'Skipped' || status === 'Skip'
          ? 'Skipped'
          : 'Pending';

      const updated = await updateMySQLWhatsappGroupTrackingStatus(
        mhNumber,
        {
          status: validStatus,
          addedBy: username,
          remark: remark || '',
          isRestore: Boolean(isRestore),
        }
      );

      if (!updated) {
        return res.status(404).json({ error: 'WhatsApp group tracking record not found' });
      }

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: isRestore ? 'WHATSAPP_GROUP_RESTORE_PENDING' : 'WHATSAPP_GROUP_STATUS_UPDATE',
        details: isRestore
          ? `Restored skipped worker ${updated.workerName} (MH: ${updated.mhNumber}) back to Pending.`
          : `Changed WhatsApp Group status to '${validStatus}' for worker ${updated.workerName} (MH: ${updated.mhNumber}). Remark: ${remark || 'N/A'}`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating WhatsApp group tracking status' });
    }
  });

  app.post('/api/whatsapp-group-trackings/:mhNumber/restore', async (req, res) => {
    try {
      const { mhNumber } = req.params;
      const reqUser = (req as any).user;
      const userRole = reqUser?.role || (req.headers['x-user-role'] as string) || 'operator';
      const username = reqUser?.username || reqUser?.name || (req.headers['x-user-username'] as string) || 'Operator';

      const updated = await updateMySQLWhatsappGroupTrackingStatus(mhNumber, {
        status: 'Pending',
        addedBy: username,
        isRestore: true,
      });

      if (!updated) {
        return res.status(404).json({ error: 'WhatsApp group tracking record not found' });
      }

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: 'WHATSAPP_GROUP_RESTORE_PENDING',
        details: `Restored skipped worker ${updated.workerName} (MH: ${updated.mhNumber}) back to Pending.`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error restoring skipped worker to Pending' });
    }
  });

  app.post('/api/whatsapp-group-trackings/bulk-import', async (req, res) => {
    try {
      const items = req.body.items;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'No items provided for import' });
      }

      const userRole = (req.headers['x-user-role'] as string) || 'operator';
      const username = (req.headers['x-user-username'] as string) || 'Operator';

      const enrichedItems = items.map((it: any) => ({
        ...it,
        addedBy: it.addedBy || username,
      }));

      const result = await importMySQLWhatsappGroupTrackingsBulk(enrichedItems);

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: 'WHATSAPP_GROUP_BULK_IMPORT',
        details: `Imported ${result.total} WhatsApp group tracking records via Excel (${result.inserted} new into Pending, ${result.updated} updated into Pending, ${result.alreadyAdded} already added skipped).`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json({ success: true, ...result });
    } catch (e: any) {
      console.error('WhatsApp group bulk import error:', e);
      res.status(500).json({ error: e?.message || 'Error bulk importing WhatsApp group tracking records' });
    }
  });

  app.delete('/api/whatsapp-group-trackings/:mhNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeWhatsappGroup');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { mhNumber } = req.params;
      const userRole = perm.user?.role || 'operator';
      const username = perm.user?.username || perm.user?.name || 'Operator';

      const success = await deleteMySQLWhatsappGroupTracking(mhNumber);
      if (!success) {
        return res.status(404).json({ error: 'Record not found or already deleted' });
      }

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: 'WHATSAPP_GROUP_DELETE',
        details: `Deleted WhatsApp Group tracking record for MH: ${mhNumber}`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json({ success: true, mhNumber });
    } catch (e: any) {
      console.error('Delete WhatsApp group tracking record error:', e);
      res.status(500).json({ error: e?.message || 'Error deleting WhatsApp group tracking record' });
    }
  });

  app.post('/api/whatsapp-group-trackings/bulk-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeWhatsappGroup');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { mhNumbers } = req.body;
      if (!Array.isArray(mhNumbers) || mhNumbers.length === 0) {
        return res.status(400).json({ error: 'No mhNumbers provided for bulk deletion' });
      }
      const userRole = perm.user?.role || 'operator';
      const username = perm.user?.username || perm.user?.name || 'Operator';

      const deletedCount = await deleteMySQLWhatsappGroupTrackingsBulk(mhNumbers);

      await addMySQLLog({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        timestamp: new Date().toISOString(),
        username,
        userRole: userRole as any,
        action: 'WHATSAPP_GROUP_DELETE',
        details: `Bulk deleted ${deletedCount} WhatsApp group tracking records`,
        ipAddress: req.ip || '127.0.0.1',
      });

      res.json({ success: true, count: deletedCount });
    } catch (e: any) {
      console.error('Bulk delete WhatsApp tracking error:', e);
      res.status(500).json({ error: e?.message || 'Error bulk deleting WhatsApp tracking records' });
    }
  });

  // Approval List Management API (Admin only)
  app.get('/api/approvals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const records = await getMySQLApprovals();
      res.json(records);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching approval lists' });
    }
  });

  app.post('/api/approvals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const record = await createMySQLApproval(req.body);
      addLog('admin', 'admin', 'APPROVAL_LIST_UPLOAD', `Created approval list entry for ${record.workerName} (List: ${record.listNumber})`);
      res.status(201).json(record);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error creating approval list entry' });
    }
  });

  app.post('/api/approvals/bulk', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { records } = req.body;
      if (!Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ error: 'No records provided for bulk upload' });
      }

      const existingClaims = await getMySQLClaims();
      let matchedCount = 0;
      let updatedClaimsCount = 0;

      const processedRecords: Partial<ApprovalRecord>[] = [];

      for (const raw of records) {
        const mh = (raw.mhNumber || '').trim();
        const workerName = (raw.workerName || '').trim();
        let matchedClaim: WorkerClaim | undefined;

        // Priority 1: MH Number
        if (mh) {
          const cleanMH = mh.replace(/\s+/g, '').toUpperCase();
          matchedClaim = existingClaims.find(
            (c) => (c.mhNumber || '').replace(/\s+/g, '').toUpperCase() === cleanMH
          );
        }

        // Priority 2: Worker Full Name (if MH Number missing or not matched)
        if (!matchedClaim && workerName) {
          const normName = workerName.toLowerCase().replace(/[^a-z0-9]/g, '');
          matchedClaim = existingClaims.find((c) => {
            const cName = (c.workerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return cName && (cName === normName || cName.includes(normName) || normName.includes(cName));
          });
        }

        let claimId: string | undefined = undefined;
        if (matchedClaim) {
          matchedCount++;
          claimId = matchedClaim.id;

          // Update claim status in MySQL database to "Payment Released"
          await updateMySQLClaim(matchedClaim.id, {
            status: 'Payment Released',
            remarks: `Matched with Approval List ${raw.listNumber || ''} on ${raw.paymentDate || new Date().toISOString().split('T')[0]}`,
          }).catch((err) => console.error('Error updating matched claim:', err));

          updatedClaimsCount++;
        }

        processedRecords.push({
          ...raw,
          paymentStatus: raw.paymentStatus || 'Payment Released',
          claimId,
          commissionStatus: raw.commissionStatus || 'Pending',
          commissionAmount: raw.commissionAmount !== undefined ? parseFloat(raw.commissionAmount) : 0,
        });
      }

      const created = await bulkCreateMySQLApprovals(processedRecords);

      addLog(
        'admin',
        'admin',
        'APPROVAL_LIST_UPLOAD',
        `Uploaded ${created.length} approval list entries. Matched ${matchedCount} workers with existing claims (Updated status to Payment Released).`
      );

      res.json({
        success: true,
        totalUploaded: created.length,
        matchedCount,
        updatedClaimsCount,
        records: created,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error processing bulk approval upload' });
    }
  });

  app.put('/api/approvals/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const updated = await updateMySQLApproval(id, req.body);
      addLog('admin', 'admin', 'COMMISSION_UPDATE', `Updated approval/commission details for record ${id}`);
      res.json(updated || { id, ...req.body });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating approval record' });
    }
  });

  app.delete('/api/approvals/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      await deleteMySQLApproval(id);
      addLog('admin', 'admin', 'APPROVAL_LIST_DELETE', `Deleted approval list entry ${id}`);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error deleting approval record' });
    }
  });

  app.delete('/api/approvals', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLApprovals();
      addLog('admin', 'admin', 'APPROVAL_LIST_DELETE', 'Cleared all approval list records.');
      res.json({ success: true, message: 'All approval list entries cleared.' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error clearing approval lists' });
    }
  });

  // Sub-Agent Management & Reports API
  app.get('/api/sub-agents', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeSubAgentManagement');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const summaries = await getMySQLAllSubAgentsSummary();
      res.json(summaries);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching sub-agents' });
    }
  });

  app.post('/api/sub-agents', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeSubAgentManagement');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { username, password, name, mobile, email, status } = req.body;
      if (!username || !name || !mobile) {
        return res.status(400).json({ error: 'Username, Name, and Mobile are required.' });
      }

      const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
      const cleanMobile = mobile.trim();
      const cleanName = name.trim();

      const newSubAgent: User = {
        id: `usr-sa-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        username: cleanUsername,
        name: cleanName,
        mobile: cleanMobile,
        email: email && email.trim() ? email.trim() : undefined,
        role: 'sub_agent',
        status: status || 'active',
        createdAt: new Date().toISOString(),
        permissions: {
          canRegister: true,
          canRenew: true,
          canClaim: true,
          canExport: Boolean(req.body.permissions?.canExport),
          canSeeSearch: true,
          canSeeRegistrationEntry: true,
          canSeeRenewalEntry: true,
          canSeeClaimEntry: true,
          canSeeSubAgentEntries: true,
          canSeeSubAgentManagement: false,
        },
      };

      const plainPassword = password && password.trim() ? password.trim() : `${cleanUsername}123`;
      const createdUser = await createMySQLUser(newSubAgent, plainPassword);

      addLog(
        perm.user?.username || 'Admin',
        'admin',
        'SUB_AGENT_CREATE',
        `Created new Sub-Agent: ${createdUser.name} (@${createdUser.username}, Mobile: ${createdUser.mobile})`
      );

      res.status(201).json(createdUser);
    } catch (e: any) {
      console.warn('[API Validation] POST /api/sub-agents failed:', e?.message || e);
      res.status(400).json({ error: e?.message || 'Error creating sub-agent account' });
    }
  });

  app.put('/api/sub-agents/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeSubAgentManagement');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const { name, mobile, email, status, permissions } = req.body;
      
      const updateData: Partial<User> = {};
      if (name !== undefined) updateData.name = name;
      if (mobile !== undefined) updateData.mobile = mobile;
      if (email !== undefined) updateData.email = email;
      if (status !== undefined) updateData.status = status;
      if (permissions !== undefined) updateData.permissions = permissions;

      const updated = await updateMySQLUser(id, updateData);
      addLog(
        perm.user?.username || 'Admin',
        'admin',
        'SUB_AGENT_EDIT',
        `Updated Sub-Agent ID ${id} (${name || ''})`
      );
      res.json(updated || { id, ...updateData });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating sub-agent' });
    }
  });

  app.post('/api/sub-agents/:id/reset-password', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeSubAgentManagement');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const { newPassword } = req.body;
      const users = await getMySQLUsers();
      const user = users.find(u => u.id === id);
      if (!user) return res.status(404).json({ error: 'Sub-agent not found' });

      const targetPass = newPassword && newPassword.trim() ? newPassword.trim() : `${user.username}123`;
      await updateMySQLUser(id, { password: targetPass });
      addLog(
        perm.user?.username || 'Admin',
        'admin',
        'PASSWORD_RESET',
        `Reset password for Sub-Agent @${user.username}`
      );
      res.json({ success: true, message: `Password for @${user.username} has been reset successfully.` });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error resetting sub-agent password' });
    }
  });

  app.delete('/api/sub-agents/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeSubAgentManagement');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const users = await getMySQLUsers();
      const user = users.find(u => u.id === id);
      if (!user) return res.status(404).json({ error: 'Sub-agent not found' });

      await deleteMySQLUser(id);
      addLog(
        perm.user?.username || 'Admin',
        'admin',
        'SUB_AGENT_DELETE',
        `Deleted Sub-Agent: ${user.name} (@${user.username}, Mobile: ${user.mobile})`
      );
      res.json({ success: true, message: `Sub-agent @${user.username} deleted successfully.` });
    } catch (e: any) {
      console.error('[API Error] DELETE /api/sub-agents/:id failed:', e);
      res.status(500).json({ error: e?.message || 'Error deleting sub-agent' });
    }
  });

  app.get('/api/sub-agents/:id/stats', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = (req.headers['x-user-id'] as string) || '';
      const stats = await getMySQLSubAgentStats(id);
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching sub-agent stats' });
    }
  });

  app.get('/api/sub-agent-stats/me', async (req, res) => {
    try {
      const userId = (req.headers['x-user-id'] as string) || '';
      if (!userId) return res.status(401).json({ error: 'Not authenticated' });
      const stats = await getMySQLSubAgentStats(userId);
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching user stats' });
    }
  });

  app.get('/api/sub-agent-entries', async (req, res) => {
    try {
      const userId = (req.headers['x-user-id'] as string) || '';
      const username = ((req.headers['x-user-username'] as string) || '').trim().toLowerCase();
      const users = await getMySQLUsers();
      const currentUser = users.find(
        (u) => (userId && u.id === userId) || (username && u.username && u.username.toLowerCase() === username)
      );

      if (!currentUser) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Sub-agents can only query their own entries
      let targetSubAgentId: string | undefined = undefined;
      if (currentUser.role === 'sub_agent') {
        targetSubAgentId = currentUser.id;
      } else if (currentUser.role === 'admin' || currentUser.permissions?.canSeeSubAgentManagement) {
        if (req.query.subAgentId && typeof req.query.subAgentId === 'string' && req.query.subAgentId !== 'all') {
          targetSubAgentId = req.query.subAgentId;
        } else {
          targetSubAgentId = 'all';
        }
      } else {
        return res.status(403).json({ error: 'Access Denied for Sub-Agent Entries' });
      }

      const [regs, rens, clms] = await Promise.all([
        getMySQLSubAgentRegistrations(targetSubAgentId),
        getMySQLSubAgentRenewals(targetSubAgentId),
        getMySQLSubAgentClaims(targetSubAgentId),
      ]);

      res.json({
        registrations: regs,
        renewals: rens,
        claims: clms,
      });
    } catch (e: any) {
      console.error('[API Error] GET /api/sub-agent-entries:', e);
      res.status(500).json({ error: e?.message || 'Error fetching sub-agent entries' });
    }
  });

  // User Management API
  app.get('/api/users', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const mysqlUsers = await getMySQLUsers();
      res.json(mysqlUsers);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching users' });
    }
  });

  app.post('/api/users', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const newUser: User = {
        ...req.body,
        id: `usr-op-${Date.now()}`,
        status: 'active',
        createdAt: new Date().toISOString(),
        permissions: {
          canRegister: Boolean(req.body.permissions?.canRegister),
          canRenew: Boolean(req.body.permissions?.canRenew),
          canClaim: Boolean(req.body.permissions?.canClaim),
          canExport: Boolean(req.body.permissions?.canExport),
        },
      };

      await createMySQLUser(newUser, req.body.password);
      addLog('admin', 'admin', 'USER_CREATE', `Created new operator user account: ${newUser.username} (${newUser.name}).`);
      res.status(201).json(newUser);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error creating user' });
    }
  });

  app.put('/api/users/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const currentUserId = (req.headers['x-user-id'] as string) || '';
      const currentUsername = ((req.headers['x-user-username'] as string) || '').toLowerCase();

      const perm = await checkUserPermission(req, 'adminOnly');
      const isSelf =
        (currentUserId && String(currentUserId) === String(id)) ||
        (currentUsername && String(currentUsername) === String(id).toLowerCase()) ||
        (currentUsername && (currentUsername === 'admin' || currentUsername === 'om' || currentUsername === 'omkar'));

      if (!perm.allowed && !isSelf) {
        return res.status(perm.status || 403).json({ error: perm.error || 'Access Denied: You can only edit your own profile.' });
      }

      let payload = { ...req.body };
      if (!perm.allowed) {
        delete payload.role;
        delete payload.status;
        delete payload.permissions;
        delete payload.password;
      }

      const updatedUser = await updateMySQLUser(id, payload);
      addLog(currentUsername || 'user', 'user', 'USER_EDIT', `Updated user profile for ID ${id}.`);
      res.json(updatedUser || { success: true, id, ...payload });
    } catch (e: any) {
      const errMsg = e?.message || 'Error updating user';
      if (errMsg.includes('Duplicate entry') && errMsg.includes('mobile')) {
        return res.status(400).json({ error: 'हा मोबाईल नंबर आधीच दुसऱ्या ऑपरेटर खात्याशी जोडलेला आहे (Mobile number already in use by another user).' });
      }
      if (errMsg.includes('Duplicate entry') && errMsg.includes('username')) {
        return res.status(400).json({ error: 'हे वापरकर्ता नाव आधीच अस्तित्वात आहे (Username already exists).' });
      }
      res.status(500).json({ error: errMsg });
    }
  });

  app.post('/api/users/:id/reset-password', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      const users = await getMySQLUsers();
      const user = users.find(u => u.id === id);
      const defaultPass = user?.role === 'admin' ? 'admin123' : `${user?.username || 'operator'}123`;

      await updateMySQLUser(id, { password: defaultPass });
      addLog('admin', 'admin', 'PASSWORD_RESET', `Reset password for user ${user?.username || id}.`);
      res.json({ success: true, message: `Password has been reset to default.` });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error resetting password' });
    }
  });

  // ============================================================================
  // SECURE USER MANAGEMENT API WITH BCRYPT & ACTIVITY AUDIT LOGGING
  // ============================================================================

  // 1. Create User API (Secure with Bcrypt)
  app.post('/api/users/create', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: express.Response) => {
    const { username, password, role } = req.body;
    const pool = getPool();
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null;
    const adminId = String(req.user?.id || 'usr-admin-1');
    const adminUsername = req.user?.username || 'admin';

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const cleanUsername = String(username).trim();
      const userId = req.body.id || `usr-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const userRole = (role || 'OPERATOR').toUpperCase();
      const defaultMobile = req.body.mobile || `9${Math.floor(100000000 + Math.random() * 900000000)}`;
      const fullName = req.body.name || cleanUsername;

      // Check existing columns in users table
      const [cols]: any = await pool.query('SHOW COLUMNS FROM users');
      const colNames = new Set(cols.map((c: any) => c.Field.toLowerCase()));

      let insertSql = '';
      let insertVals: any[] = [];

      if (colNames.has('password_hash')) {
        insertSql = 'INSERT INTO users (id, username, password, password_hash, mobile, name, role, status) VALUES (?, ?, ?, ?, ?, ?, ?, "ACTIVE")';
        insertVals = [userId, cleanUsername, hashedPassword, hashedPassword, defaultMobile, fullName, userRole];
      } else {
        insertSql = 'INSERT INTO users (id, username, password, mobile, name, role, status) VALUES (?, ?, ?, ?, ?, ?, "ACTIVE")';
        insertVals = [userId, cleanUsername, hashedPassword, defaultMobile, fullName, userRole];
      }

      const [result]: any = await pool.query(insertSql, insertVals);

      // Audit Log in user_activity_logs
      try {
        await pool.query(
          'INSERT INTO user_activity_logs (user_id, username, action, ip_address) VALUES (?, ?, ?, ?)',
          [adminId, adminUsername, `Created new user: ${cleanUsername}`, clientIp]
        );
      } catch (auditErr) {
        console.warn('[user_activity_logs] Failed to write audit log:', auditErr);
      }

      addLog(adminUsername, 'admin', 'USER_CREATE', `Created new user: ${cleanUsername} (${userRole})`);

      res.json({ success: true, message: 'User created successfully', userId: result.insertId || userId });
    } catch (err: any) {
      if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate entry')) {
        return res.status(400).json({ success: false, message: 'Username already exists' });
      }
      console.error('Failed to create user:', err);
      res.status(500).json({ success: false, message: 'Failed to create user' });
    }
  });

  // 2. User Status Update/Disable API
  app.patch('/api/users/:id/status', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: express.Response) => {
    const { id } = req.params;
    const { status } = req.body; // 'ACTIVE' or 'INACTIVE'
    const pool = getPool();
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || null;
    const adminId = String(req.user?.id || 'usr-admin-1');
    const adminUsername = req.user?.username || 'admin';

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required (ACTIVE / INACTIVE)' });
    }

    const normalizedStatus = String(status).toUpperCase();

    try {
      await pool.query('UPDATE users SET status = ? WHERE id = ? OR username = ?', [normalizedStatus, id, id]);
      
      // Audit Log in user_activity_logs
      try {
        await pool.query(
          'INSERT INTO user_activity_logs (user_id, username, action, ip_address) VALUES (?, ?, ?, ?)',
          [adminId, adminUsername, `Changed User ID ${id} status to ${normalizedStatus}`, clientIp]
        );
      } catch (auditErr) {
        console.warn('[user_activity_logs] Failed to write audit log:', auditErr);
      }

      addLog(adminUsername, 'admin', 'USER_STATUS_CHANGE', `Changed user ${id} status to ${normalizedStatus}`);

      res.json({ success: true, message: `User status updated to ${normalizedStatus}` });
    } catch (err) {
      console.error('Failed to update user status:', err);
      res.status(500).json({ success: false, message: 'Failed to update user status' });
    }
  });

  // 3. User Activity Logs Query API
  app.get('/api/users/activity-logs', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: express.Response) => {
    try {
      const pool = getPool();
      const [rows]: any = await pool.query('SELECT * FROM user_activity_logs ORDER BY id DESC LIMIT 200');
      res.json(rows || []);
    } catch (err: any) {
      res.status(500).json({ success: false, message: 'Failed to fetch user activity logs' });
    }
  });

  app.delete('/api/users/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { id } = req.params;
      if (!id) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      const allUsers = await getMySQLUsers();
      const targetUser = allUsers.find(
        (u) => String(u.id) === String(id) || (u.username && u.username.toLowerCase() === String(id).toLowerCase())
      );

      // Prevent deleting the primary admin account
      if (
        id === 'usr-admin-1' ||
        (targetUser && (targetUser.id === 'usr-admin-1' || (targetUser.role === 'admin' && targetUser.id === 'usr-admin-1')))
      ) {
        return res.status(400).json({ error: 'मुख्य अॅडमिन खाते हटवता येत नाही (Cannot delete primary admin account).' });
      }

      // Perform deletion from MySQL
      await deleteMySQLUser(id);
      if (targetUser && targetUser.id !== id) {
        await deleteMySQLUser(targetUser.id);
      }

      const adminUser = perm.user || allUsers.find((u) => u.role === 'admin') || { username: 'admin', name: 'Administrator', role: 'admin' };
      addLog(
        adminUser.username || 'admin',
        (adminUser as any).role || 'admin',
        'USER_DELETE',
        targetUser
          ? `Deleted operator account: "${targetUser.name}" (@${targetUser.username}, ID: ${targetUser.id}).`
          : `Deleted operator account ID: ${id}.`
      );

      res.json({
        success: true,
        message: targetUser
          ? `Operator ${targetUser.name} deleted successfully.`
          : 'Operator removed successfully.',
      });
    } catch (e: any) {
      console.error('[API Error] DELETE /api/users/:id failed:', e);
      res.status(500).json({ error: e?.message || 'Error deleting user' });
    }
  });

  // Settings API (Public GET sanitized to only expose approved branding & fee fields)
  app.get('/api/settings', async (_req, res) => {
    try {
      const settings = await getMySQLSettings();
      if (!settings) {
        return res.status(404).json({ error: 'Settings not found in database' });
      }
      // Sanitize to only approved public fields (no internal settings or secrets exposed)
      const sanitized = {
        officeName: settings.officeName || '',
        officeAddress: settings.officeAddress || '',
        districtName: settings.districtName || '',
        contactNumbers: settings.contactNumbers || '',
        email: settings.email || '',
        registrationFee: settings.registrationFee ?? 50,
        renewalFee: settings.renewalFee ?? 30,
        themeMode: settings.themeMode || 'blue-gradient',
        officeLogo: settings.officeLogo || '',
      };
      res.json(sanitized);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching settings from database' });
    }
  });

  app.put('/api/settings', async (req, res) => {
    try {
      const isOnlyTemplate = Object.keys(req.body).length === 1 && req.body.whatsappTemplate !== undefined;
      if (!isOnlyTemplate) {
        const perm = await checkUserPermission(req, 'adminOnly');
        if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });
      }

      await updateMySQLSettings(req.body);
      const user = (req as any).user?.username || 'admin';
      addLog(user, 'admin', 'SETTINGS_UPDATE', 'Updated Office Settings parameters.');
      const current = await getMySQLSettings();
      res.json(current || req.body);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error updating settings' });
    }
  });

  // Activity Logs API
  app.get('/api/activity-logs', async (_req, res) => {
    try {
      const logs = await getMySQLLogs();
      res.json(logs);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching activity logs' });
    }
  });

  app.delete('/api/activity-logs', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await clearMySQLLogs();
      res.json({ success: true, message: 'All activity logs cleared.' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error clearing activity logs' });
    }
  });

  // Reports API
  app.get('/api/reports', async (_req, res) => {
    try {
      const reports = await getMySQLReports();
      res.json(reports);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching reports' });
    }
  });

  app.post('/api/reports', async (req, res) => {
    try {
      const { reportType, generatedBy, totalRecords, totalAmount } = req.body;
      await createMySQLReport(reportType, generatedBy, totalRecords, totalAmount);
      addLog(generatedBy || 'admin', 'admin', 'SETTINGS_UPDATE', `Generated ${reportType} report (${totalRecords} records).`);
      res.status(201).json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error saving report' });
    }
  });

  // Income Collections API
  app.get('/api/income-collections', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser || !authUser.id) {
        return res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      }
      const collections = await getMySQLIncomeCollections(String(authUser.id), String(authUser.role || 'operator'));
      res.json(collections);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error fetching income collections' });
    }
  });

  app.post('/api/income-collections/reset', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      await resetMySQLIncomeCollections();
      addLog(
        (perm.user?.name as string) || (perm.user?.username as string) || 'Admin',
        'admin',
        'SETTINGS_UPDATE',
        'Reset Income Collection records table.'
      );
      res.json({ success: true, message: 'Income collection payment records reset successfully.' });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error resetting income collections' });
    }
  });

  // Google Tokens & Sheets Sync
  app.get('/api/google-token-status', (_req, res) => {
    res.json({
      connected: !!savedGoogleAccessToken,
      hasToken: !!savedGoogleAccessToken,
      spreadsheetId: SPREADSHEET_ID,
    });
  });

  app.post('/api/clear-google-token', async (req, res) => {
    const perm = await checkUserPermission(req, 'adminOnly');
    if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

    savedGoogleAccessToken = '';
    res.json({ success: true, message: 'Google access token cleared from server.' });
  });

  app.post('/api/set-google-token', async (req, res) => {
    const perm = await checkUserPermission(req, 'adminOnly');
    if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

    const { token } = req.body;
    if (token) {
      savedGoogleAccessToken = token;
      return res.json({ success: true, message: 'Google Token saved on server.' });
    }
    return res.status(400).json({ error: 'No token provided' });
  });

  app.post('/api/sync-sheets', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const googleAccessToken = (req.headers['x-google-access-token'] as string) || req.body?.googleAccessToken || savedGoogleAccessToken;
      if (googleAccessToken) {
        savedGoogleAccessToken = googleAccessToken;
      }
      await syncAllToGoogleSheet(googleAccessToken || undefined);
      addLog(perm.user?.username || 'admin', 'admin', 'SETTINGS_UPDATE', 'Synced all database records to Google Sheets.');
      res.json({ success: true, message: 'Google Sheets synchronization completed successfully.' });
    } catch (err: any) {
      const msg = err?.message || 'Unknown error';
      console.error('Error during Google Sheets sync:', msg);
      res.status(500).json({ error: 'Google Sheets sync failed: ' + msg });
    }
  });

  // Backup & Restore via MySQL
  app.get('/api/backup', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const [users, registrations, renewals, claims, logs, settings] = await Promise.all([
        getMySQLUsers(),
        getMySQLRegistrations(),
        getMySQLRenewals(),
        getMySQLClaims(),
        getMySQLLogs(),
        getMySQLSettings(),
      ]);

      const backupData = {
        timestamp: new Date().toISOString(),
        users,
        registrations,
        renewals,
        claims,
        logs,
        settings,
      };
      res.json(backupData);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error backing up database' });
    }
  });

  app.post('/api/restore', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const { data } = req.body;
      if (!data || typeof data !== 'object') {
        return res.status(400).json({ error: 'Invalid backup payload' });
      }

      let inserted = 0;
      let failed = 0;
      const errors: Array<{ entity: string; id?: string; error: string }> = [];
      const MAX_REPORTED_ERRORS = 100;

      const recordError = (entity: string, id: string | undefined, err: any) => {
        failed += 1;
        if (errors.length < MAX_REPORTED_ERRORS) {
          errors.push({
            entity,
            ...(id ? { id } : {}),
            error: err?.message || String(err || 'Unknown database error'),
          });
        }
      };

      if (Array.isArray(data.registrations)) {
        for (const r of data.registrations) {
          try {
            await createMySQLRegistration(r);
            inserted += 1;
          } catch (err: any) {
            recordError('registration', r?.id || r?.mhNumber, err);
          }
        }
      }
      if (Array.isArray(data.renewals)) {
        for (const ren of data.renewals) {
          try {
            await createMySQLRenewal(ren);
            inserted += 1;
          } catch (err: any) {
            recordError('renewal', ren?.id || ren?.mhNumber, err);
          }
        }
      }
      if (Array.isArray(data.claims)) {
        for (const clm of data.claims) {
          try {
            await createMySQLClaim(clm);
            inserted += 1;
          } catch (err: any) {
            recordError('claim', clm?.id || clm?.mhNumber, err);
          }
        }
      }
      if (data.settings && typeof data.settings === 'object') {
        try {
          await updateMySQLSettings(data.settings);
          inserted += 1;
        } catch (err: any) {
          recordError('settings', undefined, err);
        }
      }

      addLog(
        perm.user?.username || 'admin',
        'admin',
        'DATA_RESTORE',
        `Restored system database from backup file (inserted: ${inserted}, failed: ${failed}).`
      );

      res.json({
        success: failed === 0,
        message:
          failed === 0
            ? `Database restored into MySQL successfully (${inserted} records processed).`
            : `Database restore completed with ${inserted} inserted and ${failed} failed.`,
        inserted,
        failed,
        errors,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Error restoring database' });
    }
  });

  // Live IWBMS Portal Search Proxy
  app.post('/api/verify-mh-live', async (req, res) => {
    const { mhNumber } = req.body;
    if (!mhNumber) {
      return res.status(400).json({ error: 'MH Number is required' });
    }

    const cleanMh = String(mhNumber).trim().toUpperCase().replace(/\s/g, '');

    try {
      // 1. Try hitting the IWBMS search endpoint directly or fetching the portal
      const targetUrl = 'https://iwbms.mahabocw.in/search-record';
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      // Attempt POST / GET search
      let status = 'Check';
      let details = 'Live Verification Check';
      let workerName = '';

      try {
        const fetchRes = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Referer': targetUrl,
          },
          body: new URLSearchParams({
            registration_no: cleanMh,
            reg_no: cleanMh,
            search: 'Search',
          }).toString(),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (fetchRes.ok) {
          const html = (await fetchRes.text()).toLowerCase();

          if (
            html.includes('no record found') ||
            html.includes('record not found') ||
            html.includes('नोंद सापडली नाही') ||
            html.includes('invalid registration')
          ) {
            status = 'Not Found';
            details = 'No Record Found on Mahabocw Portal';
          } else if (html.includes('active') && !html.includes('inactive')) {
            status = 'Active';
            details = 'Active (वैध नोंदणी - IWBMS Portal)';
          } else if (html.includes('inactive') || html.includes('expired') || html.includes('मुदत संपली')) {
            status = 'Inactive';
            details = 'Subscription: Inactive / Expired on Portal';
          } else if (html.includes('subscription') || html.includes('status')) {
            status = 'Active';
            details = 'Found on Portal';
          }
        }
      } catch (fetchErr: any) {
        // If external portal blocks direct server fetch (e.g. firewall/geoblock), fallback to local database and intelligent status check
        clearTimeout(timeoutId);
      }

      // If status is still 'Check', check local TiDB / MySQL database
      if (status === 'Check') {
        const regs = await getMySQLRegistrations();
        const foundReg = regs.find(
          (r) => r.mhNumber && r.mhNumber.trim().toUpperCase().replace(/\s/g, '') === cleanMh
        );

        if (foundReg) {
          if (foundReg.status === 'Active' || foundReg.status === 'Accepted') {
            status = 'Active';
            details = `Active in System Database (${foundReg.workerName})`;
            workerName = foundReg.workerName;
          } else if (foundReg.status === 'Expired' || foundReg.status === 'Rejected') {
            status = 'Inactive';
            details = `Status: ${foundReg.status} in System Database`;
            workerName = foundReg.workerName;
          }
        } else {
          const rens = await getMySQLRenewals();
          const foundRen = rens.find(
            (r) => r.mhNumber && r.mhNumber.trim().toUpperCase().replace(/\s/g, '') === cleanMh
          );
          if (foundRen) {
            status = 'Active';
            details = `Active in Renewal Database (${foundRen.workerName})`;
            workerName = foundRen.workerName;
          }
        }
      }

      // If still Check and format matches standard MH number
      if (status === 'Check') {
        if (!cleanMh.startsWith('MH') || cleanMh.length < 8) {
          status = 'Not Found';
          details = 'अवैध MH क्रमांक फॉरमॅट (Invalid Format)';
        } else {
          status = 'Check';
          details = 'Portal response pending. Please verify with Python Bot on Edge.';
        }
      }

      res.json({
        success: true,
        mhNumber: cleanMh,
        status,
        details,
        workerName,
        verifiedAt: new Date().toISOString(),
      });
    } catch (e: any) {
      res.status(500).json({
        success: false,
        status: 'Check',
        error: e?.message || 'Verification Error',
      });
    }
  });

  // ============================================================================
  // IWBMS STATUS CHECKER JOB QUEUE & SECURE WORKER API ROUTES (STEP 3)
  // ============================================================================

  // Helper middleware/guard for Local Python Worker authentication
  function authenticateWorkerToken(req: express.Request, res: express.Response, next: express.NextFunction) {
    const configuredToken = (process.env.IWBMS_WORKER_TOKEN || '').trim();
    if (!configuredToken) {
      console.error('[IWBMS Worker Auth] IWBMS_WORKER_TOKEN is not configured in environment variables.');
      return res.status(500).json({
        success: false,
        error: 'Server security configuration error: IWBMS worker token not configured on server.',
      });
    }

    const authHeader = (req.headers['authorization'] || '').trim();
    const tokenHeader = (req.headers['x-worker-token'] as string || '').trim();

    let providedToken = '';
    if (authHeader.startsWith('Bearer ')) {
      providedToken = authHeader.slice(7).trim();
    } else if (authHeader) {
      providedToken = authHeader;
    } else if (tokenHeader) {
      providedToken = tokenHeader;
    }

    if (!providedToken) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Missing IWBMS Worker Token (Authorization: Bearer <token>)',
      });
    }

    // Constant-time comparison using crypto.timingSafeEqual to prevent timing attacks
    const providedBuffer = Buffer.from(providedToken, 'utf8');
    const configuredBuffer = Buffer.from(configuredToken, 'utf8');

    if (
      providedBuffer.length !== configuredBuffer.length ||
      !crypto.timingSafeEqual(providedBuffer, configuredBuffer)
    ) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Invalid IWBMS Worker Token',
      });
    }

    next();
  }

  // 1. Worker Heartbeat API (Called periodically by Local Python Worker)
  app.post('/api/iwbms/worker/heartbeat', authenticateWorkerToken, (req, res) => {
    try {
      const { workerName, workerVersion, status, currentJobId, currentMhNumber } = req.body;
      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';

      const updatedHeartbeat = recordWorkerHeartbeat({
        workerName: String(workerName || 'IWBMS-Python-Worker'),
        workerVersion: String(workerVersion || '1.0.0'),
        status: status || 'Idle',
        currentJobId: currentJobId ? Number(currentJobId) : undefined,
        currentMhNumber: currentMhNumber ? String(currentMhNumber) : undefined,
        ipAddress: clientIp,
      });

      res.status(200).json({
        success: true,
        heartbeat: updatedHeartbeat,
        serverTime: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to record worker heartbeat' });
    }
  });

  // 2. Get Worker Status (For Admin / Staff UI)
  app.get('/api/iwbms/worker/status', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const status = getWorkerHeartbeatStatus();
      res.status(200).json({ success: true, ...status });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get worker status' });
    }
  });

  // 3. Create a Check Job (Staff/Admin with canSeeIwbmsChecker permission)
  app.post('/api/iwbms/jobs', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const { workerType, workerRecordId, mhNumber, createdBy } = req.body;
      if (!mhNumber) {
        return res.status(400).json({ success: false, error: 'mhNumber is required' });
      }

      const callerUser = perm.user ? perm.user.username : (createdBy || 'staff');

      const result = await createMySQLIwbmsJob({
        workerType: workerType || 'registration',
        workerRecordId: String(workerRecordId || ''),
        mhNumber: String(mhNumber),
        createdBy: callerUser,
      });

      if (!result.isDuplicate) {
        addLog(callerUser, perm.user?.role || 'operator', 'IWBMS_JOB_CREATE', `Enqueued IWBMS check job for MH: ${result.job.mhNumber} (ID: ${result.job.id})`);
      }

      res.status(200).json({
        success: true,
        job: result.job,
        isDuplicate: result.isDuplicate,
        message: result.isDuplicate
          ? 'Active job already exists for this MH Number'
          : 'New job created successfully',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to create job' });
    }
  });

  // 4. Fetch Next Pending Job (Worker Token Protected)
  app.post('/api/iwbms/jobs/next', authenticateWorkerToken, async (_req, res) => {
    try {
      const job = await fetchNextPendingIwbmsJob();
      if (!job) {
        return res.status(200).json({ success: true, job: null, message: 'No pending jobs in queue' });
      }

      // Return only the minimum sanitized properties needed by the worker
      res.status(200).json({
        success: true,
        job: {
          id: job.id,
          workerType: job.workerType,
          workerRecordId: job.workerRecordId,
          mhNumber: job.mhNumber,
          createdAt: job.createdAt,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch next job' });
    }
  });

  // 5. Complete Job (Worker Token Protected, validates state and resultStatus)
  app.post('/api/iwbms/jobs/:id/complete', authenticateWorkerToken, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id, 10);
      if (isNaN(jobId)) {
        return res.status(400).json({ success: false, error: 'Invalid Job ID' });
      }

      const { resultStatus } = req.body;
      const validStatuses: IwbmsResultStatus[] = ['Active', 'Inactive', 'Not Found', 'Check'];
      if (!resultStatus || !validStatuses.includes(resultStatus)) {
        return res.status(400).json({
          success: false,
          error: `Invalid resultStatus: "${resultStatus}". Allowed values: ${validStatuses.join(', ')}`,
        });
      }

      // Verify job exists
      const existingJob = await getMySQLIwbmsJobById(jobId);
      if (!existingJob) {
        return res.status(404).json({ success: false, error: `Job #${jobId} not found` });
      }

      // Ensure job is currently in Processing state
      if (existingJob.status !== 'Processing') {
        return res.status(400).json({
          success: false,
          error: `Cannot complete job in '${existingJob.status}' state. Job must be 'Processing'.`,
        });
      }

      const completedJob = await completeIwbmsJob(jobId, resultStatus);
      if (completedJob) {
        addLog('iwbms_worker', 'system', 'IWBMS_JOB_COMPLETE', `Completed IWBMS check for MH: ${completedJob.mhNumber} -> ${resultStatus} (Job ID: ${jobId})`);
      }

      res.status(200).json({ success: true, job: completedJob });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to complete job' });
    }
  });

  // 6. Fail Job (Worker Token Protected, validates state)
  app.post('/api/iwbms/jobs/:id/fail', authenticateWorkerToken, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id, 10);
      if (isNaN(jobId)) {
        return res.status(400).json({ success: false, error: 'Invalid Job ID' });
      }

      const { errorMessage } = req.body;

      // Verify job exists
      const existingJob = await getMySQLIwbmsJobById(jobId);
      if (!existingJob) {
        return res.status(404).json({ success: false, error: `Job #${jobId} not found` });
      }

      if (existingJob.status !== 'Processing') {
        return res.status(400).json({
          success: false,
          error: `Cannot fail job in '${existingJob.status}' state. Job must be 'Processing'.`,
        });
      }

      const failedJob = await failIwbmsJob(jobId, errorMessage || 'Search failed or timed out');
      res.status(200).json({ success: true, job: failedJob });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fail job' });
    }
  });

  // 7. Retry Job (Admin Only)
  app.post('/api/iwbms/jobs/:id/retry', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const jobId = parseInt(req.params.id, 10);
      if (isNaN(jobId)) {
        return res.status(400).json({ success: false, error: 'Invalid Job ID' });
      }

      const existingJob = await getMySQLIwbmsJobById(jobId);
      if (!existingJob) {
        return res.status(404).json({ success: false, error: 'Job not found' });
      }

      const job = await retryIwbmsJob(jobId);
      addLog(perm.user?.username || 'admin', 'admin', 'IWBMS_JOB_CREATE', `Retried IWBMS job #${jobId} for MH: ${existingJob.mhNumber}`);

      res.status(200).json({ success: true, job });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to retry job' });
    }
  });

  // 8. Overall Job Counts & Status Summary (Admin / Staff UI)
  app.get('/api/iwbms/jobs/status', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const counts = await getMySQLIwbmsJobCounts();
      const workerStatus = getWorkerHeartbeatStatus();

      res.status(200).json({
        success: true,
        counts,
        worker: workerStatus,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get job status summary' });
    }
  });

  // 9. Get Single Job by ID (Staff / Admin)
  app.get('/api/iwbms/jobs/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const jobId = parseInt(req.params.id, 10);
      const job = await getMySQLIwbmsJobById(jobId);
      if (!job) {
        return res.status(404).json({ success: false, error: 'Job not found' });
      }
      res.status(200).json({ success: true, job });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get job' });
    }
  });

  // 10. Get Latest Job by MH Number (Staff / Admin)
  app.get('/api/iwbms/jobs/by-mh/:mhNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const job = await getLatestMySQLIwbmsJobByMh(req.params.mhNumber);
      res.status(200).json({ success: true, job });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get job by MH' });
    }
  });

  // 11. List Jobs with Filtering (Staff / Admin)
  app.get('/api/iwbms/jobs', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const status = req.query.status as any;
      const workerType = req.query.workerType as any;
      const mhNumber = req.query.mhNumber as string;
      const startDate = req.query.startDate as string;
      const endDate = req.query.endDate as string;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

      const jobs = await listMySQLIwbmsJobs({ status, workerType, mhNumber, startDate, endDate, limit });
      res.status(200).json({ success: true, count: jobs.length, jobs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list jobs' });
    }
  });

  // 12. Batch Enqueue API (Staff / Admin with canSeeIwbmsChecker)
  app.post('/api/iwbms/batch', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const { records, createdBy } = req.body;
      if (!Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ success: false, error: 'Records array is required and must not be empty' });
      }

      const caller = perm.user ? perm.user.username : (createdBy || 'staff');
      const stats = await createMySQLIwbmsBatchJobs(records, caller);

      addLog(
        caller,
        perm.user?.role || 'operator',
        'IWBMS_BATCH_ENQUEUE',
        `Batch enqueued ${stats.newJobs} IWBMS jobs (Total: ${stats.total}, Already Active: ${stats.alreadyQueued}, Invalid: ${stats.invalidMhNumbers})`
      );

      res.status(200).json({
        success: true,
        stats,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to batch enqueue jobs' });
    }
  });

  // 13. Retry All Failed Jobs (Admin Only)
  app.post('/api/iwbms/jobs/retry-all', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const retriedCount = await retryAllFailedIwbmsJobs();
      addLog(perm.user?.username || 'admin', 'admin', 'IWBMS_JOB_RETRY', `Retried all failed IWBMS jobs (${retriedCount} jobs re-queued)`);

      res.status(200).json({ success: true, retriedCount });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to retry failed jobs' });
    }
  });

  // 14. Recover Stale Processing Jobs (Admin Only)
  app.post('/api/iwbms/jobs/recover-stale', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const staleMinutes = req.body?.staleMinutes ? Number(req.body.staleMinutes) : 15;
      const recoveredCount = await recoverStaleProcessingIwbmsJobs(staleMinutes);

      res.status(200).json({ success: true, recoveredCount });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to recover stale jobs' });
    }
  });

  // 15. Get Verification History Log
  app.get('/api/iwbms/history', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeIwbmsChecker');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const mhNumber = req.query.mhNumber as string;
      const workerType = req.query.workerType as string;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;

      const history = await getIwbmsCheckHistory({ mhNumber, workerType, limit });
      res.status(200).json({ success: true, history });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch verification history' });
    }
  });

  // =========================================================================
  // CLAIM PAYMENTS MODULE API ENDPOINTS
  // =========================================================================

  // 1. Get Claim Payments Dashboard Key Stats
  app.get('/api/claim-payments/stats', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const subAgentId = perm.user?.role === 'sub_agent' ? perm.user.id : (req.query.subAgentId as string || undefined);
      const stats = await getMySQLClaimPaymentsDashboardStats(subAgentId);
      res.json({ success: true, stats });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch claim payments stats' });
    }
  });

  // 2. Get Commission Settings
  app.get('/api/claim-payments/settings', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const settings = await getMySQLCommissionSettings();
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch commission settings' });
    }
  });

  // 3. Update Commission Settings (Admin Only)
  app.post('/api/claim-payments/settings', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageCommissionSettings');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const settings = await updateMySQLCommissionSettings(req.body);
      addLog(
        perm.user?.username || 'admin',
        perm.user?.role || 'admin',
        'SYSTEM_SETTINGS_UPDATE',
        `Updated Claim Payment Commission Settings (Direct: ${settings.directWorkerCommissionRate}%, Officer: ${settings.defaultOfficerCommissionRate}%)`
      );
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update commission settings' });
    }
  });

  // 4. Get Payment Lists
  app.get('/api/claim-payments/lists', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const subAgentId = perm.user?.role === 'sub_agent' ? perm.user.id : (req.query.subAgentId as string || undefined);
      const lists = await getMySQLClaimPaymentLists(subAgentId);
      res.json({ success: true, lists });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch payment lists' });
    }
  });

  // 5. Create or Update Payment List
  app.post('/api/claim-payments/lists', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const list = await createMySQLClaimPaymentList({
        ...req.body,
        createdByUserId: perm.user?.id,
        createdBy: perm.user?.name || perm.user?.username,
      });

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_LIST_CREATE',
        `Created/Updated Claim Payment List #${list.listNumber}`
      );

      res.json({ success: true, list });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to create payment list' });
    }
  });

  // 6. Update List Details / Status
  app.put('/api/claim-payments/lists/:listNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      let list = await updateMySQLClaimPaymentList(req.params.listNumber, req.body);
      if (!list) {
        list = await createMySQLClaimPaymentList({
          listNumber: req.params.listNumber,
          ...req.body,
          createdByUserId: perm.user?.id,
          createdBy: perm.user?.name || perm.user?.username,
        });
      }

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_LIST_UPDATE',
        `Updated Claim Payment List #${req.params.listNumber} status to ${req.body.status || 'updated'}`
      );

      res.json({ success: true, list });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update payment list' });
    }
  });

  // 6.5 Check List Deletability / Linked Records
  app.get('/api/claim-payments/lists/:listNumber/check-delete', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const listNumber = req.params.listNumber;
      const result = await checkClaimListLinkedRecords(listNumber);
      res.json({ success: true, listNumber, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to check list deletion status' });
    }
  });

  // 7. Delete List
  app.delete('/api/claim-payments/lists/:listNumber', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const listNumber = req.params.listNumber;

      // Safety check: verify no linked claims, payments, or commission records exist
      const check = await checkClaimListLinkedRecords(listNumber);
      if (!check.canDelete) {
        return res.status(400).json({
          success: false,
          error: check.reason || 'Cannot delete list: linked records exist.',
          linkedDetails: check,
        });
      }

      await deleteMySQLClaimPaymentList(listNumber);
      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'admin',
        'CLAIM_PAYMENT_LIST_DELETE',
        `Deleted Claim Payment List #${listNumber}`
      );

      res.json({ success: true, message: `List #${listNumber} deleted successfully` });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete payment list' });
    }
  });

  // 8. Get Claim Payment Workers with Filters
  app.get('/api/claim-payments/workers', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const subAgentId = perm.user?.role === 'sub_agent' ? perm.user.id : (req.query.subAgentId as string || undefined);
      const workers = await getMySQLClaimPaymentWorkers({
        listNumber: req.query.listNumber as string,
        subAgentId,
        search: req.query.search as string,
        status: req.query.status as string,
        taluka: req.query.taluka as string,
      });

      res.json({ success: true, workers, count: workers.length });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch claim payment workers' });
    }
  });

  // 9. Get Single Worker details with collection installments
  app.get('/api/claim-payments/workers/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const worker = await getMySQLClaimPaymentWorkerById(req.params.id);
      if (!worker) {
        return res.status(404).json({ success: false, error: 'Worker record not found' });
      }

      // Check sub-agent isolation
      if (perm.user?.role === 'sub_agent' && worker.subAgentId && worker.subAgentId !== perm.user.id) {
        return res.status(403).json({ success: false, error: 'Access denied: You can only view your own sub-agent workers' });
      }

      res.json({ success: true, worker });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch worker details' });
    }
  });

  // 10. Update Worker details
  app.put('/api/claim-payments/workers/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const worker = await updateMySQLClaimPaymentWorker(req.params.id, req.body);
      if (!worker) {
        return res.status(404).json({ success: false, error: 'Worker record not found' });
      }

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_WORKER_UPDATE',
        `Updated Claim Payment Worker ${worker.workerName} (${worker.mhNumber})`
      );

      res.json({ success: true, worker });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update worker' });
    }
  });

  // 11. Delete Worker
  app.delete('/api/claim-payments/workers/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      await deleteMySQLClaimPaymentWorker(req.params.id);
      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_WORKER_DELETE',
        `Deleted Claim Payment Worker ID ${req.params.id}`
      );

      res.json({ success: true, message: 'Worker record deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete worker' });
    }
  });

  // 12. Import Excel Claim List Workers
  app.post('/api/claim-payments/import', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const { listNumber, listDate, workers } = req.body;
      if (!listNumber || !workers || !Array.isArray(workers) || workers.length === 0) {
        return res.status(400).json({ success: false, error: 'List Number and non-empty workers array are required' });
      }

      const result = await importMySQLClaimPaymentWorkers({
        listNumber,
        listDate,
        workers,
        createdByUserId: perm.user?.id,
        createdBy: perm.user?.name || perm.user?.username,
      });

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_IMPORT_EXCEL',
        `Imported List #${listNumber}: ${result.importedCount} workers added, ${result.duplicateCount} duplicates skipped`
      );

      res.json({ success: true, result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to import workers' });
    }
  });

  // 13. Get Commission Collections
  app.get('/api/claim-payments/collections', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const collections = await getMySQLClaimCommissionCollections(
        req.query.workerPaymentId as string,
        req.query.listNumber as string
      );
      res.json({ success: true, collections });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch collections' });
    }
  });

  // 14. Record a Commission Collection Payment
  app.post('/api/claim-payments/collections', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const collection = await addMySQLClaimCommissionCollection({
        ...req.body,
        createdByUserId: perm.user?.id,
        createdBy: perm.user?.name || perm.user?.username,
      });

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_COMMISSION_COLLECTION_ADD',
        `Collected ₹${collection.receivedAmount} commission from ${collection.workerName} (${collection.mhNumber}) for List #${collection.listNumber}`
      );

      res.json({ success: true, collection });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to record commission collection' });
    }
  });

  // 15. Delete Commission Collection
  app.delete('/api/claim-payments/collections/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      await deleteMySQLClaimCommissionCollection(req.params.id);
      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_COMMISSION_COLLECTION_DELETE',
        `Deleted Commission Collection ID ${req.params.id}`
      );

      res.json({ success: true, message: 'Collection entry deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete collection entry' });
    }
  });

  // 16. Get Expenses
  app.get('/api/claim-payments/expenses', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const expenses = await getMySQLClaimPaymentExpenses(req.query.listNumber as string);
      res.json({ success: true, expenses });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch expenses' });
    }
  });

  // 17. Create Expense
  app.post('/api/claim-payments/expenses', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageExpenses');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const expense = await createMySQLClaimPaymentExpense({
        ...req.body,
        createdByUserId: perm.user?.id,
        createdBy: perm.user?.name || perm.user?.username,
      });

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_EXPENSE_ADD',
        `Added Claim Payment Expense: ₹${expense.amount} (${expense.category} - ${expense.description})`
      );

      res.json({ success: true, expense });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to create expense' });
    }
  });

  // 18. Delete Expense
  app.delete('/api/claim-payments/expenses/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageExpenses');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      await deleteMySQLClaimPaymentExpense(req.params.id);
      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_PAYMENT_EXPENSE_DELETE',
        `Deleted Claim Payment Expense ID ${req.params.id}`
      );

      res.json({ success: true, message: 'Expense deleted successfully' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete expense' });
    }
  });

  // 19. Get Officer Commissions
  app.get('/api/claim-payments/officer-commissions', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canSeeClaimPayments');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const officerCommissions = await getMySQLClaimOfficerCommissions(req.query.listNumber as string);
      res.json({ success: true, officerCommissions });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch officer commissions' });
    }
  });

  // 20. Update Officer Commission
  app.put('/api/claim-payments/officer-commissions/:id', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'canManageOfficerCommission');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({ error: perm.error });
      }

      const officerCommission = await updateMySQLClaimOfficerCommission(req.params.id, req.body);
      if (!officerCommission) {
        return res.status(404).json({ success: false, error: 'Officer commission record not found' });
      }

      addLog(
        perm.user?.username || 'user',
        perm.user?.role || 'operator',
        'CLAIM_OFFICER_COMMISSION_UPDATE',
        `Updated Officer Commission for ${officerCommission.taluka} (List #${officerCommission.listNumber}) to ${officerCommission.paymentStatus}`
      );

      res.json({ success: true, officerCommission });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update officer commission' });
    }
  });

  // ==========================================================================
  // ADHIKARI COMMISSION MANAGEMENT (TALUKA-WISE TOTAL ENTRY) API ENDPOINTS
  // ==========================================================================

  // 1. Get Adhikari Commission records with optional listNumber and taluka filters (Admin Only)
  app.get('/api/adhikari-commissions', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({
          success: false,
          error: perm.error || 'Access Denied: Admin role required for Adhikari Commission Management.',
        });
      }
      const listNumber = typeof req.query.listNumber === 'string' ? req.query.listNumber : undefined;
      const taluka = typeof req.query.taluka === 'string' ? req.query.taluka : undefined;
      const records = await getMySQLAdhikariCommissions(listNumber, taluka);
      res.json({ success: true, records });
    } catch (err: any) {
      console.error('[API Error] Failed fetching adhikari commissions:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'अधिकारी कमिशन डेटा मिळवताना Database त्रुटी आली.',
      });
    }
  });

  // 2. Get specific Adhikari Commission record for exact List Number + Taluka (Admin Only)
  app.get('/api/adhikari-commissions/:listNumber/:taluka', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({
          success: false,
          error: perm.error || 'Access Denied: Admin role required for Adhikari Commission Management.',
        });
      }
      const { listNumber, taluka } = req.params;
      const record = await getMySQLAdhikariCommissionByListAndTaluka(listNumber, taluka);
      res.json({ success: true, record });
    } catch (err: any) {
      console.error('[API Error] Failed fetching adhikari commission for taluka:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'संबंधित तालुक्याची कमिशन माहिती मिळवताना त्रुटी आली.',
      });
    }
  });

  // 3. Save / Upsert Adhikari Commission Entry (Database Insert or Update - Admin Only)
  app.post('/api/adhikari-commissions/save', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) {
        return res.status(perm.status || 403).json({
          success: false,
          error: perm.error || 'Access Denied: Admin role required for Adhikari Commission Management.',
        });
      }

      const {
        listNumber,
        taluka,
        totalClaimsCount,
        enterAmount,
        paidAmount,
        paidDate,
        createdBy,
      } = req.body || {};

      if (!listNumber || !String(listNumber).trim()) {
        return res.status(400).json({ success: false, error: 'List Number अनिवार्य आहे.' });
      }
      if (!taluka || !String(taluka).trim()) {
        return res.status(400).json({ success: false, error: 'Taluka अनिवार्य आहे.' });
      }

      const numEnter = parseFloat(enterAmount ?? '0');
      if (isNaN(numEnter) || numEnter < 0) {
        return res.status(400).json({ success: false, error: 'कृपया वैध Enter Amount प्रविष्ट करा (किमान ०).' });
      }

      const numPaid = parseFloat(paidAmount ?? '0');
      if (isNaN(numPaid) || numPaid < 0) {
        return res.status(400).json({ success: false, error: 'कृपया वैध Paid Amount प्रविष्ट करा (किमान ०).' });
      }

      // Mandatory validation: Paid Amount cannot exceed Enter Amount
      if (numPaid > numEnter) {
        return res.status(400).json({
          success: false,
          error: `Paid Amount (₹${numPaid.toLocaleString('en-IN')}) हे Enter Amount (₹${numEnter.toLocaleString('en-IN')}) पेक्षा जास्त असू शकत नाही.`,
        });
      }

      const saved = await upsertMySQLAdhikariCommission({
        listNumber: String(listNumber).trim(),
        taluka: String(taluka).trim(),
        totalClaimsCount: parseInt(totalClaimsCount ?? '0', 10) || 0,
        enterAmount: numEnter,
        paidAmount: numPaid,
        paidDate: paidDate ? String(paidDate).trim() : '',
        createdBy: createdBy || perm.user?.name || perm.user?.username || 'Admin',
      });

      addLog(
        perm.user?.username || createdBy || 'admin',
        perm.user?.role || 'admin',
        'ADHIKARI_COMMISSION_SAVE',
        `Saved Adhikari Commission for ${saved.taluka} (List #${saved.listNumber}): Enter ₹${saved.enterAmount}, Paid ₹${saved.paidAmount}, Pending ₹${saved.pendingAmount}`
      );

      res.json({
        success: true,
        message: `यादी क्र. ${saved.listNumber} मधील ${saved.taluka} तालुक्याची अधिकारी कमिशन नोंद Database मध्ये यशस्वीरीत्या सेव्ह झाली!`,
        record: saved,
      });
    } catch (err: any) {
      console.error('[API Error] Failed saving adhikari commission:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'अधिकारी कमिशन Database मध्ये सेव्ह करताना त्रुटी आली.',
      });
    }
  });

  // 4. Get List Payment Completion status from Database
  app.get('/api/claim-list-payment-status', async (_req, res) => {
    try {
      const completedLists = await getMySQLCompletedLists();
      res.json({ success: true, completedLists });
    } catch (err: any) {
      console.error('[API Error] Failed fetching completed lists status:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'पेमेंट स्टेटस डेटाबेसवरून मिळवताना त्रुटी आली.',
      });
    }
  });

  // 5. Update List Payment Completion status in Database
  app.post('/api/claim-list-payment-status', async (req, res) => {
    try {
      const { listNumber, isCompleted, markedBy } = req.body || {};
      if (!listNumber || !String(listNumber).trim()) {
        return res.status(400).json({ success: false, error: 'List Number अनिवार्य आहे.' });
      }

      await setMySQLListPaymentCompleted(
        String(listNumber).trim(),
        Boolean(isCompleted),
        markedBy || 'Admin / Operator'
      );

      res.json({
        success: true,
        listNumber: String(listNumber).trim(),
        isCompleted: Boolean(isCompleted),
        message: `यादी क्र. ${listNumber} चे पेमेंट स्टेटस Database मध्ये यशस्वीरीत्या अपडेट केले.`,
      });
    } catch (err: any) {
      console.error('[API Error] Failed updating list payment completion status:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'पेमेंट स्टेटस Database मध्ये अपडेट करताना त्रुटी आली.',
      });
    }
  });

  const ALLOWED_OCR_MIME_TYPES = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
  ]);

  const uploadOcrDocument = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const allowedExts = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);
      if (ALLOWED_OCR_MIME_TYPES.has((file.mimetype || '').toLowerCase()) || allowedExts.has(ext)) {
        cb(null, true);
      } else {
        cb(new Error('Unsupported document type. Allowed formats: PDF, PNG, JPG, WEBP.'));
      }
    },
  });

  // OCR Parse endpoint powered by Gemini Vision (@google/genai)
  app.post(
    '/api/ocr-parse',
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('multipart/form-data')) {
        uploadOcrDocument.single('file')(req, res, (err: any) => {
          if (err) {
            return res.status(400).json({ success: false, error: err.message || 'Document upload error' });
          }
          next();
        });
      } else {
        next();
      }
    },
    async (req: express.Request, res: express.Response) => {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return res.status(501).json({
          success: false,
          error: 'AI OCR extraction is not configured on this server (GEMINI_API_KEY is missing).',
        });
      }

      let base64Data = '';
      let mimeType = '';

      if (req.file && req.file.buffer) {
        base64Data = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype || 'application/pdf';
      } else if (req.body?.base64 && typeof req.body.base64 === 'string') {
        const raw = req.body.base64.trim();
        const dataUrlMatch = raw.match(/^data:([^;]+);base64,(.+)$/);
        if (dataUrlMatch) {
          mimeType = dataUrlMatch[1];
          base64Data = dataUrlMatch[2];
        } else {
          base64Data = raw;
          mimeType = typeof req.body.mimeType === 'string' ? req.body.mimeType : 'image/jpeg';
        }
      }

      if (!base64Data) {
        return res.status(400).json({
          success: false,
          error: 'Please upload a PDF, PNG, JPG, or WEBP document for OCR extraction.',
        });
      }

      if (!ALLOWED_OCR_MIME_TYPES.has(mimeType.toLowerCase())) {
        return res.status(400).json({
          success: false,
          error: 'Unsupported document MIME type. Allowed formats: PDF, PNG, JPG, WEBP.',
        });
      }

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        const response = await ai.models.generateContent({
          model: process.env.GEMINI_OCR_MODEL || 'gemini-2.5-flash',
          contents: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
              },
            },
            {
              text:
                'Extract MBOCWW construction worker registration / Aadhaar / bank details from this document. ' +
                'Return empty strings for any field not clearly visible in the document. Do not fabricate or guess values.',
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                workerName: { type: Type.STRING },
                fatherName: { type: Type.STRING },
                dob: { type: Type.STRING },
                gender: { type: Type.STRING },
                aadhaarNumber: { type: Type.STRING },
                mhNumber: { type: Type.STRING },
                taluka: { type: Type.STRING },
                district: { type: Type.STRING },
                bankName: { type: Type.STRING },
                accountNumber: { type: Type.STRING },
                ifsc: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
              },
              required: [
                'workerName',
                'fatherName',
                'dob',
                'gender',
                'aadhaarNumber',
                'mhNumber',
                'taluka',
                'district',
                'bankName',
                'accountNumber',
                'ifsc',
              ],
            },
          },
        });

        const rawText = (response.text || '').trim();
        if (!rawText) {
          return res.status(502).json({
            success: false,
            error: 'OCR service returned an empty response for this document.',
          });
        }

        const parsed = JSON.parse(rawText);
        const { confidence, ...extracted } = parsed;

        return res.json({
          success: true,
          extracted: {
            workerName: extracted.workerName || '',
            fatherName: extracted.fatherName || '',
            dob: extracted.dob || '',
            gender: extracted.gender || '',
            aadhaarNumber: extracted.aadhaarNumber || '',
            mhNumber: extracted.mhNumber || '',
            taluka: extracted.taluka || '',
            district: extracted.district || '',
            bankName: extracted.bankName || '',
            accountNumber: extracted.accountNumber || '',
            ifsc: extracted.ifsc || '',
          },
          confidence: typeof confidence === 'number' ? confidence : null,
        });
      } catch (err: any) {
        console.error('[OCR Parse Error]', err);
        return res.status(500).json({
          success: false,
          error: err?.message || 'Failed to extract document fields using Gemini Vision OCR.',
        });
      }
    }
  );

  // =========================================================================
  // 📋 INACTIVE RENEWAL CHECKING & VERIFICATION QUEUE API ENDPOINTS
  // =========================================================================

  const ALLOWED_RENEWAL_EXTENSIONS = new Set(['.xlsx', '.xls', '.csv']);
  const uploadRenewalCheck = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB max
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (ALLOWED_RENEWAL_EXTENSIONS.has(ext)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only .xlsx, .xls, and .csv files are allowed.'));
      }
    },
  });

  function parseRawRowsToRenewalItems(rows: any[]) {
    const items: Array<{ workerName: string; mhNumber: string; mobileNumber?: string }> = [];
    if (!Array.isArray(rows) || rows.length === 0) return items;

    // Check if the keys themselves look like data (headerless CSV)
    const firstRowKeys = Object.keys(rows[0] || {});
    const headerHasMh = firstRowKeys.some((k) => /^(MH|mh)[\s\-_]?[0-9]+/i.test(k.trim()));
    if (headerHasMh) {
      // Row 1 was eaten as headers! Extract row 1 as well
      let hName = '';
      let hMh = '';
      let hMobile = '';
      for (const k of firstRowKeys) {
        const cleanK = k.replace(/[\t\r\n"']/g, '').trim();
        if (/^(MH|mh)[\s\-_]?[0-9]+/i.test(cleanK)) {
          hMh = cleanK;
        } else if (cleanK.replace(/\D/g, '').length === 10) {
          hMobile = cleanK.replace(/\D/g, '');
        } else if (cleanK.length > 2 && isNaN(Number(cleanK))) {
          hName = cleanK;
        }
      }
      if (hMh) {
        items.push({
          workerName: hName || 'Worker',
          mhNumber: hMh.toUpperCase(),
          mobileNumber: hMobile || undefined,
        });
      }
    }

    for (const row of rows) {
      const keys = Object.keys(row);
      const getVal = (candidates: string[]) => {
        for (const cand of candidates) {
          const matchedKey = keys.find(
            (k) => k.trim().toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '') === cand
          );
          if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
            const val = String(row[matchedKey]).replace(/[\t\r\n"']/g, '').trim();
            if (val) return val;
          }
        }
        return '';
      };

      let workerName = getVal([
        'workername', 'worker', 'name', 'fullname', 'कामगाराचेनाव', 'कामगारनाव', 'नाव', 'कामगार'
      ]);
      let mhNumber = getVal([
        'mhnumber', 'mhno', 'mh', 'नोंदणीक्रमांक', 'एमएचनंबर', 'नोंदणीक्र', 'registrationnumber', 'registrationno', 'regno', 'workerid'
      ]);
      let mobileNumber = getVal([
        'mobilenumber', 'mobile', 'mobileno', 'फोन', 'मोबाईल', 'मोबाईलक्रमांक', 'फोननंबर', 'phone', 'phonenumber', 'contact', 'contactno'
      ]);

      if (!mhNumber) {
        for (const k of keys) {
          const val = String(row[k] || '').replace(/[\t\r\n"']/g, '').trim();
          if (/^(MH|mh)[\s\-_]?[0-9]+/i.test(val)) {
            mhNumber = val;
            break;
          }
        }
      }

      if (!mobileNumber) {
        for (const k of keys) {
          const val = String(row[k] || '').replace(/[\t\r\n"']/g, '').trim();
          const cleanDigits = val.replace(/\D/g, '');
          if (cleanDigits.length === 10 && !val.toUpperCase().startsWith('MH')) {
            mobileNumber = cleanDigits;
            break;
          }
        }
      }

      if (!workerName) {
        for (const k of keys) {
          const val = String(row[k] || '').replace(/[\t\r\n"']/g, '').trim();
          if (val && isNaN(Number(val)) && val !== mhNumber && val.length > 2 && !val.includes('@')) {
            workerName = val;
            break;
          }
        }
      }

      const cleanMobile = mobileNumber ? String(mobileNumber).replace(/[\t\r\n"']/g, '').replace(/\D/g, '').slice(-10) : undefined;

      if (mhNumber || workerName) {
        items.push({
          workerName: workerName || '',
          mhNumber: (mhNumber || '').replace(/[\t\r\n"']/g, '').trim().toUpperCase(),
          mobileNumber: cleanMobile || undefined,
        });
      }
    }
    return items;
  }

  // 1. IMPORT PREVIEW: Parse & run safe matching before permanent save (Rule B, L, M)
  app.post(
    '/api/renewal-check/preview',
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('multipart/form-data')) {
        uploadRenewalCheck.single('file')(req, res, (err: any) => {
          if (err) {
            return res.status(400).json({ success: false, error: err.message || 'File upload parsing error' });
          }
          next();
        });
      } else {
        next();
      }
    },
    async (req: express.Request, res: express.Response) => {
      try {
        let rawItems: Array<{ workerName?: string; mhNumber?: string; mobileNumber?: string }> = [];
        let filename = `preview_${Date.now()}.xlsx`;

        if (Array.isArray(req.body?.items) && req.body.items.length > 0) {
          rawItems = parseRawRowsToRenewalItems(req.body.items);
          if (req.body.filename) filename = String(req.body.filename);
        } else if (Array.isArray(req.body?.records) && req.body.records.length > 0) {
          rawItems = parseRawRowsToRenewalItems(req.body.records);
          if (req.body.filename) filename = String(req.body.filename);
        } else if (req.body?.base64) {
          if (req.body.filename) filename = String(req.body.filename);
          const buf = Buffer.from(req.body.base64, 'base64');
          const workbook = XLSX.read(buf, { type: 'buffer', cellDates: true });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            return res.status(400).json({ success: false, error: 'एक्सेल फाईलमध्ये कोणतीही शीट आढळली नाही (Empty workbook).' });
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          rawItems = parseRawRowsToRenewalItems(rawRows);
        } else if (req.file && req.file.buffer) {
          filename = req.file.originalname || filename;
          const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            return res.status(400).json({ success: false, error: 'एक्सेल फाईलमध्ये कोणतीही शीट आढळली नाही (Empty workbook).' });
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          rawItems = parseRawRowsToRenewalItems(rawRows);
        } else {
          return res.status(400).json({
            success: false,
            error: 'कृपया एक्सेल (.xlsx/.xls) किंवा CSV फाईल निवडा (No file or records provided).',
          });
        }

        if (rawItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'एक्सेल फाईलमध्ये कोणतीही नोंद आढळली नाही. कृपया फाईल तपासा.',
          });
        }

        const previewResult = await previewRenewalCheckExcel(filename, rawItems);
        res.json({
          success: true,
          ...previewResult,
        });
      } catch (err: any) {
        console.error('[Renewal Check Preview Error]', err);
        res.status(500).json({
          success: false,
          error: err?.message || 'एक्सेल प्रिव्ह्यू करताना त्रुटी आली.',
        });
      }
    }
  );

  // 2. CONFIRM IMPORT: Insert into batch master & queue only after explicit confirmation (Rule M, K)
  app.post('/api/renewal-check/confirm-import', async (req: express.Request, res: express.Response) => {
    try {
      const { batchId, filename, validItems, assignedTo, assignedToName, skipDuplicates, skipAlreadyInQueue } = req.body;
      if (!Array.isArray(validItems) || validItems.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'इम्पोर्ट करण्यासाठी कोणतेही वैध रेकॉर्ड उपलब्ध नाहीत (No valid items provided).',
        });
      }

      const importedBy =
        (req.headers['x-user-name'] as string) ||
        (req.headers['x-user-username'] as string) ||
        (req.body?.importedBy as string) ||
        'Staff Operator';

      const safeFilename = filename || `import_${Date.now()}.xlsx`;

      const result = await confirmRenewalCheckBatch(
        batchId,
        safeFilename,
        validItems,
        importedBy,
        assignedTo,
        assignedToName,
        {
          skipDuplicates: skipDuplicates !== false,
          skipAlreadyInQueue: skipAlreadyInQueue !== false,
        }
      );

      res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      console.error('[Renewal Check Confirm Import Error]', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'बॅच आयात करताना त्रुटी आली.',
      });
    }
  });

  // 3. Upload Excel / CSV file (Legacy direct upload fallback)
  app.post(
    '/api/renewal-check/upload',
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('multipart/form-data')) {
        uploadRenewalCheck.single('file')(req, res, (err: any) => {
          if (err) {
            return res.status(400).json({ success: false, error: err.message || 'File upload parsing error' });
          }
          next();
        });
      } else {
        next();
      }
    },
    async (req: express.Request, res: express.Response) => {
      try {
        let rawItems: Array<{ workerName: string; mhNumber: string; mobileNumber?: string }> = [];
        let filename = `upload_${Date.now()}.xlsx`;
        const createdBy =
          (req.headers['x-user-name'] as string) ||
          (req.headers['x-user-username'] as string) ||
          (req.body?.createdBy as string) ||
          'Staff Operator';

        if (Array.isArray(req.body?.items) && req.body.items.length > 0) {
          rawItems = parseRawRowsToRenewalItems(req.body.items);
          if (req.body.filename) filename = String(req.body.filename);
        } else if (Array.isArray(req.body?.records) && req.body.records.length > 0) {
          rawItems = parseRawRowsToRenewalItems(req.body.records);
          if (req.body.filename) filename = String(req.body.filename);
        } else if (req.body?.base64) {
          if (req.body.filename) filename = String(req.body.filename);
          const buf = Buffer.from(req.body.base64, 'base64');
          const workbook = XLSX.read(buf, { type: 'buffer', cellDates: true });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            return res.status(400).json({ success: false, error: 'एक्सेल फाईलमध्ये कोणतीही शीट आढळली नाही.' });
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          rawItems = parseRawRowsToRenewalItems(rawRows).filter((i) => i.workerName && i.mhNumber);
        } else if (req.file && req.file.buffer) {
          filename = req.file.originalname || filename;
          const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) {
            return res.status(400).json({ success: false, error: 'एक्सेल फाईलमध्ये कोणतीही शीट आढळली नाही.' });
          }
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
          rawItems = parseRawRowsToRenewalItems(rawRows).filter((i) => i.workerName && i.mhNumber);
        } else {
          return res.status(400).json({
            success: false,
            error: 'कृपया एक्सेल (.xlsx/.xls) किंवा CSV फाईल निवडा.',
          });
        }

        if (rawItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'एक्सेल फाईलमध्ये वैध "Worker Name" आणि "MH Number" स्तंभ (Columns) सापडले नाहीत.',
          });
        }

        const batchId = await generateNextRenewalBatchId();
        const result = await confirmRenewalCheckBatch(
          batchId,
          filename,
          rawItems,
          createdBy,
          undefined,
          undefined,
          {
            skipDuplicates: true,
            skipAlreadyInQueue: true,
          }
        );

        return res.json({
          success: true,
          ...result,
        });
      } catch (e: any) {
        console.error('[Renewal Check Upload Error]', e);
        return res.status(500).json({
          success: false,
          error: e?.message || 'एक्सेल अपलोड करताना त्रुटी आली.',
        });
      }
    }
  );

  // 4. Get list of all batches (Rule K)
  app.get('/api/renewal-check/batches', async (_req, res) => {
    try {
      const batches = await getRenewalCheckBatches();
      res.json({ success: true, batches });
    } catch (e: any) {
      console.error('[Renewal Check Batches Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'बॅच सूची लोड करताना त्रुटी आली.' });
    }
  });

  // 5. Get batch details & queue items with server-side search & filters (Rule P, O)
  app.get('/api/renewal-check/batch/:batchId', async (req, res) => {
    try {
      const batchId = req.params.batchId;
      const status = typeof req.query.status === 'string' ? req.query.status : (typeof req.query.filterStatus === 'string' ? req.query.filterStatus : undefined);
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const assignedTo = typeof req.query.assignedTo === 'string' ? req.query.assignedTo : undefined;
      const dateFilter = typeof req.query.date === 'string' ? req.query.date : undefined;

      const details = await getRenewalCheckBatchDetails(batchId, status, search, assignedTo, dateFilter);
      res.json({
        success: true,
        batch: details.batch,
        stats: details.stats,
        items: details.items,
      });
    } catch (e: any) {
      console.error('[Renewal Check Batch Detail Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'बॅच तपशील लोड करताना त्रुटी आली.' });
    }
  });

  // 6. RENEWAL HISTORY BEFORE PROCESSING: Get full worker history & duplicate check (Rule C, D)
  app.get('/api/renewal-check/worker-history/:queueItemId', async (req, res) => {
    try {
      const queueItemId = Number(req.params.queueItemId);
      if (isNaN(queueItemId) || queueItemId <= 0) {
        return res.status(400).json({ success: false, error: 'अवैध Queue Item ID.' });
      }

      const history = await getRenewalCheckWorkerHistory(queueItemId);
      res.json({ success: true, ...history });
    } catch (err: any) {
      console.error('[Renewal Check Worker History Error]', err);
      res.status(500).json({ success: false, error: err?.message || 'कामगाराचा इतिहास लोड करताना त्रुटी आली.' });
    }
  });

  // 7. Update status & notes of a single queue item with double-click & duplicate protection (Rule D, E, F, I, T, V)
  app.patch('/api/renewal-check/item/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'अवैध आयडी (Invalid Item ID).' });
      }

      const { status, operatorNotes, renewalDetails } = req.body;
      if (!status) {
        return res.status(400).json({ success: false, error: 'स्थिती (status) आवश्यक आहे.' });
      }

      // Safe user identity from authenticated headers / token (Rule V)
      const processedBy =
        (req.headers['x-user-id'] as string) ||
        (req.body.processedBy ? String(req.body.processedBy) : '1');
      const processedByName =
        (req.headers['x-user-name'] as string) ||
        (req.headers['x-user-username'] as string) ||
        req.body.processedByName ||
        'Staff Operator';
      const userRole =
        (req.headers['x-user-role'] as string) ||
        (req.body.userRole ? String(req.body.userRole) : undefined);

      const updateResult = await updateRenewalCheckQueueItemStatus(id, {
        status,
        operatorNotes,
        processedBy,
        processedByName,
        userRole,
        renewalDetails,
      });

      res.json({
        success: true,
        updatedItem: updateResult.updatedItem,
        stats: updateResult.stats,
        createdRenewal: updateResult.createdRenewal,
        nextPendingItemId: updateResult.nextPendingItemId,
        duplicateWarning: updateResult.duplicateWarning,
      });
    } catch (e: any) {
      console.error('[Renewal Check Item Update Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'स्थिती अपडेट करताना त्रुटी आली.' });
    }
  });


  // 8. Assign queue items to operator (Rule O)
  app.post('/api/renewal-check/batch/:batchId/assign', async (req, res) => {
    try {
      const batchId = req.params.batchId;
      const { itemIds, assignedTo, assignedToName } = req.body;

      if (!Array.isArray(itemIds) || itemIds.length === 0) {
        return res.status(400).json({ success: false, error: 'किमान एक नोंद निवडणे आवश्यक आहे (itemIds missing).' });
      }
      if (!assignedTo) {
        return res.status(400).json({ success: false, error: 'ऑपरेटर निवडणे आवश्यक आहे (assignedTo missing).' });
      }

      const changedBy = (req.headers['x-user-id'] as string) || '1';
      const changedByName = (req.headers['x-user-name'] as string) || 'Admin';

      const result = await assignRenewalCheckQueueItems(
        batchId,
        itemIds,
        assignedTo,
        assignedToName || 'Operator',
        changedBy,
        changedByName
      );

      res.json({ success: true, ...result });
    } catch (err: any) {
      console.error('[Renewal Check Assign Error]', err);
      res.status(500).json({ success: false, error: err?.message || 'ऑपरेटर नियुक्त करताना त्रुटी आली.' });
    }
  });

  // 9. Audit Log: Retrieve status audit trail (Rule T)
  app.get('/api/renewal-check/audit', async (req, res) => {
    try {
      const queueItemId = req.query.queueItemId ? Number(req.query.queueItemId) : undefined;
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;

      const auditLogs = await getRenewalCheckAuditLogs(queueItemId, batchId);
      res.json({ success: true, auditLogs });
    } catch (err: any) {
      console.error('[Renewal Check Audit Error]', err);
      res.status(500).json({ success: false, error: err?.message || 'ऑडिट लॉग लोड करताना त्रुटी आली.' });
    }
  });

  // 10. EXPORTS: Formatted Excel exports with exact required columns (Rule S)
  app.get('/api/renewal-check/export/:batchId', async (req, res) => {
    try {
      const batchId = req.params.batchId;
      const filter = typeof req.query.filter === 'string' ? req.query.filter : 'ALL';
      const format = typeof req.query.format === 'string' ? req.query.format : 'xlsx';

      const rows = await getRenewalCheckExportData(batchId, filter);

      if (format === 'json') {
        return res.json({ success: true, count: rows.length, data: rows });
      }

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ 'माहिती': 'कोणतीही नोंद आढळली नाही' }]);

      // Set nice column widths for the required fields:
      // Worker Name, MH Number, Mobile, Status, Renewal Date, Last Renewal, Next Renewal, Operator, Processed Date, Remarks
      ws['!cols'] = [
        { wch: 8 },  // Sr No
        { wch: 28 }, // Worker Name
        { wch: 22 }, // MH Number
        { wch: 16 }, // Mobile
        { wch: 26 }, // Status
        { wch: 18 }, // Renewal Date
        { wch: 18 }, // Last Renewal
        { wch: 18 }, // Next Renewal
        { wch: 20 }, // Operator
        { wch: 22 }, // Processed Date
        { wch: 35 }, // Remarks
      ];

      let sheetName = 'सर्व नोंदी (All)';
      if (filter === 'PENDING') sheetName = 'प्रलंबित (Pending Verification)';
      if (filter === 'PENDING_CALL') sheetName = 'प्रलंबित व फॉलो-अप (Pending)';
      if (filter === 'RENEWED') sheetName = 'नूतनीकरण पूर्ण (Renewed)';
      if (filter === 'ALREADY_RENEWED') sheetName = 'आधीच झालेले (Already Renewed)';
      if (filter === 'CALL_PENDING') sheetName = 'कॉल करणे बाकी (Call Needed)';
      if (filter === 'ISSUE_REJECTED') sheetName = 'अडचण किंवा नाकारले (Issues)';

      XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31));

      const fileBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      const safeFilename = `Renewal_Verification_${batchId}_${filter}.xlsx`;

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.send(fileBuffer);
    } catch (e: any) {
      console.error('[Renewal Check Export Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'एक्सेल फाईल डाउनलोड करताना त्रुटी आली.' });
    }
  });

  // 11. Delete single queue item
  app.delete('/api/renewal-check/item/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (isNaN(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'अवैध आयडी (Invalid Item ID).' });
      }

      const deletedBy = (req.headers['x-user-id'] as string) || '1';
      const deletedByName = (req.headers['x-user-name'] as string) || (req.headers['x-user-username'] as string) || 'Staff Operator';

      const result = await deleteRenewalCheckQueueItem(id, deletedBy, deletedByName);
      res.json({
        success: true,
        message: 'नोंद यशस्वीरीत्या हटवली (Queue item deleted).',
        ...result,
      });
    } catch (e: any) {
      console.error('[Renewal Check Item Delete Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'नोंद हटवताना त्रुटी आली.' });
    }
  });

  // 12. Bulk delete queue items
  app.post('/api/renewal-check/items/delete-bulk', async (req, res) => {
    try {
      const { batchId, ids } = req.body;
      if (!batchId || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ success: false, error: 'बॅच आयडी आणि निवडलेल्या आयडींची सूची आवश्यक आहे.' });
      }

      const deletedBy = (req.headers['x-user-id'] as string) || '1';
      const deletedByName = (req.headers['x-user-name'] as string) || (req.headers['x-user-username'] as string) || 'Staff Operator';

      const result = await deleteRenewalCheckQueueItemsBulk(batchId, ids.map(Number), deletedBy, deletedByName);
      res.json({
        success: true,
        message: `${result.deletedCount} नोंदी यशस्वीरीत्या हटवल्या.`,
        ...result,
      });
    } catch (e: any) {
      console.error('[Renewal Check Bulk Delete Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'नोंदी हटवताना त्रुटी आली.' });
    }
  });

  // 12.1 Bulk update queue items status (Rule: allow bulk BLOCKED / SKIPPED / etc.)
  app.post('/api/renewal-check/items/bulk-status', async (req, res) => {
    try {
      const { batchId, ids, status, operatorNotes } = req.body;
      if (!batchId || !Array.isArray(ids) || ids.length === 0 || !status) {
        return res.status(400).json({ success: false, error: 'बॅच आयडी, निवडलेल्या आयडींची सूची आणि स्थिती आवश्यक आहे.' });
      }

      const processedBy = (req.headers['x-user-id'] as string) || '1';
      const processedByName = (req.headers['x-user-name'] as string) || (req.headers['x-user-username'] as string) || 'Staff Operator';

      const result = await updateRenewalCheckQueueItemsBulkStatus(
        batchId,
        ids.map(Number),
        status,
        operatorNotes,
        processedBy,
        processedByName
      );

      res.json({
        success: true,
        message: `${result.updatedCount} नोंदींची स्थिती यशस्वीरीत्या '${status}' म्हणून अपडेट केली.`,
        ...result,
      });
    } catch (e: any) {
      console.error('[Renewal Check Bulk Status Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'स्थिती अपडेट करताना त्रुटी आली.' });
    }
  });

  // 13. Delete batch (Admin only)
  app.delete('/api/renewal-check/batch/:batchId', async (req, res) => {
    try {
      const perm = await checkUserPermission(req, 'adminOnly');
      if (!perm.allowed) return res.status(perm.status || 403).json({ error: perm.error });

      const batchId = req.params.batchId;
      await deleteRenewalCheckBatch(batchId);
      res.json({ success: true, message: 'बॅच यशस्वीरीत्या हटवली (Batch deleted successfully).' });
    } catch (e: any) {
      console.error('[Renewal Check Delete Batch Error]', e);
      res.status(500).json({ success: false, error: e?.message || 'बॅच हटवताना त्रुटी आली.' });
    }
  });

  // ==========================================
  // Staff Attendance & Salary Endpoints
  // ==========================================

  const ATTENDANCE_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
  const ALLOWED_ATTENDANCE_STATUSES = new Set<string>([
    'Present',
    'Absent',
    'Half Day',
    'Sunday',
    'Paid Leave',
    'Compensatory Off',
    'Office Holiday',
  ]);

  const isValidAttendanceDate = (dateStr: unknown): dateStr is string => {
    if (typeof dateStr !== 'string' || !ATTENDANCE_DATE_REGEX.test(dateStr)) {
      return false;
    }
    const [y, m, d] = dateStr.split('-').map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    return (
      parsed.getUTCFullYear() === y &&
      parsed.getUTCMonth() === m - 1 &&
      parsed.getUTCDate() === d
    );
  };

  // GET Today Attendance Status for Admin (First login check in Asia/Kolkata timezone)
  app.get('/api/staff-attendance/today-status', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'Access Denied: Admin privileges required' });
      }

      // Determine today's date in Asia/Kolkata timezone
      const kolkataDateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      const [kYear, kMonth, kDay] = kolkataDateStr.split('-').map(Number);
      const dayOfWeek = new Date(Date.UTC(kYear, kMonth - 1, kDay)).getUTCDay(); // 0 = Sunday
      const isSunday = dayOfWeek === 0;

      // Active operators list (excluding sub-agents and admins)
      const allUsers = await getMySQLUsers();
      const activeStaff = allUsers.filter(
        (u) =>
          u.role?.toLowerCase() === 'operator' &&
          (u.status?.toLowerCase() === 'active')
      );

      // Fetch today's records in staff_attendance
      const todayRecords = await getStaffAttendanceList({
        startDate: kolkataDateStr,
        endDate: kolkataDateStr,
      });

      const recordsMap = new Map<string, any>();
      for (const r of todayRecords) {
        recordsMap.set(String(r.userId), r);
      }

      const staffStatusList = activeStaff.map((staff) => {
        const rec = recordsMap.get(String(staff.id));
        return {
          userId: staff.id,
          username: staff.username,
          name: staff.name || staff.username,
          mobile: staff.mobile,
          isMarked: Boolean(rec && rec.status),
          status: rec?.status || 'Present',
          inTime: rec?.inTime || '09:30',
          outTime: rec?.outTime || '18:30',
          notes: rec?.notes || '',
        };
      });

      const markedCount = staffStatusList.filter((s) => s.isMarked).length;
      const totalActiveStaff = activeStaff.length;
      const allStaffMarked = totalActiveStaff > 0 && markedCount >= totalActiveStaff;
      const isOfficeHoliday =
        totalActiveStaff > 0 &&
        staffStatusList.every((s) => s.isMarked && s.status === 'Office Holiday');
      const isCompleted = allStaffMarked || totalActiveStaff === 0;

      return res.json({
        date: kolkataDateStr,
        dayOfWeek,
        isSunday,
        isOfficeHoliday,
        totalActiveStaff,
        markedCount,
        allStaffMarked,
        isCompleted,
        staff: staffStatusList,
      });
    } catch (e: any) {
      console.error('[Today Attendance Status Error]', e);
      return res.status(500).json({ error: e?.message || 'Failed to check today attendance status' });
    }
  });

  // POST Daily Batch Attendance: Admin marks all staff attendance in one transaction
  app.post('/api/staff-attendance/daily-batch', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच उपस्थिती नोंदवू शकतात (Only Admin can mark staff attendance)' });
      }

      const { date, records } = req.body;
      if (!isValidAttendanceDate(date)) {
        return res.status(400).json({ error: 'Valid date in YYYY-MM-DD format is required' });
      }
      if (!Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ error: 'Valid records array is required' });
      }

      // Validate all statuses before persisting any record
      for (const item of records) {
        if (!item?.userId) continue;
        const candidateStatus = item.status ?? 'Present';
        if (typeof candidateStatus !== 'string' || !ALLOWED_ATTENDANCE_STATUSES.has(candidateStatus)) {
          return res.status(400).json({
            error: `Invalid attendance status '${String(candidateStatus)}'. Allowed values: ${Array.from(ALLOWED_ATTENDANCE_STATUSES).join(', ')}`,
          });
        }
      }

      let savedCount = 0;
      for (const item of records) {
        if (!item?.userId) continue;
        const status = item.status || 'Present';
        const isOffStatus = status === 'Absent' || status === 'Office Holiday';
        await upsertStaffAttendanceRecord({
          userId: String(item.userId),
          username: String(item.username || item.name || 'Staff'),
          date,
          status,
          inTime: isOffStatus ? null : (item.inTime || '09:30'),
          outTime: isOffStatus ? null : (item.outTime || '18:30'),
          notes: item.notes ? String(item.notes) : null,
          markedBy: currentUsername,
        });
        savedCount++;
      }

      addLog(
        currentUsername,
        'admin',
        'ATTENDANCE_BATCH_SAVE',
        `Admin ${currentUsername} saved daily attendance for ${savedCount} staff members on ${date}.`
      );

      return res.json({
        success: true,
        savedCount,
        isCompleted: true,
        message: 'आजची Attendance यशस्वीरीत्या सेव्ह झाली आहे.',
      });
    } catch (e: any) {
      console.error('[Daily Batch Attendance Save Error]', e);
      return res.status(500).json({ error: e?.message || 'Failed to save daily attendance' });
    }
  });

  // GET Attendance: Staff can ONLY fetch their own attendance. Admin can fetch for all or specific staff.
  app.get('/api/staff-attendance', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUserId = String(authUser.id || '');
      const currentUsername = String(authUser.name || authUser.username || '');

      const { month, startDate, endDate } = req.query as {
        month?: string;
        startDate?: string;
        endDate?: string;
      };

      if (startDate && !isValidAttendanceDate(startDate)) {
        return res.status(400).json({ error: 'Invalid startDate format (expected YYYY-MM-DD)' });
      }
      if (endDate && !isValidAttendanceDate(endDate)) {
        return res.status(400).json({ error: 'Invalid endDate format (expected YYYY-MM-DD)' });
      }

      let targetUserId: string | undefined;
      let targetUsername: string | undefined;

      if (userRole !== 'admin') {
        // Strict permission enforcement: non-admins can only see their own attendance
        targetUserId = currentUserId || undefined;
        targetUsername = currentUsername || undefined;
      } else {
        // Admin can optionally filter by userId or username
        if (req.query.userId) targetUserId = String(req.query.userId);
        if (req.query.username) targetUsername = String(req.query.username);
      }

      const list = await getStaffAttendanceList({
        userId: targetUserId,
        username: targetUsername,
        month,
        startDate,
        endDate,
      });

      res.json(list);
    } catch (e: any) {
      console.error('[Staff Attendance Fetch Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to fetch staff attendance' });
    }
  });

  // POST Attendance: Only Admin can mark, edit, or finalize attendance
  app.post('/api/staff-attendance', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच उपस्थिती नोंदवू किंवा बदलू शकतात (Only Admin can mark or edit staff attendance)' });
      }

      const { id, userId, username, date, status, inTime, outTime, notes } = req.body;
      if (!userId || !username || !date || !status) {
        return res.status(400).json({ error: 'userId, username, date, and status are required' });
      }
      if (!isValidAttendanceDate(date)) {
        return res.status(400).json({ error: 'Valid date in YYYY-MM-DD format is required' });
      }
      if (typeof status !== 'string' || !ALLOWED_ATTENDANCE_STATUSES.has(status)) {
        return res.status(400).json({
          error: `Invalid attendance status '${String(status)}'. Allowed values: ${Array.from(ALLOWED_ATTENDANCE_STATUSES).join(', ')}`,
        });
      }

      const result = await upsertStaffAttendanceRecord({
        id,
        userId: String(userId),
        username: String(username),
        date,
        status,
        inTime,
        outTime,
        notes,
        markedBy: currentUsername,
      });

      res.json({ success: true, id: result.id, message: 'Attendance record saved successfully' });
    } catch (e: any) {
      console.error('[Staff Attendance Save Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to save staff attendance' });
    }
  });

  // DELETE Attendance: Only Admin can delete attendance
  app.delete('/api/staff-attendance/:id', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच उपस्थिती हटवू शकतात (Only Admin can delete staff attendance)' });
      }

      await deleteStaffAttendanceRecord(req.params.id);
      res.json({ success: true, message: 'Attendance record deleted successfully' });
    } catch (e: any) {
      console.error('[Staff Attendance Delete Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to delete attendance record' });
    }
  });

  // GET Salaries: Staff can ONLY view their own salary summary. Admin can view all or specific.
  app.get('/api/staff-salaries', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUserId = String(authUser.id || '');
      const currentUsername = String(authUser.name || authUser.username || '');

      const { monthYear } = req.query as { monthYear?: string };

      let targetUserId: string | undefined;
      let targetUsername: string | undefined;

      if (userRole !== 'admin') {
        // Strict permission enforcement: staff can only see their own salary records
        targetUserId = currentUserId || undefined;
        targetUsername = currentUsername || undefined;
      } else {
        if (req.query.userId) targetUserId = String(req.query.userId);
        if (req.query.username) targetUsername = String(req.query.username);
      }

      const list = await getStaffSalariesList({
        userId: targetUserId,
        username: targetUsername,
        monthYear,
      });

      res.json(list);
    } catch (e: any) {
      console.error('[Staff Salaries Fetch Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to fetch staff salaries' });
    }
  });

  // POST Salary: Only Admin can create, edit, or finalize salaries
  app.post('/api/staff-salaries', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन नोंदी करू किंवा बदलू शकतात (Only Admin can manage staff salaries)' });
      }

      const {
        id,
        userId,
        username,
        monthYear,
        monthlySalary,
        deductions,
        paidAmount,
        remainingBalance,
        paymentStatus,
        paymentDate,
        paymentMode,
        notes,
      } = req.body;

      if (!userId || !username || !monthYear) {
        return res.status(400).json({ error: 'userId, username, and monthYear are required' });
      }

      const result = await upsertStaffSalaryRecord({
        id,
        userId,
        username,
        monthYear,
        monthlySalary: Number(monthlySalary) || 0,
        deductions: Number(deductions) || 0,
        paidAmount: Number(paidAmount) || 0,
        remainingBalance: Number(remainingBalance) || 0,
        paymentStatus,
        paymentDate,
        paymentMode,
        notes,
        finalizedBy: currentUsername,
      });

      res.json({ success: true, id: result.id, message: 'Salary record saved successfully' });
    } catch (e: any) {
      console.error('[Staff Salary Save Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to save staff salary' });
    }
  });

  // DELETE Salary: Only Admin can delete salary records
  app.delete('/api/staff-salaries/:id', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन नोंद हटवू शकतात (Only Admin can delete staff salary)' });
      }

      await deleteStaffSalaryRecord(req.params.id);
      res.json({ success: true, message: 'Salary record deleted successfully' });
    } catch (e: any) {
      console.error('[Staff Salary Delete Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to delete salary record' });
    }
  });

  // GENERATE Month-End Payroll (Admin only)
  app.post('/api/staff-salaries/generate', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच महिन्याचे वेतन तयार करू शकतात (Only Admin can generate month-end payroll)' });
      }

      const { monthYear, defaultMonthlySalary, perDayDeductionRate, halfDayDeductionRate } = req.body;
      if (!monthYear) {
        return res.status(400).json({ error: 'monthYear is required (YYYY-MM)' });
      }

      const records = await generateMonthEndPayroll(monthYear, {
        defaultMonthlySalary: Number(defaultMonthlySalary) || 15000,
        perDayDeductionRate: Number(perDayDeductionRate) || 500,
        halfDayDeductionRate: halfDayDeductionRate !== undefined ? Number(halfDayDeductionRate) : undefined,
        generatedBy: currentUsername,
      });

      res.json({ success: true, count: records.length, records });
    } catch (e: any) {
      console.error('[Generate Payroll Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to generate month-end payroll' });
    }
  });

  // FINALIZE & LOCK Month-End Payroll (Admin only)
  app.post('/api/staff-salaries/finalize', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन अंतिम/लॉक करू शकतात (Only Admin can finalize payroll)' });
      }

      const { monthYear } = req.body;
      if (!monthYear) {
        return res.status(400).json({ error: 'monthYear is required' });
      }

      const result = await finalizeMonthEndPayroll(monthYear, currentUsername);
      res.json(result);
    } catch (e: any) {
      console.error('[Finalize Payroll Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to finalize payroll' });
    }
  });

  // ADJUST Finalized Salary (Admin only)
  app.post('/api/staff-salaries/adjust', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन दुरुस्ती करू शकतात (Only Admin can adjust finalized salary)' });
      }

      const { salaryId, adjustmentAmount, reason } = req.body;
      if (!salaryId || adjustmentAmount === undefined || !reason || !reason.trim()) {
        return res.status(400).json({ error: 'salaryId, adjustmentAmount, and a mandatory reason are required' });
      }

      const result = await adjustFinalizedSalary({
        salaryId,
        adjustmentAmount: Number(adjustmentAmount),
        reason: reason.trim(),
        performedBy: currentUsername,
      });

      res.json(result);
    } catch (e: any) {
      console.error('[Adjust Salary Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to adjust salary' });
    }
  });

  // GET Salary Payments (Staff can ONLY view their own payments, Admin can view all or filtered)
  app.get('/api/staff-salary-payments', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUserId = String(authUser.id || '');

      const { salaryId, userId, monthYear } = req.query as {
        salaryId?: string;
        userId?: string;
        monthYear?: string;
      };

      let targetUserId: string | undefined;
      if (userRole !== 'admin') {
        targetUserId = currentUserId;
      } else {
        if (userId) targetUserId = String(userId);
      }

      const payments = await getSalaryPaymentsList({
        salaryId,
        userId: targetUserId,
        monthYear,
      });

      res.json(payments);
    } catch (e: any) {
      console.error('[Fetch Salary Payments Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to fetch salary payments' });
    }
  });

  // RECORD Salary Payment (Admin only)
  app.post('/api/staff-salary-payments', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन वितरण नोंदवू शकतात (Only Admin can record salary payments)' });
      }

      const {
        salaryId,
        userId,
        username,
        monthYear,
        amount,
        paymentDate,
        paymentMode,
        referenceNo,
        notes,
      } = req.body;

      if (!salaryId || !userId || !username || !monthYear || !amount || !paymentDate) {
        return res.status(400).json({ error: 'Missing required payment fields (salaryId, userId, username, monthYear, amount, paymentDate)' });
      }

      const result = await recordSalaryPayment({
        salaryId,
        userId,
        username,
        monthYear,
        amount: Number(amount),
        paymentDate,
        paymentMode: paymentMode || 'Bank Transfer',
        referenceNo,
        notes,
        recordedBy: currentUsername,
      });

      res.json(result);
    } catch (e: any) {
      console.error('[Record Salary Payment Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to record salary payment' });
    }
  });

  // DELETE Salary Payment (Admin only)
  app.delete('/api/staff-salary-payments/:id', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      const currentUsername = String(authUser.name || authUser.username || 'Admin');

      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच पेमेंट नोंद हटवू शकतात (Only Admin can delete salary payments)' });
      }

      const result = await deleteSalaryPayment(req.params.id, currentUsername);
      res.json(result);
    } catch (e: any) {
      console.error('[Delete Salary Payment Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to delete salary payment' });
    }
  });

  // GET Payroll Audit Logs (Admin only)
  app.get('/api/staff-payroll-audit-logs', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच ऑडिट लॉग पाहू शकतात' });
      }

      const { salaryId, monthYear, userId } = req.query as {
        salaryId?: string;
        monthYear?: string;
        userId?: string;
      };

      const logs = await getPayrollAuditLogs({ salaryId, monthYear, userId });
      res.json(logs);
    } catch (e: any) {
      console.error('[Fetch Payroll Audit Logs Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to fetch payroll audit logs' });
    }
  });

  // EXPORT Month-End Salary Excel (Admin only)
  app.get('/api/staff-salaries/export-excel', async (req, res) => {
    try {
      const authUser = (req as any).user;
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized: Valid authentication required' });
      }
      const userRole = String(authUser.role || '').toLowerCase();
      if (userRole !== 'admin') {
        return res.status(403).json({ error: 'फक्त अॅडमिनच वेतन एक्सेल डाउनलोड करू शकतात' });
      }

      const monthYear = (req.query.monthYear as string) || new Date().toISOString().slice(0, 7);
      const salaries = await getStaffSalariesList({ monthYear });

      const excelRows = salaries.map((sal: any, idx: number) => ({
        'अ.क्र.': idx + 1,
        'कर्मचारी नाव': sal.username || '—',
        'महिना': sal.monthYear || monthYear,
        'मूळ वेतन (₹)': sal.monthlySalary || 15000,
        'उपस्थित दिवस (Present)': sal.presentDays || 0,
        'कपातपात्र गैरहजर दिवस': sal.deductionDays || 0,
        'दैनिक कपात दर (₹)': sal.perDayDeductionRate || 500,
        'गैरहजर कपात (₹)': sal.absenceDeductionAmount || 0,
        'इतर भत्ते / वाढ (₹)': sal.otherAdditions || 0,
        'इतर कपात (₹)': sal.otherDeductions || 0,
        'दुरुस्ती / समायोजन (₹)': sal.adjustmentAmount || 0,
        'अंतिम देय वेतन (₹)': sal.finalSalary || 0,
        'वितरित रक्कम (₹)': sal.paidAmount || 0,
        'शिल्लक बाकी (₹)': sal.remainingBalance || 0,
        'पेरोल स्थिती': sal.payrollStatus || 'Draft',
        'पेमेंट मोड': sal.paymentMode || '—',
        'पेमेंट तारीख': sal.paymentDate ? String(sal.paymentDate).slice(0, 10) : '—',
        'अंतिम करणारे': sal.finalizedBy || '—',
        'नोंद / शेरा': sal.notes || sal.adjustmentReason || '—',
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(
        excelRows.length > 0 ? excelRows : [{ 'माहिती': 'या महिन्यासाठी कोणतीही वेतन नोंद आढळली नाही' }]
      );

      ws['!cols'] = [
        { wch: 8 },  // अ.क्र.
        { wch: 22 }, // कर्मचारी नाव
        { wch: 12 }, // महिना
        { wch: 15 }, // मूळ वेतन
        { wch: 14 }, // उपस्थित दिवस
        { wch: 18 }, // कपातपात्र गैरहजर दिवस
        { wch: 16 }, // कपात दर
        { wch: 16 }, // कपात रक्कम
        { wch: 16 }, // इतर वाढ
        { wch: 16 }, // इतर कपात
        { wch: 16 }, // दुरुस्ती
        { wch: 16 }, // अंतिम देय वेतन
        { wch: 16 }, // वितरित रक्कम
        { wch: 16 }, // शिल्लक बाकी
        { wch: 16 }, // पेरोल स्थिती
        { wch: 16 }, // पेमेंट मोड
        { wch: 14 }, // पेमेंट तारीख
        { wch: 18 }, // अंतिम करणारे
        { wch: 28 }, // शेरा
      ];

      XLSX.utils.book_append_sheet(wb, ws, `वेतन अहवाल ${monthYear}`.substring(0, 31));

      const fileBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      const filename = `OM_E_Seva_Staff_Salary_${monthYear}.xlsx`;

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(fileBuffer);
    } catch (e: any) {
      console.error('[Export Staff Salaries Excel Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to export staff salaries' });
    }
  });



  // ============================================================================
  // SEVAFORM PDF EDITOR: PROJECTS & DATE-WISE FORM HISTORY (TiDB PERSISTENCE)
  // All routes below are protected by jwtAuthMiddleware (verified JWT + DB user)
  // ============================================================================
  const MAX_PDF_BINARY_BYTES = 25 * 1024 * 1024; // 25MB max per PDF binary

  function sanitizePdfEntityId(raw: unknown): string {
    const id = String(raw || '').trim();
    if (!id || id.length > 128 || !/^[A-Za-z0-9._-]+$/.test(id)) {
      return '';
    }
    return id;
  }

  function sanitizeThumbnailDataUrl(raw: unknown): string | undefined {
    if (typeof raw !== 'string' || !raw.trim()) return undefined;
    const trimmed = raw.trim();
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return undefined;
    if (trimmed.length > 512 * 1024) return undefined;
    return trimmed;
  }

  function decodePdfBase64(raw: unknown): Buffer | null {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
      const buf = Buffer.from(raw, 'base64');
      if (buf.length === 0 || buf.length > MAX_PDF_BINARY_BYTES) return null;
      return buf;
    } catch {
      return null;
    }
  }

  app.get('/api/pdf-editor/projects', async (req, res) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      res.setHeader('Cache-Control', 'no-store');
      const projects = await listMySQLPdfProjects();
      res.json(projects);
    } catch (e: any) {
      console.error('[GET /api/pdf-editor/projects Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to load PDF projects' });
    }
  });

  app.get('/api/pdf-editor/projects/:id', async (req, res) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const id = sanitizePdfEntityId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid project ID' });
      const project = await getMySQLPdfProjectById(id);
      if (!project) return res.status(404).json({ error: 'Project not found' });
      res.json(project);
    } catch (e: any) {
      console.error('[GET /api/pdf-editor/projects/:id Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to load PDF project' });
    }
  });

  app.post('/api/pdf-editor/projects', async (req, res) => {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const body = req.body || {};
      const id = sanitizePdfEntityId(body.id);
      const name = String(body.name || '').trim().slice(0, 255);
      const description = String(body.description || '').trim().slice(0, 2000);
      const fileName = String(body.fileName || 'form.pdf').trim().slice(0, 255);
      const fields = Array.isArray(body.fields) ? body.fields : [];
      const pageCount = Math.max(1, Math.min(500, Number(body.pageCount) || 1));
      const thumbnailDataUrl = sanitizeThumbnailDataUrl(body.thumbnailDataUrl);
      const pdfBuffer = decodePdfBase64(body.pdfBase64);

      if (!id || !name) {
        return res.status(400).json({ error: 'Valid project id and name are required' });
      }
      if (!pdfBuffer) {
        return res.status(400).json({ error: 'Valid PDF binary data (up to 25MB) is required' });
      }

      const now = Date.now();
      const saved = await upsertMySQLPdfProject({
        id,
        name,
        description,
        fileName,
        fields,
        pageCount,
        thumbnailDataUrl,
        pdfBuffer,
        createdBy: user.username || user.name || 'User',
        createdAt: Number(body.createdAt) || now,
        updatedAt: Number(body.updatedAt) || now,
      });

      res.json(saved);
    } catch (e: any) {
      console.error('[POST /api/pdf-editor/projects Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to save PDF project' });
    }
  });

  const handleDeletePdfProjectRoute = async (req: express.Request, res: express.Response) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const id = sanitizePdfEntityId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid project ID' });
      await deleteMySQLPdfProject(id);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, id });
    } catch (e: any) {
      console.error('[DELETE /api/pdf-editor/projects/:id Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to delete PDF project' });
    }
  };

  app.delete('/api/pdf-editor/projects/:id', handleDeletePdfProjectRoute);
  app.post('/api/pdf-editor/projects/:id/delete', handleDeletePdfProjectRoute);

  app.get('/api/pdf-editor/history', async (req, res) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      res.setHeader('Cache-Control', 'no-store');
      const records = await listMySQLPdfFormHistory();
      res.json(records);
    } catch (e: any) {
      console.error('[GET /api/pdf-editor/history Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to load PDF form history' });
    }
  });

  app.get('/api/pdf-editor/history/:id', async (req, res) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const id = sanitizePdfEntityId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid history record ID' });
      const record = await getMySQLPdfFormHistoryById(id);
      if (!record) return res.status(404).json({ error: 'History record not found' });
      res.json(record);
    } catch (e: any) {
      console.error('[GET /api/pdf-editor/history/:id Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to load history record' });
    }
  });

  app.post('/api/pdf-editor/history', async (req, res) => {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const body = req.body || {};
      const id = sanitizePdfEntityId(body.id);
      const dateKey = String(body.dateKey || '').trim().slice(0, 16);
      const action = body.action === 'print' ? 'print' : 'download';
      const projectId = body.projectId ? sanitizePdfEntityId(body.projectId) || undefined : undefined;
      const projectName = String(body.projectName || 'Filled Form').trim().slice(0, 255);
      const fileName = String(body.fileName || 'form.pdf').trim().slice(0, 255);
      const customerSummary = String(body.customerSummary || 'Filled Form').trim().slice(0, 512);
      const searchableText = String(body.searchableText || '').trim().slice(0, 4000);
      const pageCount = Math.max(1, Math.min(500, Number(body.pageCount) || 1));
      const fields = Array.isArray(body.fields) ? body.fields : [];
      const thumbnailDataUrl = sanitizeThumbnailDataUrl(body.thumbnailDataUrl);
      const blankPdfBuffer = decodePdfBase64(body.blankPdfBase64);
      const exportedPdfBuffer = decodePdfBase64(body.exportedPdfBase64);

      if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return res.status(400).json({ error: 'Valid history id and YYYY-MM-DD dateKey are required' });
      }
      if (!blankPdfBuffer || !exportedPdfBuffer) {
        return res.status(400).json({ error: 'Valid blank and exported PDF binary data are required' });
      }

      const saved = await upsertMySQLPdfFormHistory({
        id,
        dateKey,
        createdAt: Number(body.createdAt) || Date.now(),
        action,
        projectId,
        projectName,
        fileName,
        customerSummary,
        searchableText,
        pageCount,
        fields,
        thumbnailDataUrl,
        blankPdfBuffer,
        exportedPdfBuffer,
        createdBy: user.username || user.name || 'User',
      });

      res.json(saved);
    } catch (e: any) {
      console.error('[POST /api/pdf-editor/history Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to save PDF form history' });
    }
  });

  const handleDeletePdfHistoryRoute = async (req: express.Request, res: express.Response) => {
    try {
      if (!(req as any).user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const id = sanitizePdfEntityId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid history record ID' });
      await deleteMySQLPdfFormHistory(id);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, id });
    } catch (e: any) {
      console.error('[DELETE /api/pdf-editor/history/:id Error]', e);
      res.status(500).json({ error: e?.message || 'Failed to delete PDF form history' });
    }
  };

  app.delete('/api/pdf-editor/history/:id', handleDeletePdfHistoryRoute);
  app.post('/api/pdf-editor/history/:id/delete', handleDeletePdfHistoryRoute);

  // Block direct unauthenticated static access to technical and audit PDF reports
  app.get([
    '/Complete_Software_Technical_Audit_Report.pdf',
    '/public/Complete_Software_Technical_Audit_Report.pdf',
  ], (_req, res) => {
    res.redirect('/api/audit-report-pdf');
  });

  app.get([
    '/Login_System_Technical_Report.pdf',
    '/public/Login_System_Technical_Report.pdf',
  ], (_req, res) => {
    res.redirect('/api/login-report-pdf');
  });

  // Ensure unmatched /api/* routes and /api errors always return JSON (never HTML fallback)
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    res.status(err?.status || 500).json({ error: err?.message || 'Internal server error' });
  });

  // Ensure public directory is statically accessible in all environments
  app.use(express.static(path.join(process.cwd(), 'public')));

  // Serve Vite in dev / static in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`OM DIGITAL E-SEVA KENDRA server running on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err: any) => {
    console.error('[Server Error]', err);
    process.exit(1);
  });

  process.on('SIGTERM', () => {
    clearInterval(sseHeartbeatInterval);
    for (const client of sseClients) {
      try {
        client.end();
      } catch {
        // ignore close errors
      }
    }
    sseClients.clear();
    server.close(() => process.exit(0));
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('[Server Warning] Unhandled Promise Rejection at:', promise, 'reason:', reason);
  });

  process.on('uncaughtException', (err) => {
    console.error('[Server Error] Uncaught Exception:', err);
    process.exit(1);
  });
}

startServer();
