/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';
import { fetchHtml, cleanHtml } from './utils';

export interface LumaSourceData {
  url: string;
  content: string;
}

export async function fetchLumaPages(): Promise<LumaSourceData[]> {
  const configPath = path.join(process.cwd(), 'sources', 'ap-organizers.json');
  if (!fs.existsSync(configPath)) {
    console.warn(`Curated organizers config not found for Luma pages`);
    return [];
  }

  let config: any;
  try {
    const fileContents = fs.readFileSync(configPath, 'utf8');
    config = JSON.parse(fileContents);
  } catch (err) {
    console.error('Failed to parse ap-organizers.json for Luma pages:', err);
    return [];
  }

  const lumaPages = config.luma_pages || [];
  const results: LumaSourceData[] = [];

  const fetchPromises = lumaPages.map(async (url: string) => {
    try {
      console.log(`Fetching Luma public page: ${url}`);
      const rawHtml = await fetchHtml(url);
      const cleaned = cleanHtml(rawHtml);
      return {
        url,
        content: cleaned
      };
    } catch (err: any) {
      console.error(`Failed to fetch Luma page ${url}:`, err.message || err);
      return null;
    }
  });

  const settled = await Promise.allSettled(fetchPromises);
  for (const item of settled) {
    if (item.status === 'fulfilled' && item.value) {
      results.push(item.value);
    }
  }

  return results;
}
