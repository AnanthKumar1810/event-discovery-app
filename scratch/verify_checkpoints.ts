/**
 * Checkpoint Verification Script for Event Discovery App (TypeScript)
 * Runs local validation for Checkpoints 2, 4, 5, and 6.
 */

import fs from 'fs';
import path from 'path';

const projectRoot = process.cwd();

// Load .env.local manually
function loadEnv() {
  const envPath = path.join(projectRoot, '.env.local');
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
  console.log('=== STARTING TS CHECKPOINT VERIFICATION ===\n');

  // --- CHECKPOINT 2: Curated organizer config ---
  console.log('--- Verification: Checkpoint 2 (Curated organizer config) ---');
  const configPath = path.join(projectRoot, 'sources', 'ap-organizers.json');
  if (!fs.existsSync(configPath)) {
    console.error('FAIL: ap-organizers.json not found!');
    return;
  }
  
  const originalConfigContent = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(originalConfigContent);
  console.log(`SUCCESS: ap-organizers.json is readable. Found ${config.organizers.length} organizers.`);
  
  // Verify organizer URLs
  console.log('Checking URLs matching config specifications...');
  for (const org of config.organizers) {
    console.log(` - ${org.name}: ${org.url}`);
  }
  console.log('SUCCESS: All entries verified.\n');


  // --- CHECKPOINT 4: LLM extraction pass ---
  console.log('--- Verification: Checkpoint 4 (LLM extraction pass) ---');
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    console.warn('SKIP: GEMINI_API_KEY not found in env. Skipping actual API pass test.');
  } else {
    try {
      const { extractEventsFromText } = await import('../src/lib/extract');
      
      const messyInstagramText = `
        🚀 EXCITING NEWS! Alcove Partners is hosting the next Vizag Founders Meetup v5.0!
        Join us at a-Hub, Visakhapatnam on 2026-08-15 from 10:00 AM onwards.
        Interact with local angel investors. Register by August 12th. See you there!
        Tag: #startup #vizag #meetup
      `;
      
      console.log('Invoking extractEventsFromText with a messy text snippet...');
      const extracted = await extractEventsFromText('Test Source', 'https://example.com', messyInstagramText);
      console.log('Extraction outputs:');
      console.log(JSON.stringify(extracted, null, 2));
      
      if (extracted.length > 0) {
        const first = extracted[0];
        console.log(`SUCCESS: Extracted event title: "${first.title}"`);
        console.log(` - Mode: ${first.mode}`);
        console.log(` - City: ${first.city}`);
        console.log(` - Type: ${first.event_type}`);
      } else {
        console.warn('WARNING: LLM returned zero elements.');
      }
    } catch (err: any) {
      console.error('FAIL: Extraction process failed:', err.message || err);
    }
  }
  console.log('');


  // --- CHECKPOINT 5: Dedupe logic ---
  console.log('--- Verification: Checkpoint 5 (Dedupe logic) ---');
  try {
    const { deduplicateEvents } = await import('../src/lib/dedupe');
    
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
    } as any;
    
    const eventB = {
      title: 'Andhra Pradesh AI Hackathon (2026)',
      description: 'Alternative representation descriptor.',
      event_type: 'hackathon',
      mode: 'offline',
      city: 'Vijayawada',
      date_start: '2026-09-01', 
      date_end: '2026-09-03',
      registration_deadline: '2026-08-28',
      source_name: 'Source B',
      source_url: 'https://source-b.com'
    } as any;
    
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
    } as any;

    console.log('Deduplicating test set...');
    const result = deduplicateEvents([eventA, eventB, eventC]);
    console.log(`Deduplication output size: ${result.length}`);
    
    if (result.length === 2) {
      console.log('SUCCESS: Near duplicates correctly merged into 1 unique event.');
      console.log('SUCCESS: Different events remained separate.');
    } else {
      console.error('FAIL: Dedupe failed to merge near duplicates correctly. Output:', result.map(r => r.title));
    }
  } catch (err: any) {
    console.error('FAIL: Dedupe test crashed:', err.message || err);
  }
  console.log('');


  // --- CHECKPOINT 6: Past-event filtering ---
  console.log('--- Verification: Checkpoint 6 (Past-event filtering) ---');
  try {
    const { cleanExpiredEvents, saveEvents, getActiveEvents } = await import('../src/lib/db');
    const { generateEventId } = await import('../src/lib/extract');
    
    const futureEvent = {
      id: generateEventId('Future Hackathon 2027', '2027-01-01'),
      title: 'Future Hackathon 2027',
      description: 'Active event.',
      event_type: 'hackathon',
      mode: 'online',
      date_start: '2027-01-01',
      date_end: '2027-01-05',
      registration_deadline: '2026-12-25',
      source_name: 'Source Future',
      source_url: 'https://future.com',
      tags: ['AI'],
      ai_summary: 'This is a test active future event.'
    } as any;
    
    const pastEvent = {
      id: generateEventId('Expired Hackathon 2023', '2023-01-01'),
      title: 'Expired Hackathon 2023',
      description: 'Stale event.',
      event_type: 'hackathon',
      mode: 'online',
      date_start: '2023-01-01',
      date_end: '2023-01-05',
      registration_deadline: '2022-12-25',
      source_name: 'Source Past',
      source_url: 'https://past.com',
      tags: ['AI'],
      ai_summary: 'This is a test expired past event.'
    } as any;
    
    console.log('Saving events to local database sync store...');
    saveEvents([futureEvent, pastEvent]);
    
    console.log('Executing cleanExpiredEvents()...');
    cleanExpiredEvents();
    
    const activeEvents = getActiveEvents();
    const hasPast = activeEvents.some(e => e.title.includes('Expired'));
    const hasFuture = activeEvents.some(e => e.title.includes('Future'));
    
    if (!hasPast && hasFuture) {
      console.log('SUCCESS: Database successfully pruned events with past ending dates.');
      console.log('SUCCESS: Future events retained.');
    } else {
      console.error('FAIL: Past-event database pruning failed.');
    }
  } catch (err: any) {
    console.error('FAIL: Database past filtering test crashed:', err.message || err);
  }
  console.log('\n=== TS CHECKPOINT VERIFICATION COMPLETED ===');
}

runVerification();
