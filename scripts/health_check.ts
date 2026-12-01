/**
 * VISTA Automated Project Health Check
 * Audits database integrity, environment variables, AI provider readiness,
 * and essential project assets/configuration.
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ quiet: true } as any);

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface HealthCheckItem {
  component: string;
  status: HealthStatus;
  details: string;
}

export interface HealthAuditReport {
  overallStatus: HealthStatus;
  timestamp: string;
  checks: HealthCheckItem[];
}

const REQUIRED_DB_COLLECTIONS = [
  'users',
  'botSettings',
  'privacySettings',
  'memoryItems',
  'tasteSignals',
  'tasteProfiles',
  'viewingSessions',
  'visualObservations',
  'conversationMessages',
  'tasks',
  'activityLogs',
] as const;

export function auditDatabaseIntegrity(): HealthCheckItem {
  const dbPath = path.resolve('server', 'data', 'vista_db.json');
  if (!fs.existsSync(dbPath)) {
    return {
      component: 'Database Integrity',
      status: 'unhealthy',
      details: `Database file missing at ${dbPath}`,
    };
  }

  try {
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw);

    const missingCollections = REQUIRED_DB_COLLECTIONS.filter(
      (key) => !Array.isArray(parsed[key])
    );

    if (missingCollections.length > 0) {
      return {
        component: 'Database Integrity',
        status: 'unhealthy',
        details: `Missing or invalid collections: ${missingCollections.join(', ')}`,
      };
    }

    if (parsed.users.length === 0 || parsed.botSettings.length === 0 || parsed.privacySettings.length === 0) {
      return {
        component: 'Database Integrity',
        status: 'degraded',
        details: 'Database schema valid, but default user/settings records are empty.',
      };
    }

    return {
      component: 'Database Integrity',
      status: 'healthy',
      details: `All ${REQUIRED_DB_COLLECTIONS.length} collections verified (${parsed.memoryItems.length} memories, ${parsed.tasks.length} tasks)`,
    };
  } catch (err: any) {
    return {
      component: 'Database Integrity',
      status: 'unhealthy',
      details: `Failed to parse database JSON: ${err.message}`,
    };
  }
}

export function auditProviderReadiness(): HealthCheckItem {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const isPlaceholder = !apiKey || apiKey === 'your_gemini_api_key_here';

  if (isPlaceholder) {
    return {
      component: 'AI Provider Readiness',
      status: 'degraded',
      details: 'GEMINI_API_KEY not configured — running in sovereign offline/mock companion mode',
    };
  }

  return {
    component: 'AI Provider Readiness',
    status: 'healthy',
    details: 'GEMINI_API_KEY detected — live Gemini multimodal provider ready',
  };
}

export function auditEnvironmentAndAssets(): HealthCheckItem {
  const requiredFiles = [
    'package.json',
    'tsconfig.json',
    'index.html',
    path.join('public', 'vista-companion.html'),
    path.join('server', 'index.ts'),
    path.join('src', 'App.tsx'),
  ];

  const missing = requiredFiles.filter((rel) => !fs.existsSync(path.resolve(rel)));
  if (missing.length > 0) {
    return {
      component: 'Core Assets & Config',
      status: 'unhealthy',
      details: `Missing required files: ${missing.join(', ')}`,
    };
  }

  try {
    JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    JSON.parse(fs.readFileSync(path.resolve('tsconfig.json'), 'utf8'));
  } catch (err: any) {
    return {
      component: 'Core Assets & Config',
      status: 'unhealthy',
      details: `Invalid JSON in project config: ${err.message}`,
    };
  }

  return {
    component: 'Core Assets & Config',
    status: 'healthy',
    details: `All ${requiredFiles.length} core entrypoints and configs verified`,
  };
}

export function runHealthAudit(): HealthAuditReport {
  const checks: HealthCheckItem[] = [
    auditDatabaseIntegrity(),
    auditProviderReadiness(),
    auditEnvironmentAndAssets(),
  ];

  let overallStatus: HealthStatus = 'healthy';
  if (checks.some((c) => c.status === 'unhealthy')) {
    overallStatus = 'unhealthy';
  } else if (checks.some((c) => c.status === 'degraded')) {
    overallStatus = 'degraded';
  }

  return {
    overallStatus,
    timestamp: new Date().toISOString(),
    checks,
  };
}

function main() {
  console.log('\n======================================================');
  console.log('🩺 VISTA AI Companion — Automated Project Health Check');
  console.log('======================================================\n');

  const report = runHealthAudit();
  for (const check of report.checks) {
    const icon =
      check.status === 'healthy' ? '✅' : check.status === 'degraded' ? '⚠️' : '❌';
    console.log(`${icon} [${check.component}] (${check.status.toUpperCase()}): ${check.details}`);
  }

  console.log('\n------------------------------------------------------');
  console.log(`Overall Health Status: ${report.overallStatus.toUpperCase()}`);
  console.log(`Checked At: ${report.timestamp}`);
  console.log('------------------------------------------------------\n');

  if (report.overallStatus === 'unhealthy') {
    process.exit(1);
  }
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('health_check.ts') ||
    process.argv[1].endsWith('health_check.js') ||
    process.argv[1].includes('health_check'));

if (isDirectRun) {
  main();
}
