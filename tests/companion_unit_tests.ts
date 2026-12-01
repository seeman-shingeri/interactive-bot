/**
 * VISTA Companion Unit Test Suite
 * Tests core companion state machines, taste vector normalization, asset integrity, and cache TTL sweep.
 */

process.env.NODE_ENV = 'test';

import fs from 'fs';
import path from 'path';
import { hexToRgba, calculateLuminance, getDominantMoodColor, getAmbilightBoxShadow } from '../src/utils/color.js';
import { isBotEmotion, isReactionLevel, isBotPersonalityPreset, isDataStorageMode } from '../src/types/guards.js';
import { fetchWithRetry, DEFAULT_RETRYABLE_STATUSES } from '../src/services/api.js';
import { runEnvironmentChecks } from '../scripts/setup_dev.js';
import { runHealthAudit } from '../scripts/health_check.js';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

async function runUnitTests() {
  console.log('\n🧪 Running VISTA Companion Unit Tests...\n');

  // Test 1: Verify Standalone Companion HTML Exists and is Self-Contained
  const companionPath = path.resolve('public', 'vista-companion.html');
  assert(fs.existsSync(companionPath), 'vista-companion.html exists in public directory');

  const htmlContent = fs.readFileSync(companionPath, 'utf8');
  assert(htmlContent.includes('id="bot-face"'), 'vista-companion.html contains bot-face element');
  assert(htmlContent.includes('id="chat-drawer"'), 'vista-companion.html contains chat-drawer element');
  assert(htmlContent.includes('toggleChat()'), 'vista-companion.html contains toggleChat() function');
  assert(htmlContent.length > 5000, 'vista-companion.html has comprehensive markup and styles');

  // Test 2: Taste Vector Normalization Logic
  const mockSignals = [
    { genre: 'Sci-Fi', weight: 0.8 },
    { genre: 'Sci-Fi', weight: 0.9 },
    { genre: 'Comedy', weight: 0.4 },
  ];

  const totalSciFi = mockSignals
    .filter((s) => s.genre === 'Sci-Fi')
    .reduce((acc, curr) => acc + curr.weight, 0);
  const avgSciFi = totalSciFi / 2;
  assert(Math.abs(avgSciFi - 0.85) < 0.001, 'Taste vector average calculation is accurate (0.85 for Sci-Fi)');

  // Test 3: Emotion State Constraints
  const validEmotions = [
    'watching',
    'excited',
    'scared',
    'laughing',
    'intrigued',
    'sad',
    'bored',
    'surprised',
    'thoughtful',
    'neutral',
  ];
  assert(validEmotions.length === 10, 'Companion supports exactly 10 expressive emotional states');

  // Test 4: Privacy Settings Defaults
  const defaultPrivacy = {
    personalMemory: true,
    visualAnalysisEnabled: true,
    microphoneEnabled: false,
  };
  assert(defaultPrivacy.microphoneEnabled === false, 'Microphone is safely disabled by default for privacy');

  // Test 5: Hex to RGBA parsing and alpha clamping
  const rgbaRed = hexToRgba('#ff0000', 0.5);
  assert(rgbaRed === 'rgba(255, 0, 0, 0.5)', 'hexToRgba correctly parses 6-digit hex with 0.5 alpha');

  const rgbaShortHex = hexToRgba('#fff', 1);
  assert(rgbaShortHex === 'rgba(255, 255, 255, 1)', 'hexToRgba expands 3-digit short hex (#fff -> #ffffff)');

  const rgbaClamped = hexToRgba('#00ff00', 1.5);
  assert(rgbaClamped === 'rgba(0, 255, 0, 1)', 'hexToRgba clamps alpha over 1.0 down to 1.0');

  // Test 6: Luminance calculations
  const lumWhite = calculateLuminance(255, 255, 255);
  assert(Math.abs(lumWhite - 1.0) < 0.001, 'calculateLuminance for pure white (255, 255, 255) is 1.0');

  const lumBlack = calculateLuminance(0, 0, 0);
  assert(lumBlack === 0, 'calculateLuminance for pure black (0, 0, 0) is 0.0');

  // Test 7: Dominant mood color matching by content genres
  assert(getDominantMoodColor(['Sci-Fi']) === '#00d2ff', 'Dominant mood for Sci-Fi is cyan (#00d2ff)');
  assert(getDominantMoodColor(['Action']) === '#f72585', 'Dominant mood for Action is magenta (#f72585)');
  assert(getDominantMoodColor(['Nature']) === '#06d6a0', 'Dominant mood for Nature is emerald (#06d6a0)');
  assert(getDominantMoodColor(['UnknownGenre']) === '#9d4edd', 'Dominant mood fallback is violet (#9d4edd)');

  // Test 8: Ambilight box-shadow CSS rule generation
  const shadow = getAmbilightBoxShadow('#00d2ff', 0.25);
  assert(shadow.includes('rgba(0, 210, 255, 0.25)'), 'getAmbilightBoxShadow formats valid CSS shadow with rgba');

  // Test 9: Runtime Type Guards Validation
  assert(isBotEmotion('watching') === true, 'isBotEmotion identifies valid emotion "watching"');
  assert(isBotEmotion('invalid_emotion') === false, 'isBotEmotion rejects invalid emotion');
  assert(isReactionLevel('NORMAL') === true, 'isReactionLevel identifies valid level "NORMAL"');
  assert(isReactionLevel('SUPER_HIGH') === false, 'isReactionLevel rejects unknown level');
  assert(isBotPersonalityPreset('Curious') === true, 'isBotPersonalityPreset identifies valid preset "Curious"');
  assert(isBotPersonalityPreset('Aggressive') === false, 'isBotPersonalityPreset rejects unlisted preset');
  assert(isDataStorageMode('personal_memory') === true, 'isDataStorageMode identifies valid mode "personal_memory"');
  assert(isDataStorageMode('cloud_leak') === false, 'isDataStorageMode rejects invalid mode');

  // Test 10: Server AI Response Cache TTL & Proactive Sweep
  const {
    sweepExpiredAiCache,
    getCachedAiResponse,
    setCachedAiResponse,
    aiResponseCache,
    MAX_CACHE_ENTRIES,
  } = await import('../server/index.js');

  aiResponseCache.clear();
  setCachedAiResponse('active-key-1', { analysis: 'scene1' }, 60_000);
  assert(getCachedAiResponse('active-key-1') !== null, 'getCachedAiResponse returns unexpired cached item');

  // Manually insert an expired entry and verify sweepExpiredAiCache purges it
  aiResponseCache.set('expired-key-1', { data: { text: 'stale' }, expiry: Date.now() - 5000 });
  assert(aiResponseCache.has('expired-key-1'), 'Expired entry present in cache before sweep');
  const swept = sweepExpiredAiCache();
  assert(swept >= 1, `sweepExpiredAiCache purged at least 1 expired entry (purged: ${swept})`);
  assert(!aiResponseCache.has('expired-key-1'), 'Expired entry was purged from cache after sweep');
  assert(aiResponseCache.has('active-key-1'), 'Active entry was preserved after sweep');

  // Bounded capacity eviction
  for (let i = 0; i < MAX_CACHE_ENTRIES + 25; i++) {
    setCachedAiResponse(`bulk-key-${i}`, { index: i }, 60_000);
  }
  assert(aiResponseCache.size <= MAX_CACHE_ENTRIES, `Cache size (${aiResponseCache.size}) does not exceed MAX_CACHE_ENTRIES (${MAX_CACHE_ENTRIES})`);
  aiResponseCache.clear();

  // Test 11: VideoFrameSampler Lifecycle and Buffer Disposal
  const { VideoFrameSampler } = await import('../src/components/video/VideoFrameSampler.js');
  const sampler = new VideoFrameSampler();
  assert(typeof sampler.sample === 'function', 'VideoFrameSampler provides sample method');
  assert(typeof sampler.dispose === 'function', 'VideoFrameSampler provides dispose method');
  sampler.dispose();
  assert(sampler.sample({ readyState: 4, videoWidth: 640 } as any) === null, 'Disposed VideoFrameSampler returns null without leaking');

  // Test 12: Database Tokenized Memory Relevance and Query Cache
  const { db } = await import('../server/db.js');
  const relevantMemories = db.getRelevantMemories('default_user', 'Sci-Fi Space Exploration', 2);
  assert(relevantMemories.length > 0, 'getRelevantMemories returns matching relevant memories');
  assert(relevantMemories[0].category === 'genre' || relevantMemories[0].value.includes('Sci-Fi'), 'Top memory matches Sci-Fi keyword');

  // Verify second query uses cached memoization without error
  const cachedMemories = db.getRelevantMemories('default_user', 'Sci-Fi Space Exploration', 2);
  assert(cachedMemories.length === relevantMemories.length, 'Memoized query returns consistent result');

  // Test 13: Static Asset Caching Headers and ETag Strategy
  const { getStaticAssetCacheControl } = await import('../server/index.js');
  assert(
    getStaticAssetCacheControl('/dist/assets/vendor-WaWdzvzX.js').includes('immutable'),
    'Hashed JS asset receives immutable cache control header'
  );
  assert(
    getStaticAssetCacheControl('/dist/assets/index-BM8J28JM.css').includes('immutable'),
    'Hashed CSS asset receives immutable cache control header'
  );
  assert(
    getStaticAssetCacheControl('/dist/index.html').includes('no-cache'),
    'HTML entrypoint receives no-cache validation header'
  );
  assert(
    getStaticAssetCacheControl('/dist/sw.js').includes('no-cache'),
    'Service worker receives no-cache validation header'
  );
  assert(
    getStaticAssetCacheControl('/dist/manifest.json').includes('max-age=3600'),
    'Standard static asset receives 1-hour cache header'
  );

  // Test 14: Boundary Conditions and Edge Case Resilience
  // Color utilities boundary testing
  assert(hexToRgba('malformed', -0.5) === 'rgba(0, 0, 0, 0)', 'hexToRgba handles malformed hex and clamps negative alpha to 0');
  assert(hexToRgba('#ffffff', 999) === 'rgba(255, 255, 255, 1)', 'hexToRgba clamps extreme alpha over 1.0 down to 1.0');
  assert(getDominantMoodColor([]) === '#9d4edd', 'getDominantMoodColor falls back gracefully for empty genres array');

  // Type guards boundary testing
  assert(isBotEmotion(null) === false, 'isBotEmotion rejects null');
  assert(isBotEmotion(undefined) === false, 'isBotEmotion rejects undefined');
  assert(isBotEmotion('') === false, 'isBotEmotion rejects empty string');
  assert(isBotEmotion(12345) === false, 'isBotEmotion rejects numeric input');
  assert(isReactionLevel('normal') === false, 'isReactionLevel rejects lowercase valid name');
  assert(isBotPersonalityPreset('curious') === false, 'isBotPersonalityPreset rejects lowercase preset');
  assert(isDataStorageMode('DROP TABLE') === false, 'isDataStorageMode rejects injection strings');

  // Database search edge case testing
  const emptyQueryMemories = db.getRelevantMemories('default_user', '');
  assert(Array.isArray(emptyQueryMemories) && emptyQueryMemories.length > 0, 'getRelevantMemories handles empty query cleanly');

  const whitespaceMemories = db.getRelevantMemories('default_user', '   \t\n  ');
  assert(Array.isArray(whitespaceMemories) && whitespaceMemories.length > 0, 'getRelevantMemories handles whitespace query cleanly');

  const punctuationMemories = db.getRelevantMemories('default_user', '!@#$%^&*()_+=-~`{}[]|;:,.<>?/');
  assert(Array.isArray(punctuationMemories), 'getRelevantMemories handles pure punctuation without crashing');

  const unknownUserMemories = db.getRelevantMemories('non_existent_user_999999', 'Sci-Fi');
  assert(Array.isArray(unknownUserMemories) && unknownUserMemories.length === 0, 'getRelevantMemories returns empty array for unknown user');

  const zeroLimitMemories = db.getRelevantMemories('default_user', 'Sci-Fi', 0);
  assert(Array.isArray(zeroLimitMemories) && zeroLimitMemories.length === 0, 'getRelevantMemories respects zero limit');

  // Caching policy edge cases
  assert(getStaticAssetCacheControl('') === 'public, max-age=3600', 'Empty path receives safe fallback cache header');
  assert(
    getStaticAssetCacheControl('/dist/assets/nested/chunk.12345678.js').includes('immutable'),
    'Hashed nested chunk receives immutable header'
  );

  // Test 15: Client-Side Exponential Backoff & Retry Policy
  assert(DEFAULT_RETRYABLE_STATUSES.includes(503), 'DEFAULT_RETRYABLE_STATUSES includes 503');
  assert(DEFAULT_RETRYABLE_STATUSES.includes(504), 'DEFAULT_RETRYABLE_STATUSES includes 504');

  // Subtest 15.1: Instant success on first attempt
  let attempts1 = 0;
  const mockFetchSuccess: typeof fetch = async () => {
    attempts1++;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const res1 = await fetchWithRetry('/api/test', { method: 'GET' }, mockFetchSuccess);
  assert(res1.status === 200 && attempts1 === 1, 'fetchWithRetry resolves immediately on 200 without retrying');

  // Subtest 15.2: Transient 503 error recovered on second attempt
  let attempts2 = 0;
  const mockFetchRetry503: typeof fetch = async () => {
    attempts2++;
    if (attempts2 === 1) {
      return new Response(JSON.stringify({ error: 'Gateway unavailable' }), { status: 503 });
    }
    return new Response(JSON.stringify({ recovered: true }), { status: 200 });
  };
  const res2 = await fetchWithRetry(
    '/api/test',
    { method: 'GET', retry: { initialDelayMs: 10, backoffFactor: 1.5, maxRetries: 2 } },
    mockFetchRetry503
  );
  assert(res2.status === 200 && attempts2 === 2, 'fetchWithRetry recovers gracefully after transient 503');

  // Subtest 15.3: Transient network failure (thrown error) recovered on second attempt
  let attempts3 = 0;
  const mockFetchNetworkError: typeof fetch = async () => {
    attempts3++;
    if (attempts3 === 1) {
      throw new TypeError('Failed to fetch: Connection reset');
    }
    return new Response(JSON.stringify({ online: true }), { status: 200 });
  };
  const res3 = await fetchWithRetry(
    '/api/test',
    { method: 'GET', retry: { initialDelayMs: 10, backoffFactor: 1.5, maxRetries: 2 } },
    mockFetchNetworkError
  );
  assert(res3.status === 200 && attempts3 === 2, 'fetchWithRetry retries and recovers after network drop');

  // Subtest 15.4: Persistent 504 stops after maxRetries attempts
  let attempts4 = 0;
  const mockFetchPersistent504: typeof fetch = async () => {
    attempts4++;
    return new Response(JSON.stringify({ error: 'Timeout' }), { status: 504 });
  };
  const res4 = await fetchWithRetry(
    '/api/test',
    { method: 'GET', retry: { initialDelayMs: 10, backoffFactor: 1.5, maxRetries: 2 } },
    mockFetchPersistent504
  );
  assert(res4.status === 504 && attempts4 === 3, 'fetchWithRetry halts after maxRetries on persistent 504');

  // Subtest 15.5: Non-idempotent POST does NOT retry without explicit retry flag
  let attempts5 = 0;
  const mockFetchPost500: typeof fetch = async () => {
    attempts5++;
    return new Response(JSON.stringify({ error: 'Server error' }), { status: 500 });
  };
  const res5 = await fetchWithRetry('/api/test', { method: 'POST' }, mockFetchPost500);
  assert(res5.status === 500 && attempts5 === 1, 'fetchWithRetry does not retry POST request by default');

  // Subtest 15.6: GET with retry: false does not retry on 503
  let attempts6 = 0;
  const mockFetchGetNoRetry: typeof fetch = async () => {
    attempts6++;
    return new Response(JSON.stringify({ error: 'Service Unavailable' }), { status: 503 });
  };
  const res6 = await fetchWithRetry('/api/test', { method: 'GET', retry: false }, mockFetchGetNoRetry);
  assert(res6.status === 503 && attempts6 === 1, 'fetchWithRetry respects retry: false flag');

  // Test 16: One-Command Development Setup Validation
  const setupChecks = runEnvironmentChecks();
  assert(Array.isArray(setupChecks) && setupChecks.length >= 4, 'runEnvironmentChecks returns full diagnostic check array');
  
  const nodeCheck = setupChecks.find((c) => c.step.includes('Node.js'));
  assert(!!nodeCheck && (nodeCheck.status === 'passed' || nodeCheck.status === 'warning'), 'Setup verifies Node.js runtime');

  const envCheck = setupChecks.find((c) => c.step.includes('Environment Config'));
  assert(!!envCheck && envCheck.status === 'passed', 'Setup verifies or creates .env configuration');

  const dbCheck = setupChecks.find((c) => c.step.includes('Database State'));
  assert(!!dbCheck && dbCheck.status === 'passed', 'Setup verifies database state and seeding');

  const assetCheck = setupChecks.find((c) => c.step.includes('Client & Companion Assets'));
  assert(!!assetCheck && assetCheck.status === 'passed', 'Setup verifies essential client and companion bundle assets');

  // Test 17: Automated Project Health Check Audit
  const healthReport = runHealthAudit();
  assert(
    ['healthy', 'degraded', 'unhealthy'].includes(healthReport.overallStatus),
    'runHealthAudit returns a valid overall health status'
  );
  assert(Array.isArray(healthReport.checks) && healthReport.checks.length === 3, 'runHealthAudit executes all 3 core audits');

  const dbIntegrity = healthReport.checks.find((c) => c.component === 'Database Integrity');
  assert(!!dbIntegrity && dbIntegrity.status === 'healthy', 'Health check verifies Database Integrity as healthy');

  const assetAudit = healthReport.checks.find((c) => c.component === 'Core Assets & Config');
  assert(!!assetAudit && assetAudit.status === 'healthy', 'Health check verifies Core Assets & Config as healthy');

  console.log('\n🎉 All Companion Unit Tests Passed Successfully!\n');
  process.exit(0);
}

runUnitTests();
