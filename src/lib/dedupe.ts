import { EventRecord } from './db';

// Unicode letters, marks and numbers preserve Indic writing systems.
const nonWord = new RegExp('[^\\p{L}\\p{M}\\p{N}]+', 'gu');

function normalizeTitle(title: string): string {
  return title
    .normalize('NFC')
    .toLowerCase()
    .replace(/\bap\b/g, 'andhra pradesh')
    .replace(nonWord, '')
    .trim();
}

function getWordSet(title: string): Set<string> {
  const words = title
    .normalize('NFC')
    .toLowerCase()
    .replace(/\bap\b/g, 'andhra pradesh')
    .replace(nonWord, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && w !== 'and' && w !== 'the' && w !== 'for' && w !== 'our');
  return new Set(words);
}

function wordSimilarity(title1: string, title2: string): number {
  const set1 = getWordSet(title1);
  const set2 = getWordSet(title2);
  if (set1.size === 0 || set2.size === 0) return 0;
  
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  return intersection.size / union.size;
}

function datesAreClose(dateStr1: string, dateStr2: string, maxDaysDiff = 2): boolean {
  try {
    const d1 = new Date(dateStr1).getTime();
    const d2 = new Date(dateStr2).getTime();
    if (isNaN(d1) || isNaN(d2)) return false;
    const diffMs = Math.abs(d1 - d2);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    return diffDays <= maxDaysDiff;
  } catch {
    return false;
  }
}

export function deduplicateEvents(events: EventRecord[]): EventRecord[] {
  const deduped: EventRecord[] = [];

  for (const event of events) {
    const isDuplicate = deduped.some((existing) => {
      const norm1 = normalizeTitle(event.title);
      const norm2 = normalizeTitle(existing.title);
      const titleMatch = (norm1.length > 0 && norm1 === norm2) || wordSimilarity(event.title, existing.title) >= 0.6;
      const dateMatch = datesAreClose(event.date_start, existing.date_start, 2);
      return titleMatch && dateMatch;
    });

    if (!isDuplicate) {
      deduped.push(event);
    } else {
      console.log(`Deduplicated duplicate event: "${event.title}" from ${event.source_name}`);
    }
  }

  return deduped;
}
