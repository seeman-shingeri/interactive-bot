/**
 * VISTA Automated Regression Test Suite
 * Validates all core REST API endpoints and state mutation flows across
 * companion profiles, privacy controls, memory lifecycle, tasks, and telemetry.
 */

process.env.NODE_ENV = 'test';

import type { Server } from 'http';
import type { AddressInfo } from 'net';

let server: Server | null = null;
let baseUrl = '';

function assert(condition: boolean, testName: string, details?: unknown) {
  if (!condition) {
    console.error(`❌ FAILED: ${testName}`, details || '');
    if (server) server.close();
    process.exit(1);
  }
  console.log(`✅ PASSED: ${testName}`);
}

async function startTestServer(): Promise<void> {
  const { app } = await import('../server/index.js');
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server!.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
}

async function runRegressionSuite() {
  console.log('\n🧪 Running VISTA REST API Regression Test Suite...\n');

  try {
    await startTestServer();

    // 1. System Health & Status Endpoint
    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert(statusRes.status === 200, 'GET /api/status returns HTTP 200');
    const statusJson = await statusRes.json();
    assert(statusJson.status === 'ok', 'Status payload contains status: ok');
    assert(Boolean(statusJson.ai?.providerName), 'Status reports active AI provider');

    // 2. Companion Bot Profile & Customization
    const botRes = await fetch(`${baseUrl}/api/bot-profile`);
    assert(botRes.status === 200, 'GET /api/bot-profile returns HTTP 200');
    const originalBot = await botRes.json();
    assert(typeof originalBot.name === 'string', 'Bot profile contains companion name');

    const updatedBotRes = await fetch(`${baseUrl}/api/bot-profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personality: 'Curious', talkativeness: 4 }),
    });
    assert(updatedBotRes.status === 200, 'PUT /api/bot-profile returns HTTP 200');
    const updatedBot = await updatedBotRes.json();
    assert(updatedBot.personality === 'Curious' && updatedBot.talkativeness === 4, 'Bot profile successfully mutated');

    // 3. Privacy & Sovereign Storage Controls
    const privacyRes = await fetch(`${baseUrl}/api/privacy`);
    assert(privacyRes.status === 200, 'GET /api/privacy returns HTTP 200');
    const privacyJson = await privacyRes.json();
    assert(typeof privacyJson.personalMemory === 'boolean', 'Privacy settings contain personalMemory flag');

    const updatePrivacyRes = await fetch(`${baseUrl}/api/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visualAnalysisEnabled: true, learnVisualTaste: true }),
    });
    assert(updatePrivacyRes.status === 200, 'PUT /api/privacy returns HTTP 200');
    const updatedPrivacy = await updatePrivacyRes.json();
    assert(updatedPrivacy.visualAnalysisEnabled === true, 'Privacy settings updated successfully');

    // 4. Taste Profile Retrieval
    const tasteRes = await fetch(`${baseUrl}/api/taste-profile`);
    assert(tasteRes.status === 200, 'GET /api/taste-profile returns HTTP 200');
    const tasteJson = await tasteRes.json();
    assert(Boolean(tasteJson.profile), 'Taste profile response contains profile object');

    // 5. Memory Items CRUD Lifecycle
    const initialMemRes = await fetch(`${baseUrl}/api/memory/items`);
    assert(initialMemRes.status === 200, 'GET /api/memory/items returns HTTP 200');
    const initialMemories = await initialMemRes.json();
    assert(Array.isArray(initialMemories), 'GET /api/memory/items returns an array');

    const testMemKey = `reg_test_${Date.now()}`;
    const createMemRes = await fetch(`${baseUrl}/api/memory/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: testMemKey,
        category: 'genre',
        value: 'Cyberpunk Aesthetics',
        confidence: 0.95,
        reason: 'Automated regression test item',
      }),
    });
    assert(createMemRes.status === 200, 'POST /api/memory/items creates memory item');
    const createdMem = await createMemRes.json();
    assert(createdMem.key === testMemKey && createdMem.id, 'Created memory contains valid ID and key');

    const toggleMemRes = await fetch(`${baseUrl}/api/memory/items/${createdMem.id}/toggle`, {
      method: 'PATCH',
    });
    assert(toggleMemRes.status === 200, 'PATCH /api/memory/items/:id/toggle returns HTTP 200');
    const toggledMem = await toggleMemRes.json();
    assert(toggledMem.disabled === true, 'Memory item was disabled via toggle');

    const confirmMemRes = await fetch(`${baseUrl}/api/memory/items/${createdMem.id}/confirm`, {
      method: 'POST',
    });
    assert(confirmMemRes.status === 200, 'POST /api/memory/items/:id/confirm returns HTTP 200');
    const confirmedMem = await confirmMemRes.json();
    assert(confirmedMem.isConfirmed === true, 'Memory item was confirmed');

    const deleteMemRes = await fetch(`${baseUrl}/api/memory/items/${createdMem.id}`, {
      method: 'DELETE',
    });
    assert(deleteMemRes.status === 200, 'DELETE /api/memory/items/:id returns HTTP 200');
    const deleteJson = await deleteMemRes.json();
    assert(deleteJson.success === true, 'Memory item was successfully deleted');

    // 6. Automation Tasks
    const tasksRes = await fetch(`${baseUrl}/api/tasks`);
    assert(tasksRes.status === 200, 'GET /api/tasks returns HTTP 200');
    const tasksJson = await tasksRes.json();
    assert(Array.isArray(tasksJson), 'Tasks endpoint returns task array');

    const createTaskRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Regression Verification Task',
        description: 'Verify background job scheduler contracts',
        type: 'preference_refresh',
      }),
    });
    assert(createTaskRes.status === 201, 'POST /api/tasks schedules new task with HTTP 201');
    const createdTask = await createTaskRes.json();
    assert(createdTask.id && createdTask.title === 'Regression Verification Task', 'Task created with valid ID');

    // 7. Viewing History & Chat History
    const historyRes = await fetch(`${baseUrl}/api/history`);
    assert(historyRes.status === 200, 'GET /api/history returns HTTP 200');
    const historyJson = await historyRes.json();
    assert(Array.isArray(historyJson), 'Viewing history endpoint returns an array');

    const addHistoryRes = await fetch(`${baseUrl}/api/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoId: 'cosmic-horizons',
        videoTitle: 'Cosmic Horizons',
        genres: ['Sci-Fi', 'Space'],
        watchDuration: 120,
        completed: false,
      }),
    });
    assert(addHistoryRes.status === 200, 'POST /api/history records viewing session');

    const chatHistoryRes = await fetch(`${baseUrl}/api/chat/history`);
    assert(chatHistoryRes.status === 200, 'GET /api/chat/history returns HTTP 200');
    const chatHistoryJson = await chatHistoryRes.json();
    assert(Array.isArray(chatHistoryJson), 'Chat history returns array');

    // 8. Activity Logs & Telemetry
    const actRes = await fetch(`${baseUrl}/api/activities`);
    assert(actRes.status === 200, 'GET /api/activities returns HTTP 200');
    const activitiesJson = await actRes.json();
    assert(Array.isArray(activitiesJson) && activitiesJson.length > 0, 'Activity logs contain recorded events');

    // 9. AI Diagnostics & Metrics Endpoint
    const metricsRes = await fetch(`${baseUrl}/api/ai/metrics`);
    assert(metricsRes.status === 200, 'GET /api/ai/metrics returns HTTP 200');
    const metricsJson = await metricsRes.json();
    assert(typeof metricsJson.totalRequests === 'number', 'Metrics report totalRequests');
    assert(typeof metricsJson.cachedEntries === 'number', 'Metrics report live cachedEntries');

    // 10. GDPR Data Archive Export
    const exportRes = await fetch(`${baseUrl}/api/user/export`);
    assert(exportRes.status === 200, 'GET /api/user/export returns HTTP 200');
    const exportJson = await exportRes.json();
    assert(Boolean(exportJson.exportTimestamp && exportJson.data), 'User data export contains metadata and bundle');

    // 11. Centralized Error Handling & 404 Interception
    const malformedJsonRes = await fetch(`${baseUrl}/api/bot-profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{"invalidJson": unquoted_value',
    });
    assert(malformedJsonRes.status === 400, 'Malformed JSON returns HTTP 400');
    const malformedJson = await malformedJsonRes.json();
    assert(
      malformedJson.error === 'Malformed JSON payload in request body',
      'Malformed JSON error response is structured and shielded'
    );

    const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-endpoint-xyz`);
    assert(notFoundRes.status === 404, 'Unmatched /api/* returns HTTP 404');
    const notFoundJson = await notFoundRes.json();
    assert(notFoundJson.error.includes('Endpoint not found'), '404 error response contains structured JSON');

    // 12. Input Validation Auditing on Profile & Privacy
    const invalidPersonalityRes = await fetch(`${baseUrl}/api/bot-profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personality: 'UnapprovedPersonalityPreset' }),
    });
    assert(invalidPersonalityRes.status === 400, 'Invalid personality preset rejected with HTTP 400');

    const outOfRangeScaleRes = await fetch(`${baseUrl}/api/bot-profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ talkativeness: 99 }),
    });
    assert(outOfRangeScaleRes.status === 400, 'Out-of-range numeric scale rejected with HTTP 400');

    const invalidStorageModeRes = await fetch(`${baseUrl}/api/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataStorageMode: 'cloud_leak_mode' }),
    });
    assert(invalidStorageModeRes.status === 400, 'Invalid dataStorageMode rejected with HTTP 400');

    const nonBooleanPrivacyRes = await fetch(`${baseUrl}/api/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personalMemory: 'not-a-boolean' }),
    });
    assert(nonBooleanPrivacyRes.status === 400, 'Non-boolean privacy switch rejected with HTTP 400');

    console.log('\n🎉 All 30 Regression, Error Handling & Validation Endpoints Passed Successfully!\n');
    if (server) {
      server.close();
    }
    process.exit(0);
  } catch (err) {
    console.error('❌ Regression suite encountered unexpected error:', err);
    if (server) {
      server.close();
    }
    process.exit(1);
  }
}

runRegressionSuite();
