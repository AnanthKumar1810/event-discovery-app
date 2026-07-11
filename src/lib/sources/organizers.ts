/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';
import { fetchHtml, cleanHtml } from './utils';

export interface OrganizerSourceData {
  name: string;
  url: string;
  content: string;
  region: string;
}

export async function fetchOrganizers(): Promise<OrganizerSourceData[]> {
  const configPath = path.join(process.cwd(), 'sources', 'ap-organizers.json');
  if (!fs.existsSync(configPath)) {
    console.warn(`Curated organizers config not found at ${configPath}`);
    return [];
  }

  let config: any;
  try {
    const fileContents = fs.readFileSync(configPath, 'utf8');
    config = JSON.parse(fileContents);
  } catch (err) {
    console.error('Failed to parse ap-organizers.json:', err);
    return [];
  }

  const organizers = config.organizers || [];
  const results: OrganizerSourceData[] = [];

  const fetchPromises = organizers.map(async (org: any) => {
    try {
      console.log(`Fetching curated organizer: ${org.name} (${org.url})`);
      const rawHtml = await fetchHtml(org.url);
      const cleaned = cleanHtml(rawHtml);
      return {
        name: org.name,
        url: org.url,
        content: cleaned,
        region: org.region || 'Andhra Pradesh'
      };
    } catch (err: any) {
      console.error(`Failed to fetch ${org.name} (${org.url}):`, err.message || err);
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
