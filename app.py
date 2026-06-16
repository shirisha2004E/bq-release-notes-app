from flask import Flask, jsonify, render_template, request
import urllib.request
import ssl
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION_SECS = 300  # 5 minutes

# In-memory cache
_cache = {
    "data": None,
    "last_fetched": None
}

def clean_plain_text(html_content):
    """Converts HTML to clean plain text for tweets, removing HTML tags and normalizing whitespace."""
    # Replace block level tags with spaces
    text = re.sub(r'</?(p|div|h3|h4|li|ul|ol|br)[^>]*>', ' ', html_content)
    # Remove all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Replace HTML entities
    text = text.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&#39;', "'")
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def fetch_and_parse_feed(force_refresh=False):
    """Fetches the RSS feed, parses it, and returns the list of updates."""
    global _cache
    
    now = datetime.now(timezone.utc)
    
    # Return cache if available and not expired (and not forced refresh)
    if not force_refresh and _cache["data"] and _cache["last_fetched"]:
        elapsed = (now - _cache["last_fetched"]).total_seconds()
        if elapsed < CACHE_DURATION_SECS:
            return _cache["data"], True
            
    # Fetch feed
    req = urllib.request.Request(
        FEED_URL, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityBigQueryNotes/1.0'}
    )
    context = ssl._create_unverified_context()
    
    # Try fetching (with a short retry loop)
    xml_data = None
    last_err = None
    for attempt in range(1, 4):
        try:
            with urllib.request.urlopen(req, context=context, timeout=10) as response:
                xml_data = response.read()
            break
        except Exception as e:
            last_err = e
            # Small delay before retry
            import time
            time.sleep(1.0)
            
    if not xml_data:
        # Fallback to cache if we failed to fetch but have cached data
        if _cache["data"]:
            return _cache["data"], True
        raise Exception(f"Failed to fetch feed: {last_err}")
        
    # Parse XML
    try:
        root = ET.fromstring(xml_data)
    except Exception as e:
        raise Exception(f"Failed to parse XML: {e}")
        
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('atom:entry', ns)
    
    parsed_data = []
    
    for entry in entries:
        title_elem = entry.find('atom:title', ns)
        date_str = title_elem.text.strip() if title_elem is not None else "Unknown Date"
        
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href', '').strip() if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Parse updates inside HTML content
        # Matches <h3>Type</h3> followed by content up to the next <h3> or end of string
        matches = re.finditer(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', content_html, re.DOTALL | re.IGNORECASE)
        
        day_updates = []
        for match in matches:
            u_type = match.group(1).strip()
            u_html = match.group(2).strip()
            u_plain = clean_plain_text(u_html)
            
            day_updates.append({
                "type": u_type,
                "content_html": u_html,
                "plain_text": u_plain
            })
            
        # If no <h3> was matched, treat the whole content as one update
        if not day_updates and content_html.strip():
            u_plain = clean_plain_text(content_html)
            day_updates.append({
                "type": "Update",
                "content_html": content_html.strip(),
                "plain_text": u_plain
            })
            
        parsed_data.append({
            "date": date_str,
            "link": link,
            "updates": day_updates
        })
        
    # Update cache
    _cache["data"] = parsed_data
    _cache["last_fetched"] = now
    
    return parsed_data, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    try:
        data, was_cached = fetch_and_parse_feed(force_refresh)
        return jsonify({
            "status": "success",
            "cached": was_cached,
            "count": len(data),
            "data": data,
            "fetched_at": datetime.now(timezone.utc).isoformat()
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
