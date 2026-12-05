# SmartDay: a personal AI agent task manager

A small web app that helps you run your day across four areas:

| Area | What it does |
|---|---|
| **Tasks** | Dashboard of work and personal tasks with priority, time estimates and filters. Suggests tasks from your routines. |
| **AI Memory** | Chat sidebar that logs what you tell it ("I went for a run at 7am"), learns routines from tasks you finish on several days, and shows everything it remembers. |
| **Email & Calendar** | Inbox plus a day-by-day schedule. The AI drafts replies to business emails, spots meeting requests, and books meetings into free slots. |
| **Health** | Daily check-in for sleep, energy and workouts, with a 7-day chart. The **balance banner** shrinks or grows your daily capacity based on your health and warns you when you're overloaded. |

No packages to install, no build step. It's plain HTML, CSS and JavaScript plus a tiny Node server.

---

## Quick start

You need **Node.js 18 or newer** (https://nodejs.org).

```bash
cd smart-day
node server.js
```

Then open **http://localhost:3000**.

The app starts with demo data so you can try everything right away. Click **Reset demo data** (bottom left) at any time.

> You can also double-click `public/index.html` to open it without the server. Everything works except the Claude AI mode.

---

## Turn on real AI (optional)

Out of the box the agent uses a **local brain**: simple rules that understand commands like these:

- `add task call Priya urgent`
- `I slept 6 hours and energy is 2`
- `I went for a 30 min run`
- `draft reply to Rahul`
- `book a meeting with Priya Thursday at 4pm`
- `plan my day` / `suggest tasks from my routines`
- `done review pitch`
- `I prefer meetings after 2pm` (saved to memory)

For full natural conversation, connect Claude:

1. Get an API key at https://console.anthropic.com
2. Copy `.env.example` to `.env` and paste your key:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```
3. Restart with `node server.js`. The badge at the bottom left changes to **AI: Claude ●**.

How it works: on every chat message the browser sends a **snapshot** of your day (tasks, routines, memory, inbox, calendar, health) to `server.js`. The server forwards it to Claude, and Claude replies with text plus a list of **actions** (`add_task`, `add_event`, `draft_reply`, `log_health`, …) that the app carries out. Your API key stays on the server and never reaches the browser.

---

## Project structure

```
smart-day/
├── server.js          # Serves the app and forwards chat to Claude (no dependencies)
├── .env.example       # Where your API key goes
├── package.json
└── public/
    ├── index.html     # Layout: nav · main views · AI chat sidebar
    ├── styles.css     # All styling
    ├── store.js       # Data layer: tasks, memory, emails, events, health (saved in localStorage)
    ├── brain.js       # Intelligence: routine learning, health/workload balance, local agent, Claude call
    └── app.js         # UI: renders each view and handles clicks and forms
```

**Suggested reading order for learning:** `store.js` → `brain.js` → `app.js` → `server.js`.

### The "smart" parts, in plain words
- **Routine learning** (`Brain.learnRoutines`): any task you complete on 2 or more different days becomes a routine, along with the hour you usually do it.
- **Health balance** (`Brain.dayBalance`): starts from 6 focused hours, cuts it after short sleep or low energy, raises it on good days, then compares it with your task estimates plus meeting time.
- **Free-slot finder** (`Brain.findFreeSlot`): looks for the first open 30-minute slot between 2pm and 6pm.

---

## Ideas to build next
1. **Real Gmail and Google Calendar**: replace the demo inbox and events in `store.js` with Google APIs (OAuth).
2. **A database**: move from localStorage to SQLite or Supabase so your data syncs across devices.
3. **Recurring tasks**: let a learned routine add itself every morning automatically.
4. **Morning briefing**: have the agent post a plan to the chat when you open the app.
5. **Wearables**: import sleep and steps from Apple Health or Google Fit instead of typing them in.

Your data stays in your browser (localStorage). Nothing leaves your machine unless you turn on Claude.
