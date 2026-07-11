/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from 'next/server';
import { saveEvents, cleanExpiredEvents, EventRecord } from '@/lib/db';
import { fetchOrganizers } from '@/lib/sources/organizers';
import { fetchCompetitions } from '@/lib/sources/competitions';
import { fetchTelegramChannels } from '@/lib/sources/telegram';
import { fetchLumaPages } from '@/lib/sources/luma';
import { fetchSearchFallback } from '@/lib/sources/search';
import { extractEventsFromText } from '@/lib/extract';
import { deduplicateEvents } from '@/lib/dedupe';

export const dynamic = 'force-dynamic';
// Extend Next.js request timeout if needed (this endpoint might take 30-60 seconds due to sequential LLM calls)
export const maxDuration = 60; 

export async function GET(request: Request) {
  // Optional: Verify simple CRON authorization token if needed, e.g. Headers Authorization Bearer
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const allEvents: EventRecord[] = [];
  const statusSummary: string[] = [];

  try {
    console.log('--- STARTING REFRESH PIPELINE ---');
    
    // 1. Fetch all raw inputs in parallel
    const [
      organizersResult,
      competitionsResult,
      telegramResult,
      lumaResult,
      searchResult
    ] = await Promise.allSettled([
      fetchOrganizers(),
      fetchCompetitions(),
      fetchTelegramChannels(),
      fetchLumaPages(),
      fetchSearchFallback()
    ]);

    // Parse fetched results
    const organizers = organizersResult.status === 'fulfilled' ? organizersResult.value : [];
    const competitions = competitionsResult.status === 'fulfilled' ? competitionsResult.value : [];
    const telegrams = telegramResult.status === 'fulfilled' ? telegramResult.value : [];
    const lumas = lumaResult.status === 'fulfilled' ? lumaResult.value : [];
    const searches = searchResult.status === 'fulfilled' ? searchResult.value : [];

    console.log(`Fetched sources metrics:
      - Organizers: ${organizers.length} sites
      - Global Platforms: ${competitions.length} platforms
      - Telegram Channels: ${telegrams.length} channels
      - Luma Pages: ${lumas.length} pages
      - Fallback Search: ${searches.length} queries
    `);

    // 2. Sequential LLM extraction to avoid hitting Gemini API rate limits (15 RPM for standard tiers)
    
    // A. Curated Organizers
    for (const org of organizers) {
      console.log(`Extracting from organizer: ${org.name}`);
      const events = await extractEventsFromText(org.name, org.url, org.content);
      // Inject AP city or region context into events if missing
      events.forEach(e => {
        if (e.mode === 'offline' && !e.city) {
          e.city = org.region;
        }
      });
      allEvents.push(...events);
      statusSummary.push(`Organizer [${org.name}]: extracted ${events.length} events`);
    }

    // B. Global Online Competitions
    for (const comp of competitions) {
      console.log(`Extracting from competition platform: ${comp.platform}`);
      const events = await extractEventsFromText(comp.platform, comp.url, comp.content);
      // Ensure global platform events default to 'online' unless specifically offline
      events.forEach(e => {
        if (!e.mode) e.mode = 'online';
      });
      allEvents.push(...events);
      statusSummary.push(`Competitions [${comp.platform}]: extracted ${events.length} events`);
    }

    // C. Telegram Channels
    for (const tg of telegrams) {
      console.log(`Extracting from Telegram channel: ${tg.channel}`);
      const events = await extractEventsFromText(`Telegram @${tg.channel}`, tg.url, tg.content);
      allEvents.push(...events);
      statusSummary.push(`Telegram [@${tg.channel}]: extracted ${events.length} events`);
    }

    // D. Luma Pages
    for (const luma of lumas) {
      console.log(`Extracting from Luma: ${luma.url}`);
      const events = await extractEventsFromText('Luma', luma.url, luma.content);
      allEvents.push(...events);
      statusSummary.push(`Luma [${luma.url}]: extracted ${events.length} events`);
    }

    // E. Fallback Web Search
    for (const search of searches) {
      console.log(`Extracting from Web Search: "${search.query}"`);
      const events = await extractEventsFromText('Web Search', 'https://google.com', search.content);
      allEvents.push(...events);
      statusSummary.push(`Web Search ["${search.query}"]: extracted ${events.length} events`);
    }

    console.log(`Total raw events extracted: ${allEvents.length}`);

    // 3. Deduplicate events
    const deduped = deduplicateEvents(allEvents);
    console.log(`Events count after deduplication: ${deduped.length}`);

    // 4. Save to Database
    if (deduped.length > 0) {
      saveEvents(deduped);
    }
    
    // 5. Clean up past events
    cleanExpiredEvents();
    console.log('--- REFRESH PIPELINE COMPLETED ---');

    return NextResponse.json({
      success: true,
      summary: statusSummary,
      raw_count: allEvents.length,
      saved_count: deduped.length
    });
  } catch (err: any) {
    console.error('Pipeline error:', err);
    return NextResponse.json({
      success: false,
      error: err.message || 'Pipeline failed'
    }, { status: 500 });
  }
}
