export function cleanHtml(html: string): string {
  // Extract state payload from hydration scripts (like Next.js __NEXT_DATA__) before stripping
  let stateJson = '';
  const nextDataMatch = html.match(/<script\s+id="__NEXT_DATA__"\s+type="application\/json">([\s\S]*?)<\/script>/i);
  if (nextDataMatch && nextDataMatch[1]) {
    stateJson = `\nNEXT_DATA_STATE: ${nextDataMatch[1].trim()}`;
  }

  // Strip heavy visual and structural code to keep semantic text and links
  let cleaned = html
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '');

  // Compress spacing
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // Append extracted state data
  if (stateJson) {
    cleaned += stateJson;
  }

  // Truncate if exceptionally long to protect context token limits
  if (cleaned.length > 65000) {
    cleaned = cleaned.substring(0, 65000);
  }

  return cleaned;
}

export async function fetchHtml(url: string, timeoutMs = 12000): Promise<string> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      }
    });

    if (!res.ok) {
      throw new Error(`HTTP status ${res.status}`);
    }

    const text = await res.text();
    return text;
  } finally {
    clearTimeout(id);
  }
}
