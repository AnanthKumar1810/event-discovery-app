/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';
import { fetchHtml, cleanHtml } from './utils';

export interface TelegramSourceData {
  channel: string;
  url: string;
  content: string;
}

export async function fetchTelegramChannels(): Promise<TelegramSourceData[]> {
  const configPath = path.join(process.cwd(), 'sources', 'ap-organizers.json');
  if (!fs.existsSync(configPath)) {
    console.warn(`Curated organizers config not found for telegram channels`);
    return [];
  }

  let config: any;
  try {
    const fileContents = fs.readFileSync(configPath, 'utf8');
    config = JSON.parse(fileContents);
  } catch (err) {
    console.error('Failed to parse ap-organizers.json for telegram channels:', err);
    return [];
  }

  const channels = config.telegram_channels || [];
  const results: TelegramSourceData[] = [];

  const fetchPromises = channels.map(async (channel: string) => {
    const url = `https://t.me/s/${channel}`;
    try {
      console.log(`Fetching public Telegram channel web preview: ${channel} (${url})`);
      const rawHtml = await fetchHtml(url);
      const cleaned = cleanHtml(rawHtml);
      return {
        channel,
        url,
        content: cleaned
      };
    } catch (err: any) {
      console.error(`Failed to fetch public Telegram channel ${channel}:`, err.message || err);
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
