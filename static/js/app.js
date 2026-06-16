/**
 * BigQuery Release Notes Hub - Main JavaScript File
 * Handles: API fetching, UI rendering, client-side filtering/sorting,
 * X/Twitter modal drafting/validation, and toast notifications.
 */

document.addEventListener('DOMContentLoaded', () => {
    // State management
    let state = {
        allUpdates: [], // Flattened list of individual updates: { date, link, type, content_html, plain_text }
        filteredUpdates: [],
        isLoading: false,
        lastFetched: null,
        activeFilters: {
            search: '',
            type: 'all',
            sort: 'newest'
        },
        selectedUpdateForTweet: null
    };

    // DOM Elements
    const elements = {
        notesContainer: document.getElementById('notes-container'),
        searchInput: document.getElementById('search-input'),
        clearSearchBtn: document.getElementById('clear-search-btn'),
        typeFilter: document.getElementById('type-filter'),
        sortOrder: document.getElementById('sort-order'),
        refreshBtn: document.getElementById('refresh-btn'),
        refreshIcon: document.getElementById('refresh-icon'),
        syncTimeText: document.getElementById('sync-time-text'),
        statsBar: document.getElementById('stats-bar'),
        resultsCountText: document.getElementById('results-count-text'),
        activeFiltersList: document.getElementById('active-filters-list'),
        emptyState: document.getElementById('empty-state'),
        resetFiltersBtn: document.getElementById('reset-filters-btn'),
        
        // Modal elements
        tweetModal: document.getElementById('tweet-modal'),
        closeModalBtn: document.getElementById('close-modal-btn'),
        cancelTweetBtn: document.getElementById('cancel-tweet-btn'),
        submitTweetBtn: document.getElementById('submit-tweet-btn'),
        tweetTextarea: document.getElementById('tweet-textarea'),
        charCounter: document.getElementById('char-counter'),
        modalUpdateDate: document.getElementById('modal-update-date'),
        modalUpdateBadge: document.getElementById('modal-update-badge'),
        modalUpdateText: document.getElementById('modal-update-text'),
        
        // Toast Container
        toastContainer: document.getElementById('toast-container')
    };

    // Initialize application
    init();

    function init() {
        // Fetch initial release notes
        fetchReleaseNotes();

        // Event Listeners
        elements.refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
        elements.searchInput.addEventListener('input', handleSearchInput);
        elements.clearSearchBtn.addEventListener('click', clearSearch);
        elements.typeFilter.addEventListener('change', handleTypeFilter);
        elements.sortOrder.addEventListener('change', handleSortOrder);
        elements.resetFiltersBtn.addEventListener('click', resetFilters);
        
        // Modal Event Listeners
        elements.closeModalBtn.addEventListener('click', closeTweetModal);
        elements.cancelTweetBtn.addEventListener('click', closeTweetModal);
        elements.submitTweetBtn.addEventListener('click', submitTweetToTwitter);
        elements.tweetTextarea.addEventListener('input', handleTweetTextareaInput);
        
        // Close modal on clicking backdrop
        elements.tweetModal.addEventListener('click', (e) => {
            if (e.target === elements.tweetModal) {
                closeTweetModal();
            }
        });

        // Keyboard Shortcut: '/' to focus search
        document.addEventListener('keydown', (e) => {
            // Focus search input when pressing '/' (unless typing in input/textarea)
            if (e.key === '/' && document.activeElement !== elements.searchInput && 
                document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
                e.preventDefault();
                elements.searchInput.focus();
                elements.searchInput.select();
            }
            // Close modal with Escape key
            if (e.key === 'Escape' && elements.tweetModal.classList.contains('show')) {
                closeTweetModal();
            }
        });
    }

    /* ==========================================================================
       API OPERATIONS (FETCH DATA)
       ========================================================================== */
    async function fetchReleaseNotes(forceRefresh = false) {
        if (state.isLoading) return;
        
        setLoadingState(true);
        showToast('info', forceRefresh ? 'Refetching latest release notes...' : 'Loading release notes...');
        
        try {
            const url = `/api/notes${forceRefresh ? '?force_refresh=true' : ''}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`Server returned HTTP ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.status === 'success') {
                // Flatten the nested data: Dates containing updates list
                state.allUpdates = [];
                
                result.data.forEach(day => {
                    day.updates.forEach(update => {
                        state.allUpdates.push({
                            date: day.date,
                            link: day.link,
                            type: update.type,
                            content_html: update.content_html,
                            plain_text: update.plain_text
                        });
                    });
                });
                
                state.lastFetched = new Date(result.fetched_at);
                updateSyncTimeText(result.cached);
                
                // Reset search and filters, or re-apply current filters
                applyFiltersAndRender();
                
                showToast('success', forceRefresh ? 'Feed refreshed successfully!' : 'Release notes loaded.');
            } else {
                throw new Error(result.message || 'Unknown server error');
            }
        } catch (error) {
            console.error('Fetch error:', error);
            showToast('error', `Failed to load release notes: ${error.message}`);
            // If we have previous updates, keep showing them, else empty state
            if (state.allUpdates.length === 0) {
                renderEmptyState();
            }
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(loading) {
        state.isLoading = loading;
        if (loading) {
            elements.refreshIcon.classList.add('spinning');
            elements.refreshBtn.disabled = true;
            renderSkeletons();
        } else {
            elements.refreshIcon.classList.remove('spinning');
            elements.refreshBtn.disabled = false;
        }
    }

    function updateSyncTimeText(wasCached) {
        if (!state.lastFetched) {
            elements.syncTimeText.textContent = "Never updated";
            return;
        }
        const timeStr = state.lastFetched.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        elements.syncTimeText.textContent = `${wasCached ? 'Cached' : 'Synced'} at ${timeStr}`;
    }

    /* ==========================================================================
       RENDER STUFF (CARDS & UI STATES)
       ========================================================================== */
    function renderSkeletons() {
        elements.notesContainer.innerHTML = '';
        for (let i = 0; i < 6; i++) {
            const skeleton = document.createElement('div');
            skeleton.className = 'skeleton-card';
            elements.notesContainer.appendChild(skeleton);
        }
        elements.emptyState.style.display = 'none';
        elements.statsBar.style.display = 'none';
    }

    function renderUpdates(updates) {
        elements.notesContainer.innerHTML = '';
        elements.emptyState.style.display = 'none';
        
        if (updates.length === 0) {
            renderEmptyState();
            return;
        }

        // Render card for each update
        updates.forEach((update, index) => {
            const typeLower = update.type.toLowerCase();
            let badgeClass = 'badge-other';
            let cardClass = 'card-other';
            
            if (typeLower.includes('feature')) {
                badgeClass = 'badge-feature';
                cardClass = 'card-feature';
            } else if (typeLower.includes('issue') || typeLower.includes('breaking')) {
                badgeClass = 'badge-issue';
                cardClass = 'card-issue';
            } else if (typeLower.includes('change')) {
                badgeClass = 'badge-changed';
                cardClass = 'card-changed';
            }

            const card = document.createElement('article');
            card.className = `note-card ${cardClass}`;
            // Slide-in animation delayed slightly per card for standard stagger
            card.style.animation = `slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(index * 0.05, 0.5)}s both`;

            card.innerHTML = `
                <div class="card-header">
                    <span class="card-date" aria-label="Release Date">
                        <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                        <span>${update.date}</span>
                    </span>
                    <span class="type-badge ${badgeClass}">${update.type}</span>
                </div>
                <div class="card-body">
                    ${update.content_html}
                </div>
                <div class="card-footer">
                    <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="footer-link" aria-label="View source documentation for ${update.date}">
                        <span>Source Docs</span>
                        <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </a>
                    <button class="tweet-btn" aria-label="Tweet this update">
                        <i class="fa-brands fa-x-twitter" aria-hidden="true"></i>
                        <span>Tweet Update</span>
                    </button>
                </div>
            `;

            // Attach Tweet Button Click Event
            const tweetBtn = card.querySelector('.tweet-btn');
            tweetBtn.addEventListener('click', () => openTweetModal(update));

            elements.notesContainer.appendChild(card);
        });

        // Update stats bar
        elements.resultsCountText.textContent = `Showing ${updates.length} update${updates.length === 1 ? '' : 's'}`;
        renderFilterPills();
        elements.statsBar.style.display = 'flex';
    }

    function renderEmptyState() {
        elements.notesContainer.innerHTML = '';
        elements.emptyState.style.display = 'block';
        elements.statsBar.style.display = 'none';
    }

    function renderFilterPills() {
        elements.activeFiltersList.innerHTML = '';
        
        const { search, type } = state.activeFilters;
        
        if (search) {
            createPill(`Search: "${search}"`, () => {
                elements.searchInput.value = '';
                handleSearchInput();
            });
        }
        
        if (type !== 'all') {
            createPill(`Type: ${type.charAt(0).toUpperCase() + type.slice(1)}`, () => {
                elements.typeFilter.value = 'all';
                handleTypeFilter();
            });
        }
    }

    function createPill(text, onRemove) {
        const pill = document.createElement('span');
        pill.className = 'filter-pill';
        pill.innerHTML = `
            <span>${text}</span>
            <i class="fa-solid fa-xmark" role="button" aria-label="Remove filter"></i>
        `;
        pill.querySelector('i').addEventListener('click', onRemove);
        elements.activeFiltersList.appendChild(pill);
    }

    /* ==========================================================================
       FILTER & SORT LOGIC
       ========================================================================== */
    function applyFiltersAndRender() {
        let results = [...state.allUpdates];
        const { search, type, sort } = state.activeFilters;
        
        // 1. Text Search Filter
        if (search) {
            const query = search.toLowerCase();
            results = results.filter(update => 
                update.plain_text.toLowerCase().includes(query) || 
                update.type.toLowerCase().includes(query) || 
                update.date.toLowerCase().includes(query)
            );
        }
        
        // 2. Type Filter
        if (type !== 'all') {
            results = results.filter(update => {
                const uType = update.type.toLowerCase();
                if (type === 'feature') return uType.includes('feature');
                if (type === 'issue') return uType.includes('issue') || uType.includes('breaking');
                if (type === 'changed') return uType.includes('change');
                if (type === 'other') return !uType.includes('feature') && !uType.includes('issue') && !uType.includes('breaking') && !uType.includes('change');
                return true;
            });
        }
        
        // 3. Sort Order
        results.sort((a, b) => {
            // Parse dates. Since format is "June 15, 2026", we can parse easily in JS.
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);
            
            // Fallback to basic string comparison if Date.parse fails
            const timeA = isNaN(dateA.getTime()) ? a.date : dateA.getTime();
            const timeB = isNaN(dateB.getTime()) ? b.date : dateB.getTime();
            
            if (sort === 'newest') {
                return timeB > timeA ? 1 : -1;
            } else {
                return timeA > timeB ? 1 : -1;
            }
        });
        
        state.filteredUpdates = results;
        renderUpdates(results);
    }

    function handleSearchInput() {
        const value = elements.searchInput.value.trim();
        state.activeFilters.search = value;
        elements.clearSearchBtn.style.display = value ? 'flex' : 'none';
        applyFiltersAndRender();
    }

    function clearSearch() {
        elements.searchInput.value = '';
        state.activeFilters.search = '';
        elements.clearSearchBtn.style.display = 'none';
        elements.searchInput.focus();
        applyFiltersAndRender();
    }

    function handleTypeFilter() {
        state.activeFilters.type = elements.typeFilter.value;
        applyFiltersAndRender();
    }

    function handleSortOrder() {
        state.activeFilters.sort = elements.sortOrder.value;
        applyFiltersAndRender();
    }

    function resetFilters() {
        elements.searchInput.value = '';
        elements.clearSearchBtn.style.display = 'none';
        elements.typeFilter.value = 'all';
        elements.sortOrder.value = 'newest';
        
        state.activeFilters = {
            search: '',
            type: 'all',
            sort: 'newest'
        };
        
        applyFiltersAndRender();
        showToast('info', 'Filters reset to default.');
    }

    /* ==========================================================================
       TWEET SHARING & MODAL FLOW
       ========================================================================== */
    function openTweetModal(update) {
        state.selectedUpdateForTweet = update;
        
        // Set update preview inside modal
        elements.modalUpdateDate.innerHTML = `<i class="fa-regular fa-calendar"></i> ${update.date}`;
        elements.modalUpdateText.textContent = update.plain_text;
        
        // Setup type badge style
        elements.modalUpdateBadge.textContent = update.type;
        elements.modalUpdateBadge.className = 'type-badge';
        const typeLower = update.type.toLowerCase();
        if (typeLower.includes('feature')) elements.modalUpdateBadge.classList.add('badge-feature');
        else if (typeLower.includes('issue') || typeLower.includes('breaking')) elements.modalUpdateBadge.classList.add('badge-issue');
        else if (typeLower.includes('change')) elements.modalUpdateBadge.classList.add('badge-changed');
        else elements.modalUpdateBadge.classList.add('badge-other');

        // Formulate pre-filled tweet text
        const tweetText = draftTweetText(update);
        elements.tweetTextarea.value = tweetText;
        
        // Trigger validation / character counting
        updateCharCounter();
        
        // Show modal
        elements.tweetModal.classList.add('show');
        elements.tweetModal.setAttribute('aria-hidden', 'false');
        
        // Focus textarea
        setTimeout(() => {
            elements.tweetTextarea.focus();
            elements.tweetTextarea.setSelectionRange(0, 0); // Put cursor at start
        }, 100);
    }

    function closeTweetModal() {
        elements.tweetModal.classList.remove('show');
        elements.tweetModal.setAttribute('aria-hidden', 'true');
        state.selectedUpdateForTweet = null;
    }

    /**
     * Pre-drafts a tweet using structured info and handles character budgeting.
     * Base design:
     * 🚀 BigQuery Update ([Date])
     * 🔹 [Type]: [Text truncated if needed]
     * Details: [Link]
     */
    function draftTweetText(update) {
        const emoji = update.type.toLowerCase().includes('feature') ? '🚀' :
                      update.type.toLowerCase().includes('issue') ? '⚠️' :
                      update.type.toLowerCase().includes('change') ? '🔹' : '📢';
                      
        const header = `${emoji} BigQuery Update (${update.date})\n\n`;
        const footer = `\n\nDocs: ${update.link}`;
        
        // Base lengths (X/Twitter counts URLs as 23 characters regardless of actual length)
        // We will simulate Twitter's URL character count of 23.
        const twitterUrlLength = 23;
        
        // Calculate the budget for the text description
        // 280 - (header length) - (footer length without url + 23)
        const footerTextWithoutUrl = `\n\nDocs: `;
        
        const occupiedChars = header.length + footerTextWithoutUrl.length + twitterUrlLength;
        const textBudget = 280 - occupiedChars;
        
        let processedText = update.plain_text;
        
        // Truncate text description if it exceeds its budget
        if (processedText.length > textBudget) {
            processedText = processedText.substring(0, textBudget - 3) + '...';
        }
        
        return `${header}${processedText}${footer}`;
    }

    function handleTweetTextareaInput() {
        updateCharCounter();
    }

    function updateCharCounter() {
        const text = elements.tweetTextarea.value;
        
        // Twitter calculates any URL in a tweet as exactly 23 characters.
        // Let's find URLs in the user's text and adjust the character count calculation.
        const urlRegex = /https?:\/\/[^\s]+/g;
        const urls = text.match(urlRegex) || [];
        
        let calculatedLength = text.length;
        urls.forEach(url => {
            calculatedLength = calculatedLength - url.length + 23;
        });

        const remaining = 280 - calculatedLength;
        
        elements.charCounter.textContent = remaining;
        
        // Style character counter based on proximity to limit
        elements.charCounter.className = 'char-counter';
        if (remaining < 0) {
            elements.charCounter.classList.add('danger');
            elements.submitTweetBtn.disabled = true;
        } else {
            elements.submitTweetBtn.disabled = false;
            if (remaining <= 20) {
                elements.charCounter.classList.add('warning');
            }
        }
    }

    function submitTweetToTwitter() {
        const tweetText = elements.tweetTextarea.value.trim();
        if (!tweetText) return;
        
        // Generate X/Twitter web intent URL
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        
        // Open X sharing dialog
        window.open(twitterIntentUrl, '_blank', 'width=550,height=420,menubar=no,toolbar=no');
        
        // Close modal and show success feedback
        closeTweetModal();
        showToast('success', 'Opening X (Twitter) share dialog...');
    }

    /* ==========================================================================
       TOAST NOTIFICATION ENGINE
       ========================================================================== */
    function showToast(type, message) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = 'fa-circle-info';
        if (type === 'success') icon = 'fa-circle-check';
        if (type === 'error') icon = 'fa-circle-xmark';
        
        toast.innerHTML = `
            <div class="toast-body">
                <i class="fa-solid ${icon}"></i>
                <span class="toast-message">${message}</span>
            </div>
            <button class="toast-close" aria-label="Dismiss notification">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;
        
        // Close button click listener
        toast.querySelector('.toast-close').addEventListener('click', () => {
            dismissToast(toast);
        });
        
        elements.toastContainer.appendChild(toast);
        
        // Auto dismiss after 4.5 seconds
        setTimeout(() => {
            dismissToast(toast);
        }, 4500);
    }

    function dismissToast(toast) {
        if (!toast.parentNode) return;
        
        toast.style.transform = 'translateY(10px)';
        toast.style.opacity = '0';
        
        setTimeout(() => {
            if (toast.parentNode) {
                elements.toastContainer.removeChild(toast);
            }
        }, 2500);
    }
});
