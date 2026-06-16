# BigQuery Release Notes Hub 🚀

A modern, fast, and beautifully designed web application built with **Python Flask** and vanilla **HTML5, CSS3, and JavaScript** that fetches, parses, and formats the Google Cloud BigQuery RSS/Atom release notes feed. 

It lists release updates in an interactive dashboard, lets you filter by update type (Features, Issues, Changes, Deprecations), search through titles or content in real-time, and draft customized tweets for any specific update with built-in Twitter/X character budget calculations.

---

## Features 🌟

1. **Live Feed Fetching & RSS Parsing**: Fetches the live BigQuery release notes Atom feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`) using a robust urllib client with user-agent spoofing, SSL bypass, and retry logic.
2. **Granular Update Extraction**: Instead of displaying dates as single massive text blocks, a custom backend regex engine breaks down each date's release notes into separate individual updates based on headings (e.g., *Feature*, *Issue*, *Changed*).
3. **Smart In-Memory Caching**: Implements a 5-minute memory cache in Flask to avoid redundant network requests and improve page load speeds.
4. **Forced Sync Control**: Provides a manual "Refresh" button that triggers a forced server-side feed fetch (bypassing the cache) with a loading spinner.
5. **Interactive Controls Panel**:
   - **Full-Text Search**: Real-time search matching plain text descriptions, tags, and dates.
   - **Type Filtering**: Filter updates by tag type (Feature, Issue, Changed, Deprecated, etc.).
   - **Custom Sorting**: Sort updates by Newest First or Oldest First.
   - **Active Filter Pills**: Visually track active filters and dismiss them instantly.
   - **Keyboard Shortcut**: Press `/` on the keyboard to immediately focus the search bar.
6. **X (Twitter) Share Composer**:
   - Select any individual update to tweet about it.
   - Launches a beautiful modal showing the original update text and a custom editable draft.
   - Pre-fills the draft with tags, date, summary, and source documentation link.
   - Calculates character limits dynamically, respecting X's standard 23-character budget for URLs.
   - Warns the user when near or exceeding the 280-character limit and prevents invalid posting.
   - Connects to X Web Intents to post pre-filled tweets in a secure popup without requiring API integration/developer keys.
7. **Premium Responsive Design**: 
   - Deep space dark theme with vibrant tag badge accents.
   - Card grid layout that reflows automatically across desktop, tablet, and mobile screens.
   - Smooth animation effects: slide-ins, pulse glows, spin animations, skeleton shimmers, and blur backdrops.
   - Built-in dynamic Toast Notification System to display visual actions (success, info, errors).

---

## Tech Stack 🛠️

- **Backend**: Python 3, Flask 3
- **Frontend**: Vanilla HTML5, CSS3 (Vanilla HSL grid/flex system), JavaScript (ES6+ async-fetch API)
- **Icons**: FontAwesome 6.4 (CDN)
- **Fonts**: Outfit (headers) & Inter (body text) via Google Fonts

---

## Project Structure 📁

```text
agy-cli-projects/
├── app.py                  # Main Flask application (routing, feed fetching, parsing)
├── requirements.txt        # Project package dependencies
├── README.md               # Documentation
├── templates/
│   └── index.html          # Dashboard HTML layout
└── static/
    ├── css/
    │   └── style.css       # Premium custom styling sheet
    └── js/
        └── app.js          # Interactive JavaScript client-side application
```

---

## How to Run Locally 💻

### Prerequisites
- Python 3.8 or higher installed on your system.

### Steps
1. **Navigate to the project directory**:
   ```bash
   cd "C:\Users\E Shireesha\agy-cli-projects"
   ```

2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Start the Flask server**:
   ```bash
   python app.py
   ```

4. **Open in browser**:
   Navigate to [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.

---

## Custom Layout Badging 🎨
Updates are automatically classified into color-coded cards based on Google's headings:
- <span style="color: #22c55e;">●</span> **Feature** (Green badge) - New functionality or additions.
- <span style="color: #ef4444;">●</span> **Issue / Breaking Change** (Red badge) - Alerts, limitations, or configurations.
- <span style="color: #3b82f6;">●</span> **Changed** (Blue badge) - Modifications to existing features.
- <span style="color: #a855f7;">●</span> **Other** (Purple badge) - Miscellaneous announcements.
