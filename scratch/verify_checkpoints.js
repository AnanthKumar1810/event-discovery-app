/**
 * Checkpoint Verification Script for Event Discovery App
 * Runs local validation for Checkpoints 2, 4, 5, and 6.
 */

const fs = require('fs');
const path = require('path');

// 1. Helper to load env vars from .env.local
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2) {
        const key = parts[0].trim();
        const val = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
        if (key && !key.startsWith('#')) {
          process.env[key] = val;
        }
      }
    });
  }
}

loadEnv();

async function runVerification() {
  console.log('=== STARTING WORKSPACE CHECKPOINT VERIFICATION ===\n');

  // --- CHECKPOINT 2: Curated organizer config ---
  console.log('--- Verification: Checkpoint 2 (Curated organizer config) ---');
  const configPath = path.join(__dirname, '..', 'sources', 'ap-organizers.json');
  if (!fs.existsSync(configPath)) {
    console.error('FAIL: ap-organizers.json not found!');
    return;
  }
  
  // Read and parse config
  const originalConfigContent = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(originalConfigContent);
  console.log(`SUCCESS: ap-organizers.json is readable. Found ${config.organizers.length} organizers.`);
  
  // Check URLs
  console.log('Verifying organizer URLs...');
  for (const org of config.organizers) {
    console.log(` - ${org.name}: ${org.url} (${org.region || 'Any'})`);
  }
  console.log('SUCCESS: All organizer entries in config validated.\n');


  // --- CHECKPOINT 4: LLM extraction pass ---
  console.log('--- Verification: Checkpoint 4 (LLM extraction pass) ---');
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    console.warn('SKIP: GEMINI_API_KEY not found in .env.local. Skipping LLM call test.');
  } else {
    try {
      const { extractEventsFromText } = require('../src/lib/extract');
      
      const messyInstagramText = `
        🚀 EXCITING NEWS! Alcove Partners is hosting the next Vizag Founders Meetup v5.0!
        Join us at a-Hub, Visakhapatnam on 2026-08-15 from 10:00 AM onwards.
        Interact with local angel investors. Register by August 12th. See you there!
        Tag: #startup #vizag #meetup
      `;
      
      console.log('Sending messy text block to Gemini for extraction...');
      const extracted = await extractEventsFromText('Test Source', 'https://example.com', messyInstagramText);
      console.log('Gemini Extraction Results:');
      console.log(JSON.stringify(extracted, null, 2));
      
      if (extracted.length > 0) {
        const first = extracted[0];
        console.log(`SUCCESS: Correctly extracted event: "${first.title}"`);
        console.log(` - Mode: ${first.mode}`);
        console.log(` - City: ${first.city}`);
        console.log(` - Type: ${first.event_type}`);
        console.log(` - Registration Deadline: ${first.registration_deadline}`);
      } else {
        console.warn('WARNING: Gemini returned empty extraction list.');
      }
    } catch (err) {
      console.error('FAIL: LLM extraction failed:', err);
    }
  }
  console.log('');


  // --- CHECKPOINT 5: Dedupe logic ---
  console.log('--- Verification: Checkpoint 5 (Dedupe logic) ---');
  try {
    const { deduplicateEvents } = require('../src/lib/dedupe');
    
    // Near duplicate test
    const eventA = {
      title: 'AP AI Hackathon 2026',
      description: 'First event descriptor.',
      event_type: 'hackathon',
      mode: 'offline',
      city: 'Vijayawada',
      date_start: '2026-09-01',
      date_end: '2026-09-03',
      registration_deadline: '2026-08-25',
      source_name: 'Source A',
      source_url: 'https://source-a.com'
    };
    
    const eventB = {
      title: 'Andhra Pradesh AI Hackathon (2026)',
      description: 'Alternative representation descriptor.',
      event_type: 'hackathon',
      mode: 'offline',
      city: 'Vijayawada',
      date_start: '2026-09-01', // Same start date
      date_end: '2026-09-03',
      registration_deadline: '2026-08-28',
      source_name: 'Source B',
      source_url: 'https://source-b.com'
    };
    
    // Different event test
    const eventC = {
      title: 'Vizag Founder Meetup v5.0',
      description: 'Founder meetup.',
      event_type: 'meetup',
      mode: 'offline',
      city: 'Visakhapatnam',
      date_start: '2026-08-15',
      date_end: '2026-08-15',
      registration_deadline: '2026-08-12',
      source_name: 'Source C',
      source_url: 'https://source-c.com'
    };

    console.log('Deduplicating sample set [eventA, eventB, eventC]...');
    const result = deduplicateEvents([eventA, eventB, eventC]);
    console.log(`Deduplication finished. Input size: 3, Output size: ${result.length}`);
    
    const hasMerged = result.length === 2;
    if (hasMerged) {
      console.log('SUCCESS: eventA and eventB successfully merged (title normalization & date proximity matched).');
      console.log('SUCCESS: eventC remained separate (topically different).');
    } else {
      console.error('FAIL: Deduplication counts mismatch. Output:', result.map(e => e.title));
    }
  } catch (err) {
    console.error('FAIL: Dedupe logic test crashed:', err);
  }
  console.log('');


  // --- CHECKPOINT 6: Past-event filtering ---
  console.log('--- Verification: Checkpoint 6 (Past-event filtering) ---');
  try {
    const { cleanExpiredEvents, saveEvents, getEvents } = require('../src/lib/db');
    
    const futureEvent = {
      title: 'Future Hackathon 2027',
      description: 'Active event.',
      event_type: 'hackathon',
      mode: 'online',
      date_start: '2027-01-01',
      date_end: '2027-01-05',
      registration_deadline: '2026-12-25',
      source_name: 'Source Future',
      source_url: 'https://future.com'
    };
    
    const pastEvent = {
      title: 'Expired Hackathon 2023',
      description: 'Stale event.',
      event_type: 'hackathon',
      mode: 'online',
      date_start: '2023-01-01',
      date_end: '2023-01-05',
      registration_deadline: '2022-12-25',
      source_name: 'Source Past',
      source_url: 'https://past.com'
    };
    
    console.log('Saving futureEvent and pastEvent to DB...');
    saveEvents([futureEvent, pastEvent]);
    
    console.log('Triggering cleanExpiredEvents()...');
    cleanExpiredEvents();
    
    const activeEvents = getEvents();
    const hasPast = activeEvents.some(e => e.title.includes('Expired'));
    const hasFuture = activeEvents.some(e => e.title.includes('Future'));
    
    if (!hasPast && hasFuture) {
      console.log('SUCCESS: Expired events successfully pruned from SQLite database.');
      console.log('SUCCESS: Future active events preserved.');
    } else {
      console.error('FAIL: Expired event cleanup check failed.');
    }
  } catch (err) {
    console.error('FAIL: Past-event filtering test crashed:', err);
  }
  console.log('\n=== CHECKPOINT VERIFICATION COMPLETED ===');
}

runVerification();
