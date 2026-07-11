/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
import { DatabaseSync } from 'node:sqlite';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'events.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    
    // Initialize schema
    dbInstance.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        event_type TEXT NOT NULL,
        mode TEXT NOT NULL,
        city TEXT,
        date_start TEXT NOT NULL,
        date_end TEXT NOT NULL,
        registration_deadline TEXT,
        source_name TEXT NOT NULL,
        source_url TEXT NOT NULL,
        prize_or_incentive TEXT,
        tags TEXT NOT NULL, -- JSON array of strings
        ai_summary TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      
      CREATE INDEX IF NOT EXISTS idx_events_date_end ON events(date_end);
      CREATE INDEX IF NOT EXISTS idx_events_mode ON events(mode);
    `);
  }
  return dbInstance;
}

export interface EventRecord {
  id: string;
  title: string;
  description: string;
  event_type: 'hackathon' | 'ideathon' | 'competition' | 'meetup' | 'expo';
  mode: 'online' | 'offline';
  city?: string | null;
  date_start: string; // ISO string
  date_end: string;   // ISO string
  registration_deadline?: string | null;
  source_name: string;
  source_url: string;
  prize_or_incentive?: string | null;
  tags: string[]; // JS array, serialized to JSON in DB
  ai_summary: string;
  created_at?: string;
  updated_at?: string;
}

export function saveEvents(events: EventRecord[]) {
  const db = getDb();
  
  const insertStmt = db.prepare(`
    INSERT INTO events (
      id, title, description, event_type, mode, city, 
      date_start, date_end, registration_deadline, 
      source_name, source_url, prize_or_incentive, tags, ai_summary,
      created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, 
      ?, ?, ?, 
      ?, ?, ?, ?, ?,
      ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      event_type = excluded.event_type,
      mode = excluded.mode,
      city = excluded.city,
      date_start = excluded.date_start,
      date_end = excluded.date_end,
      registration_deadline = excluded.registration_deadline,
      source_name = excluded.source_name,
      source_url = excluded.source_url,
      prize_or_incentive = excluded.prize_or_incentive,
      tags = excluded.tags,
      ai_summary = excluded.ai_summary,
      updated_at = excluded.updated_at
  `);

  db.exec('BEGIN TRANSACTION');
  try {
    const now = new Date().toISOString();
    for (const event of events) {
      insertStmt.run(
        event.id,
        event.title,
        event.description || '',
        event.event_type,
        event.mode,
        event.city || null,
        event.date_start,
        event.date_end,
        event.registration_deadline || null,
        event.source_name,
        event.source_url,
        event.prize_or_incentive || null,
        JSON.stringify(event.tags),
        event.ai_summary,
        event.created_at || now,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getActiveEvents(): EventRecord[] {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    SELECT * FROM events 
    WHERE date_end >= ? 
    ORDER BY date_start ASC
  `);
  
  const rows = stmt.all(now) as any[];
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    event_type: row.event_type,
    mode: row.mode,
    city: row.city,
    date_start: row.date_start,
    date_end: row.date_end,
    registration_deadline: row.registration_deadline,
    source_name: row.source_name,
    source_url: row.source_url,
    prize_or_incentive: row.prize_or_incentive,
    tags: JSON.parse(row.tags),
    ai_summary: row.ai_summary,
    created_at: row.created_at,
    updated_at: row.updated_at
  }));
}

export function cleanExpiredEvents() {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`DELETE FROM events WHERE date_end < ?`);
  stmt.run(now);
}
