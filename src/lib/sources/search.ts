/* eslint-disable @typescript-eslint/no-explicit-any */
export interface SearchSourceData {
  query: string;
  content: string;
  source: string;
}

export async function fetchSearchFallback(): Promise<SearchSourceData[]> {
  const serperKey = process.env.SERPER_API_KEY;
  const tavilyKey = process.env.TAVILY_API_KEY;

  if (!serperKey && !tavilyKey) {
    console.warn('Neither SERPER_API_KEY nor TAVILY_API_KEY found. Scoped web search fallback is skipped.');
    return [];
  }

  const queries = [
    'site:instagram.com "hackathon" "Andhra Pradesh"',
    'site:linkedin.com/posts "hackathon" "Vijayawada" OR "Visakhapatnam"',
    '"ideathon" "Andhra Pradesh" 2026',
    '"startup meetup" "Vijayawada" OR "Visakhapatnam" OR "Tirupati"',
    'AP innovation hackathon OR meetup'
  ];

  const results: SearchSourceData[] = [];

  for (const q of queries) {
    try {
      console.log(`Executing web search fallback for: ${q}`);
      let content = '';
      
      if (serperKey) {
        // Use Serper
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q, num: 10 }),
        });

        if (res.ok) {
          const data = (await res.json()) as any;
          const organic = data.organic || [];
          content = organic
            .map((item: any) => `Title: ${item.title}\nLink: ${item.link}\nSnippet: ${item.snippet}\n---`)
            .join('\n');
        } else {
          console.error(`Serper search failed for query "${q}": HTTP ${res.status}`);
        }
      } else if (tavilyKey) {
        // Use Tavily
        const res = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            api_key: tavilyKey,
            query: q,
            max_results: 10,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as any;
          const searchResults = data.results || [];
          content = searchResults
            .map((item: any) => `Title: ${item.title}\nLink: ${item.url}\nSnippet: ${item.content}\n---`)
            .join('\n');
        } else {
          console.error(`Tavily search failed for query "${q}": HTTP ${res.status}`);
        }
      }

      if (content) {
        results.push({
          query: q,
          content,
          source: serperKey ? 'Serper' : 'Tavily'
        });
      }
    } catch (err: any) {
      console.error(`Search error for query "${q}":`, err.message || err);
    }
  }

  return results;
}
