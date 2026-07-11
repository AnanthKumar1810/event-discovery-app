/* eslint-disable @typescript-eslint/no-explicit-any */
import { fetchHtml, cleanHtml } from './utils';

export interface CompetitionSourceData {
  platform: string;
  url: string;
  content: string;
}

export async function fetchCompetitions(): Promise<CompetitionSourceData[]> {
  const platforms = [
    { name: 'Devpost', url: 'https://devpost.com/hackathons' },
    { name: 'Devfolio', url: 'https://devfolio.co/hackathons' },
    { name: 'MLH', url: 'https://mlh.io/events' },
    { name: 'Unstop', url: 'https://unstop.com/hackathons' }
  ];

  const results: CompetitionSourceData[] = [];

  const fetchPromises = platforms.map(async (platform) => {
    try {
      console.log(`Fetching global online platform: ${platform.name} (${platform.url})`);
      const rawHtml = await fetchHtml(platform.url);
      const cleaned = cleanHtml(rawHtml);
      return {
        platform: platform.name,
        url: platform.url,
        content: cleaned
      };
    } catch (err: any) {
      console.error(`Failed to fetch online platform ${platform.name}:`, err.message || err);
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
