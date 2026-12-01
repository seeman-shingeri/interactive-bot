/**
 * VISTA One-Command Development Setup Script
 * Prepares and validates the local development environment:
 * 1. Checks Node.js version and runtime environment
 * 2. Checks/initializes .env configuration from .env.example
 * 3. Verifies and seeds database state in server/data/vista_db.json
 * 4. Validates required public assets and standalone companion bundle
 * 5. Executes typecheck preflight validation
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { db } from '../server/db.js';

export interface SetupCheckResult {
  step: string;
  status: 'passed' | 'warning' | 'failed';
  message: string;
}

export function runEnvironmentChecks(): SetupCheckResult[] {
  const results: SetupCheckResult[] = [];

  // 1. Runtime Version Check
  const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
  if (nodeMajor >= 18) {
    results.push({
      step: 'Node.js Runtime',
      status: 'passed',
      message: `Node.js v${process.versions.node} (>= v18 required)`,
    });
  } else {
    results.push({
      step: 'Node.js Runtime',
      status: 'warning',
      message: `Node.js v${process.versions.node} detected. VISTA recommends Node.js v18 or newer.`,
    });
  }

  // 2. Environment Configuration (.env)
  const envPath = path.resolve('.env');
  const envExamplePath = path.resolve('.env.example');

  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const hasKey = envContent.includes('GEMINI_API_KEY') && !envContent.includes('GEMINI_API_KEY=your_gemini_api_key_here');
    results.push({
      step: 'Environment Config (.env)',
      status: 'passed',
      message: hasKey
        ? '.env file found with custom API key configured'
        : '.env file found (using default/mock fallback mode)',
    });
  } else if (fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    results.push({
      step: 'Environment Config (.env)',
      status: 'passed',
      message: 'Created .env file from .env.example template',
    });
  } else {
    results.push({
      step: 'Environment Config (.env)',
      status: 'warning',
      message: 'Neither .env nor .env.example found. Running in sovereign local mode.',
    });
  }

  // 3. Database State and Seeding
  const dataDir = path.resolve('server', 'data');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  try {
    const botProfile = db.getBotSettings('default_user');
    const privacy = db.getPrivacySettings('default_user');
    const memories = db.getMemoryItems('default_user');

    results.push({
      step: 'Database State & Seeding',
      status: 'passed',
      message: `Database verified: Bot (${botProfile.name}), Privacy (${privacy.dataStorageMode}), Memories (${memories.length})`,
    });
  } catch (err: any) {
    results.push({
      step: 'Database State & Seeding',
      status: 'failed',
      message: `Database initialization error: ${err.message}`,
    });
  }

  // 4. Standalone Companion and Client Assets
  const companionBundle = path.resolve('public', 'vista-companion.html');
  const clientIndex = path.resolve('index.html');

  if (fs.existsSync(companionBundle) && fs.existsSync(clientIndex)) {
    const companionStat = fs.statSync(companionBundle);
    results.push({
      step: 'Client & Companion Assets',
      status: 'passed',
      message: `index.html and vista-companion.html verified (${(companionStat.size / 1024).toFixed(1)} KB)`,
    });
  } else {
    results.push({
      step: 'Client & Companion Assets',
      status: 'failed',
      message: 'Missing essential web assets in public/ or root.',
    });
  }

  return results;
}

export function runSetup(options: { skipTypecheck?: boolean } = {}) {
  console.log('\n======================================================');
  console.log('🚀 VISTA AI Companion — One-Command Development Setup');
  console.log('======================================================\n');

  const checks = runEnvironmentChecks();
  let hasFailure = false;

  for (const check of checks) {
    const icon = check.status === 'passed' ? '✅' : check.status === 'warning' ? '⚠️' : '❌';
    console.log(`${icon} [${check.step}]: ${check.message}`);
    if (check.status === 'failed') hasFailure = true;
  }

  if (!options.skipTypecheck) {
    console.log('\n🔍 Running preflight TypeScript typecheck...');
    try {
      execSync('npm run typecheck', { stdio: 'pipe' });
      console.log('✅ [Typecheck]: 0 type errors found. Clean build verified.');
    } catch (err: any) {
      console.error('❌ [Typecheck]: TypeScript compilation issues detected.');
      hasFailure = true;
    }
  }

  console.log('\n------------------------------------------------------');
  if (hasFailure) {
    console.error('❌ Setup completed with errors. Please address the items above.\n');
    process.exit(1);
  } else {
    console.log('🎉 VISTA development environment is fully prepared!\n');
    console.log('Quick Start Commands:');
    console.log('  npm run dev            - Start full-stack companion (Client :5173 + API :3001)');
    console.log('  npm run test:unit      - Run unit test suite');
    console.log('  npm run test:regression - Run REST API regression test suite');
    console.log('  npm run build          - Compile optimized production bundles');
    console.log('------------------------------------------------------\n');
  }
}

// Execute setup automatically when invoked as entrypoint script
const isDirectRun = process.argv[1] && (
  process.argv[1].endsWith('setup_dev.ts') ||
  process.argv[1].endsWith('setup_dev.js') ||
  process.argv[1].includes('setup_dev')
);

if (isDirectRun) {
  runSetup();
}
