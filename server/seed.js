import db, { getDb } from './db.js';
import { v4 as uuid } from 'uuid';
import { fetchHotTopics, FALLBACK_TOPICS } from './utils/hotTopics.js';

const REFRESH_INTERVAL_MS = 30 * 60 * 1000; // Refresh every 30 min (real data)

let refreshTimer = null;

export async function seedHotTopics() {
  const count = db.prepare('SELECT COUNT(*) as c FROM hot_topics').get();
  if (count && count.c > 0) return;

  const { topics } = await fetchHotTopics();
  const insert = db.prepare('INSERT INTO hot_topics (id, keyword, source, heat, created_at) VALUES (?, ?, ?, ?, datetime(\'now\'))');
  for (const t of topics) {
    insert.run(uuid(), t.keyword, t.source, t.heat);
  }
  console.log(`Seeded ${topics.length} hot topics.`);
}

/** Replace all hot topics with fresh data from API */
export async function refreshHotTopicsFromAPI() {
  const { topics, source } = await fetchHotTopics();

  db.prepare('DELETE FROM hot_topics').run();
  const insert = db.prepare('INSERT INTO hot_topics (id, keyword, source, heat, created_at) VALUES (?, ?, ?, ?, datetime(\'now\'))');
  for (const t of topics) {
    insert.run(uuid(), t.keyword, t.source, t.heat);
  }

  console.log(`Hot topics refreshed from ${source}: ${topics.length} items`);
  return { topics, source };
}

export function startHotTopicRefresh() {
  if (refreshTimer) return;

  refreshTimer = setInterval(async () => {
    try {
      await refreshHotTopicsFromAPI();
    } catch (e) {
      console.error('Hot topic refresh error:', e.message);
    }
  }, REFRESH_INTERVAL_MS);

  console.log('Hot topic auto-refresh started (every 30 min)');
}

export function stopHotTopicRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// Run directly: node seed.js
if (process.argv[1] && (process.argv[1].endsWith('seed.js') || process.argv[1].endsWith('seed'))) {
  getDb().then(async () => {
    await seedHotTopics();
    process.exit(0);
  });
}
