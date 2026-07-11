/* eslint-disable @typescript-eslint/no-explicit-any */
import { GoogleGenAI } from '@google/genai';
import { EventRecord } from './db';
import crypto from 'crypto';

export function generateEventId(title: string, dateStart: string): string {
  const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '');
  const dateStr = dateStart.split('T')[0] || '';
  return crypto.createHash('md5').update(`${normalizedTitle}-${dateStr}`).digest('hex');
}

export async function extractEventsFromText(
  sourceName: string,
  defaultSourceUrl: string,
  rawText: string
): Promise<EventRecord[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not defined. Skipping extraction pass.');
    return [];
  }

  if (!rawText || rawText.trim().length < 50) {
    return [];
  }

  const ai = new GoogleGenAI({ apiKey });
  const currentDate = new Date().toISOString();

  try {
    const prompt = `
      You are an expert data scraper. Extract all active or upcoming hackathons, ideathons, founder/professional meetups, coding competitions, and tech expos from the raw text page below.
      
      Current Date context: ${currentDate}
      
      Instructions:
      1. Discard any events that have already ended in the past relative to the current date.
      2. If date_start or date_end are partially specified, infer the full ISO string based on the current context year.
      3. For event_type, strictly use one of: hackathon, ideathon, competition, meetup, expo.
      4. For mode, strictly use one of: online, offline.
      5. For city, specify the city name if the event is offline (especially if in Andhra Pradesh, like Vijayawada, Visakhapatnam, Tirupati, Amaravati, Rajahmundry, Eluru). If online, leave it null.
      6. For source_url, extract the direct link to register or read about the event. If no specific link is found, use "${defaultSourceUrl}".
      7. Provide a concise, engaging one-line summary for ai_summary (max 120 chars).
      8. Populate tags with general tech/domain terms (e.g. AI, Web, ML, IoT, Blockchain, Startups, Career).
      
      Raw Content:
      ${rawText}
    `;

    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            events: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  description: { type: 'STRING' },
                  event_type: { type: 'STRING', enum: ['hackathon', 'ideathon', 'competition', 'meetup', 'expo'] },
                  mode: { type: 'STRING', enum: ['online', 'offline'] },
                  city: { type: 'STRING' },
                  date_start: { type: 'STRING', description: 'ISO 8601 Date String (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS)' },
                  date_end: { type: 'STRING', description: 'ISO 8601 Date String (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS)' },
                  registration_deadline: { type: 'STRING', description: 'ISO 8601 Date String or null' },
                  source_url: { type: 'STRING' },
                  prize_or_incentive: { type: 'STRING', description: 'Prizes, grants, cash or benefits if any' },
                  tags: { type: 'ARRAY', items: { type: 'STRING' } },
                  ai_summary: { type: 'STRING', description: 'One-sentence summary (max 120 chars)' }
                },
                required: ['title', 'description', 'event_type', 'mode', 'date_start', 'date_end', 'tags', 'ai_summary']
              }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];

    const parsed = JSON.parse(text);
    const extractedEvents = parsed.events || [];

    return extractedEvents.map((e: any) => {
      const id = generateEventId(e.title, e.date_start);
      return {
        id,
        title: e.title,
        description: e.description || '',
        event_type: e.event_type,
        mode: e.mode,
        city: e.city || null,
        date_start: e.date_start,
        date_end: e.date_end,
        registration_deadline: e.registration_deadline || null,
        source_name: sourceName,
        source_url: e.source_url || defaultSourceUrl,
        prize_or_incentive: e.prize_or_incentive || null,
        tags: Array.isArray(e.tags) ? e.tags : [],
        ai_summary: e.ai_summary
      };
    });
  } catch (err: any) {
    console.error(`Gemini extraction failed for ${sourceName}:`, err.message || err);
    return [];
  }
}
