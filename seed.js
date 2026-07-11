/* eslint-disable @typescript-eslint/no-require-imports */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, 'events.db'));

db.exec(`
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
    tags TEXT NOT NULL,
    ai_summary TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const now = new Date();
const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
const nextMonth = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);

const mockEvents = [
  {
    id: 'mock-1',
    title: 'Andhra Pradesh AI Hackathon 2026',
    description: 'A 48-hour state-level hackathon organized by RTIH and APIS to build solutions for regional challenges.',
    event_type: 'hackathon',
    mode: 'offline',
    city: 'Vijayawada',
    date_start: nextWeek.toISOString(),
    date_end: new Date(nextWeek.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    registration_deadline: new Date(nextWeek.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    source_name: 'RTIH',
    source_url: 'https://rtih.co.in/events/ai-hackathon',
    prize_or_incentive: '₹5,00,000 Cash Pool + Incubation Support',
    tags: JSON.stringify(['AI', 'Startups', 'Next.js']),
    ai_summary: 'Join RTIH in Vijayawada to build AI-driven regional solutions and win from a ₹5L cash pool.',
    created_at: now.toISOString(),
    updated_at: now.toISOString()
  },
  {
    id: 'mock-2',
    title: 'Vizag Founder Meetup v4.0',
    description: 'Monthly professional meetup for founders, builders, and designers in Visakhapatnam.',
    event_type: 'meetup',
    mode: 'offline',
    city: 'Visakhapatnam',
    date_start: nextWeek.toISOString(),
    date_end: nextWeek.toISOString(),
    registration_deadline: null,
    source_name: 'Luma',
    source_url: 'https://lu.ma/vizag-founders',
    prize_or_incentive: 'Networking & Free Drinks',
    tags: JSON.stringify(['Startups', 'Networking', 'Careers']),
    ai_summary: 'Connect with local startup founders, developers, and investors in Visakhapatnam this weekend.',
    created_at: now.toISOString(),
    updated_at: now.toISOString()
  },
  {
    id: 'mock-3',
    title: 'Global Devpost Web3 Buildout',
    description: 'An online hackathon bringing together global developers to construct decentralized dApps.',
    event_type: 'hackathon',
    mode: 'online',
    city: null,
    date_start: nextMonth.toISOString(),
    date_end: new Date(nextMonth.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    registration_deadline: new Date(nextMonth.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    source_name: 'Devpost',
    source_url: 'https://devpost.com/hackathons/web3-buildout',
    prize_or_incentive: '$50,000 in Grant Prizes',
    tags: JSON.stringify(['Web3', 'Blockchain', 'Solidity']),
    ai_summary: 'Build decentralized applications in this global online hackathon with $50K in prizes.',
    created_at: now.toISOString(),
    updated_at: now.toISOString()
  },
  {
    id: 'mock-4',
    title: 'JNTU Kakinada Smart India internal round',
    description: 'Internal hackathon round to select teams representing JNTU Kakinada in SIH 2026.',
    event_type: 'competition',
    mode: 'offline',
    city: 'Kakinada',
    date_start: nextWeek.toISOString(),
    date_end: new Date(nextWeek.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString(),
    registration_deadline: new Date(nextWeek.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    source_name: 'JNTU Kakinada',
    source_url: 'https://jntuk.edu.in',
    prize_or_incentive: 'SIH Selection & Mentorship',
    tags: JSON.stringify(['Competitions', 'College', 'Engineering']),
    ai_summary: 'JNTU Kakinada internal hackathon round for Smart India Hackathon selections.',
    created_at: now.toISOString(),
    updated_at: now.toISOString()
  }
];

const stmt = db.prepare(`
  INSERT OR REPLACE INTO events (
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
`);

db.exec('BEGIN TRANSACTION');
try {
  for (const e of mockEvents) {
    stmt.run(
      e.id,
      e.title,
      e.description,
      e.event_type,
      e.mode,
      e.city,
      e.date_start,
      e.date_end,
      e.registration_deadline,
      e.source_name,
      e.source_url,
      e.prize_or_incentive,
      e.tags,
      e.ai_summary,
      e.created_at,
      e.updated_at
    );
  }
  db.exec('COMMIT');
  console.log('Seeded database successfully.');
} catch (err) {
  db.exec('ROLLBACK');
  console.error('Failed to seed:', err);
}
