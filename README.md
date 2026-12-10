# AP & Global Event Finder PWA

## Review the project

**Review discovery from the event list.** Follow the local setup and open the PWA. Compare filters against the source links on event cards. The extraction path uses Gemini and the running application uses SQLite.

[Local setup](#getting-started) · [Source definitions](sources/) · [Application](src/)

An installable Progressive Web App (PWA) that aggregates, extracts, and allows fast client-side searching of offline technology/business events in Andhra Pradesh (AP) and global online competitions.

## Tech Stack
- **Framework**: Next.js 16 (App Router)
- **Database**: Node 22's native `DatabaseSync` (SQLite)
- **LLM Engine**: Gemini API (`gemini-2.5-flash` via `@google/genai`)
- **PWA Capabilities**: Service worker for offline shell + manifest configuration

---

## Getting Started

### 1. Installation
Install the project dependencies:
```bash
npm install
```

### 2. Environment Setup
Create a `.env.local` file in the root directory:
```env
# Required for event extraction and summaries
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Web search fallback keys (Serper or Tavily)
SERPER_API_KEY=your_serper_api_key_here
# OR
TAVILY_API_KEY=your_tavily_api_key_here

# Optional: Authorization secret for CRON refreshes
CRON_SECRET=your_secure_cron_secret
```

### 3. Run Locally
Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How it Works (The Pipeline)

When you trigger a refresh (by clicking **Sync Store** on the UI or sending a GET request to `/api/refresh`):
1. **Fetch**: The app queries all sources defined in `sources/ap-organizers.json` in parallel, fetching clean HTML pages and public Telegram channel updates.
2. **Extraction**: Raw page details are sent to Gemini to extract structured JSON data according to the schema (filtering out past events).
3. **Deduplication**: Events are matched by title similarity and starting dates (within a 2-day range).
4. **Storage**: Deduplicated events are saved in `events.db` (SQLite) using native database transactions. Past events are pruned.

---

## How to Customize Sources & Organizers

The sources list is stored in a JSON configuration at `sources/ap-organizers.json`. You can modify this without touching the pipeline code:

```json
{
  "organizers": [
    {
      "name": "Ratan Tata Innovation Hub (RTIH)",
      "url": "https://rtih.co.in",
      "type": "organizer",
      "region": "Andhra Pradesh"
    }
  ],
  "telegram_channels": [
    "ap_startups"
  ],
  "luma_pages": [
    "https://lu.ma/vizag-founders"
  ]
}
```

### Adding a New Curated Organizer
1. Open [ap-organizers.json](file:///C:/Users/ADMIN/.gemini/antigravity/scratch/event-discovery-app/sources/ap-organizers.json).
2. Append a new object to the `"organizers"` array:
   ```json
   {
     "name": "My New College Fest",
     "url": "https://mycollege.edu/fest",
     "type": "college",
     "region": "Vijayawada"
   }
   ```
3. Run the refresh pipeline. The HTML page will automatically be fetched, and events will be extracted by Gemini.

### Adding a New Telegram Channel
Public channels can be indexed without bot tokens:
1. Append the channel username to the `"telegram_channels"` array:
   ```json
   "telegram_channels": [
     "my_new_tg_channel"
   ]
   ```
2. The pipeline will automatically index `https://t.me/s/my_new_tg_channel` message previews.

### Adding a New Luma Calendar
1. Append the public Luma page URL to the `"luma_pages"` array:
   ```json
   "luma_pages": [
     "https://lu.ma/my-new-calendar"
   ]
   ```
