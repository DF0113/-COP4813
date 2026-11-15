/**
 * COP4813 Web Systems - Assignment 12: Content Management Systems (CMS) Review
 * Student: Dakota Freed
 * 
 * Client-Side JavaScript Logic:
 *  - Asynchronously loads external CMS data from cms_data.json via fetch API
 *  - Dynamically constructs responsive comparison table using pure DOM manipulation
 *  - Provides live multi-attribute search filtering
 *  - Implements category pill filtering
 *  - Supports clickable column sorting (System, Category)
 *  - Provides detailed modal inspection view for each CMS
 *  - Renders raw JSON inspection panel with copy-to-clipboard functionality
 *  - Accessible keyboard navigation (Escape dismiss, ARIA attributes)
 */

(function () {
    'use strict';

    // Application State
    let cmsData = [];
    let activeFilterCategory = 'all';
    let searchQuery = '';
    let sortColumn = 'system';
    let sortDirection = 'asc'; // 'asc' or 'desc'

    // DOM Elements Cache
    let tableBodyEl;
    let searchInputEl;
    let clearSearchBtnEl;
    let categoryFiltersEl;
    let resultCountEl;
    let loadingStateEl;
    let errorStateEl;
    let tableContainerEl;
    let jsonViewerModalEl;
    let jsonViewerContentEl;
    let detailModalEl;
    let detailModalBodyEl;

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCmsApp);
    } else {
        initCmsApp();
    }

    /**
     * Main application entry point
     */
    function initCmsApp() {
        cacheElements();
        attachEventListeners();
        loadCmsData();
    }

    /**
     * Cache frequently accessed DOM nodes
     */
    function cacheElements() {
        tableBodyEl = document.getElementById('cms-table-body');
        searchInputEl = document.getElementById('cms-search-input');
        clearSearchBtnEl = document.getElementById('clear-search-btn');
        categoryFiltersEl = document.getElementById('category-filter-group');
        resultCountEl = document.getElementById('cms-result-count');
        loadingStateEl = document.getElementById('cms-loading-state');
        errorStateEl = document.getElementById('cms-error-state');
        tableContainerEl = document.getElementById('cms-table-container');
        jsonViewerModalEl = document.getElementById('json-viewer-modal');
        jsonViewerContentEl = document.getElementById('json-viewer-code');
        detailModalEl = document.getElementById('cms-detail-modal');
        detailModalBodyEl = document.getElementById('cms-detail-modal-body');
    }

    /**
     * Attach UI event handlers
     */
    function attachEventListeners() {
        // Search Input with real-time filtering
        if (searchInputEl) {
            searchInputEl.addEventListener('input', function (e) {
                searchQuery = e.target.value.trim().toLowerCase();
                if (clearSearchBtnEl) {
                    clearSearchBtnEl.style.display = searchQuery.length > 0 ? 'inline-block' : 'none';
                }
                renderTable();
            });
        }

        // Clear Search Button
        if (clearSearchBtnEl) {
            clearSearchBtnEl.addEventListener('click', function () {
                if (searchInputEl) {
                    searchInputEl.value = '';
                    searchInputEl.focus();
                }
                searchQuery = '';
                clearSearchBtnEl.style.display = 'none';
                renderTable();
            });
        }

        // Sortable column headers
        const sortHeaders = document.querySelectorAll('[data-sort]');
        sortHeaders.forEach(th => {
            th.addEventListener('click', function () {
                const column = this.getAttribute('data-sort');
                if (sortColumn === column) {
                    sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
                } else {
                    sortColumn = column;
                    sortDirection = 'asc';
                }
                updateSortIndicators();
                renderTable();
            });

            // Keyboard accessibility for headers
            th.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.click();
                }
            });
        });

        // JSON Viewer Toggle Buttons
        const viewJsonBtn = document.getElementById('view-json-btn');
        if (viewJsonBtn) {
            viewJsonBtn.addEventListener('click', openJsonViewer);
        }

        const closeJsonModalBtn = document.getElementById('close-json-modal-btn');
        if (closeJsonModalBtn) {
            closeJsonModalBtn.addEventListener('click', closeJsonViewer);
        }

        const copyJsonBtn = document.getElementById('copy-json-btn');
        if (copyJsonBtn) {
            copyJsonBtn.addEventListener('click', copyJsonToClipboard);
        }

        // Detail Modal Close Buttons
        const closeDetailModalBtn = document.getElementById('close-detail-modal-btn');
        if (closeDetailModalBtn) {
            closeDetailModalBtn.addEventListener('click', closeDetailModal);
        }

        // Click outside modals to close
        window.addEventListener('click', function (e) {
            if (e.target === jsonViewerModalEl) {
                closeJsonViewer();
            }
            if (e.target === detailModalEl) {
                closeDetailModal();
            }
        });

        // Escape key dismisses modals
        window.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                closeJsonViewer();
                closeDetailModal();
            }
        });

        // Retry button in error banner
        const retryBtn = document.getElementById('cms-retry-btn');
        if (retryBtn) {
            retryBtn.addEventListener('click', loadCmsData);
        }
    }

    /**
     * Asynchronously loads external JSON dataset
     */
    function loadCmsData() {
        showLoadingState();

        fetch('cms_data.json')
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status} ${response.statusText}`);
                }
                return response.json();
            })
            .then(payload => {
                if (!payload || !Array.isArray(payload.systems)) {
                    throw new Error('Invalid JSON format: missing "systems" array.');
                }
                cmsData = payload.systems;
                hideLoadingState();
                populateSummaryStats();
                buildCategoryFilterTabs();
                updateSortIndicators();
                renderTable();
            })
            .catch(error => {
                console.error('Failed to load cms_data.json:', error);
                showErrorState(error.message);
            });
    }

    /**
     * Calculates summary metrics for the stats strip
     */
    function populateSummaryStats() {
        const totalCountEl = document.getElementById('stat-total-cms');
        const openSourceCountEl = document.getElementById('stat-open-source');
        const paradigmCountEl = document.getElementById('stat-paradigms');

        if (totalCountEl) totalCountEl.textContent = cmsData.length;

        if (openSourceCountEl) {
            const osCount = cmsData.filter(s => s.category.toLowerCase().includes('open source') || s.producedSoldBy.toLowerCase().includes('open source')).length;
            openSourceCountEl.textContent = osCount;
        }

        if (paradigmCountEl) {
            const categories = new Set(cmsData.map(s => s.category));
            paradigmCountEl.textContent = categories.size;
        }
    }

    /**
     * Builds category filter tabs dynamically from data
     */
    function buildCategoryFilterTabs() {
        if (!categoryFiltersEl) return;
        categoryFiltersEl.innerHTML = '';

        const categories = ['all'];
        cmsData.forEach(item => {
            if (item.category && !categories.includes(item.category)) {
                categories.push(item.category);
            }
        });

        categories.forEach(cat => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `category-tab-btn ${cat === activeFilterCategory ? 'active' : ''}`;
            btn.setAttribute('data-category', cat);

            if (cat === 'all') {
                btn.textContent = `All Systems (${cmsData.length})`;
            } else {
                const count = cmsData.filter(s => s.category === cat).length;
                btn.textContent = `${cat} (${count})`;
            }

            btn.addEventListener('click', function () {
                categoryFiltersEl.querySelectorAll('.category-tab-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                activeFilterCategory = this.getAttribute('data-category');
                renderTable();
            });

            categoryFiltersEl.appendChild(btn);
        });
    }

    /**
     * Filters and sorts CMS items based on current application state
     */
    function getFilteredAndSortedData() {
        let items = cmsData.slice();

        // 1. Category Filter
        if (activeFilterCategory !== 'all') {
            items = items.filter(item => item.category === activeFilterCategory);
        }

        // 2. Search Query Filter
        if (searchQuery) {
            items = items.filter(item => {
                const searchCorpus = [
                    item.system,
                    item.category,
                    item.producedSoldBy,
                    item.technologyBase.summary,
                    item.technologyBase.databaseLayer,
                    item.technologyBase.serverLayer,
                    item.technologyBase.clientLayer,
                    ...(item.majorCapabilities || []),
                    ...(item.majorLimitations || []),
                    ...(item.exampleSites ? item.exampleSites.map(ex => `${ex.name} ${ex.description}`) : [])
                ].join(' ').toLowerCase();

                return searchCorpus.includes(searchQuery);
            });
        }

        // 3. Sorting
        items.sort((a, b) => {
            let valA = '';
            let valB = '';

            if (sortColumn === 'system') {
                valA = a.system.toLowerCase();
                valB = b.system.toLowerCase();
            } else if (sortColumn === 'category') {
                valA = a.category.toLowerCase();
                valB = b.category.toLowerCase();
            } else if (sortColumn === 'support') {
                valA = a.producedSoldBy.toLowerCase();
                valB = b.producedSoldBy.toLowerCase();
            }

            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });

        return items;
    }

    /**
     * Renders the CMS table dynamically
     */
    function renderTable() {
        if (!tableBodyEl) return;
        tableBodyEl.innerHTML = '';

        const items = getFilteredAndSortedData();

        // Update result count readout
        if (resultCountEl) {
            resultCountEl.textContent = `Showing ${items.length} of ${cmsData.length} Content Management Systems`;
        }

        if (items.length === 0) {
            renderEmptyState();
            return;
        }

        items.forEach(cms => {
            const tr = document.createElement('tr');
            tr.className = 'cms-row';
            tr.setAttribute('data-cms-id', cms.id);

            // Column 1: System (Name)
            const tdSystem = document.createElement('td');
            tdSystem.className = 'cms-col-system';
            tdSystem.innerHTML = `
                <div class="cms-name-container">
                    <span class="cms-system-name">${escapeHtml(cms.system)}</span>
                    <span class="cms-category-badge category-${slugify(cms.category)}">${escapeHtml(cms.category)}</span>
                    <div class="cms-system-actions">
                        <a href="${escapeHtml(cms.officialSite)}" target="_blank" rel="noopener noreferrer" class="cms-official-link" title="Visit official ${escapeHtml(cms.system)} website">
                            Official Site &rarr;
                        </a>
                        <button type="button" class="btn-inspect-quick" data-inspect-id="${escapeHtml(cms.id)}" title="Inspect technical architecture">
                            Details
                        </button>
                    </div>
                </div>
            `;

            // Column 2: Produced/Sold by (Support)
            const tdSupport = document.createElement('td');
            tdSupport.className = 'cms-col-support';
            tdSupport.innerHTML = `
                <div class="cms-support-text">${escapeHtml(cms.producedSoldBy)}</div>
                ${cms.supportDetails ? `
                    <div class="cms-support-submeta">
                        <span class="meta-pill"><strong>Model:</strong> ${escapeHtml(cms.supportDetails.model)}</span>
                    </div>
                ` : ''}
            `;

            // Column 3: Technology Base (Database & Client/Server Layers)
            const tdTech = document.createElement('td');
            tdTech.className = 'cms-col-technology';
            const tech = cms.technologyBase || {};
            tdTech.innerHTML = `
                <div class="tech-stack-summary">
                    <strong>Stack:</strong> ${escapeHtml(tech.summary || 'N/A')}
                </div>
                <div class="tech-layers-grid">
                    <div class="tech-layer-item">
                        <span class="tech-layer-label">Database:</span>
                        <span class="tech-layer-value">${escapeHtml(tech.databaseLayer || 'N/A')}</span>
                    </div>
                    <div class="tech-layer-item">
                        <span class="tech-layer-label">Server/Backend:</span>
                        <span class="tech-layer-value">${escapeHtml(tech.serverLayer || 'N/A')}</span>
                    </div>
                    <div class="tech-layer-item">
                        <span class="tech-layer-label">Client/Front-End:</span>
                        <span class="tech-layer-value">${escapeHtml(tech.clientLayer || 'N/A')}</span>
                    </div>
                </div>
            `;

            // Column 4: Major Capabilities
            const tdCaps = document.createElement('td');
            tdCaps.className = 'cms-col-capabilities';
            const capsList = document.createElement('ul');
            capsList.className = 'cms-feature-list capabilities-list';
            (cms.majorCapabilities || []).forEach(cap => {
                const li = document.createElement('li');
                li.textContent = cap;
                capsList.appendChild(li);
            });
            tdCaps.appendChild(capsList);

            // Column 5: Major Limitations
            const tdLimits = document.createElement('td');
            tdLimits.className = 'cms-col-limitations';
            const limitsList = document.createElement('ul');
            limitsList.className = 'cms-feature-list limitations-list';
            (cms.majorLimitations || []).forEach(lim => {
                const li = document.createElement('li');
                li.textContent = lim;
                limitsList.appendChild(li);
            });
            tdLimits.appendChild(limitsList);

            // Column 6: Example Site (with Sources & Verified Links)
            const tdExamples = document.createElement('td');
            tdExamples.className = 'cms-col-examples';
            
            const examplesContainer = document.createElement('div');
            examplesContainer.className = 'cms-examples-container';

            const exTitle = document.createElement('div');
            exTitle.className = 'examples-subheading';
            exTitle.innerHTML = '<strong>Live Production Sites:</strong>';
            examplesContainer.appendChild(exTitle);

            const exList = document.createElement('ul');
            exList.className = 'cms-examples-list';
            (cms.exampleSites || []).forEach(site => {
                const li = document.createElement('li');
                li.innerHTML = `
                    <a href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer" class="example-site-link">
                        ${escapeHtml(site.name)} <span class="external-icon">&#8599;</span>
                    </a>
                    <span class="example-site-desc">${escapeHtml(site.description)}</span>
                `;
                exList.appendChild(li);
            });
            examplesContainer.appendChild(exList);

            // Sources / Documentation Links Section
            if (cms.sources && cms.sources.length > 0) {
                const sourcesContainer = document.createElement('div');
                sourcesContainer.className = 'cms-sources-container';
                sourcesContainer.innerHTML = '<div class="sources-subheading"><strong>Research Sources &amp; Docs:</strong></div>';

                const sourcesList = document.createElement('div');
                sourcesList.className = 'sources-pills-list';
                cms.sources.forEach(src => {
                    const srcLink = document.createElement('a');
                    srcLink.href = src.url;
                    srcLink.target = '_blank';
                    srcLink.rel = 'noopener noreferrer';
                    srcLink.className = 'source-pill-link';
                    srcLink.title = src.title;
                    srcLink.textContent = src.title;
                    sourcesList.appendChild(srcLink);
                });
                sourcesContainer.appendChild(sourcesList);
                examplesContainer.appendChild(sourcesContainer);
            }

            tdExamples.appendChild(examplesContainer);

            // Append all 6 columns to row
            tr.appendChild(tdSystem);
            tr.appendChild(tdSupport);
            tr.appendChild(tdTech);
            tr.appendChild(tdCaps);
            tr.appendChild(tdLimits);
            tr.appendChild(tdExamples);

            tableBodyEl.appendChild(tr);
        });

        // Attach inspect button click listeners
        tableBodyEl.querySelectorAll('.btn-inspect-quick').forEach(btn => {
            btn.addEventListener('click', function () {
                const id = this.getAttribute('data-inspect-id');
                openDetailModal(id);
            });
        });
    }

    /**
     * Renders a friendly empty state when search finds zero matches
     */
    function renderEmptyState() {
        const tr = document.createElement('tr');
        tr.className = 'empty-state-row';
        tr.innerHTML = `
            <td colspan="6" class="empty-state-cell">
                <div class="empty-state-content">
                    <p class="empty-state-icon">&#128269;</p>
                    <h3>No matching CMS records found</h3>
                    <p>No content management systems matched your current search <em>"${escapeHtml(searchQuery)}"</em> in the selected category.</p>
                    <button type="button" class="btn-primary" id="btn-reset-filters">Reset Filters &amp; Search</button>
                </div>
            </td>
        `;
        tableBodyEl.appendChild(tr);

        const resetBtn = tr.querySelector('#btn-reset-filters');
        if (resetBtn) {
            resetBtn.addEventListener('click', function () {
                searchQuery = '';
                if (searchInputEl) searchInputEl.value = '';
                if (clearSearchBtnEl) clearSearchBtnEl.style.display = 'none';
                activeFilterCategory = 'all';
                if (categoryFiltersEl) {
                    categoryFiltersEl.querySelectorAll('.category-tab-btn').forEach(b => {
                        b.classList.toggle('active', b.getAttribute('data-category') === 'all');
                    });
                }
                renderTable();
            });
        }
    }

    /**
     * Updates visual sort arrows on table headers
     */
    function updateSortIndicators() {
        const headers = document.querySelectorAll('[data-sort]');
        headers.forEach(th => {
            const col = th.getAttribute('data-sort');
            const arrowSpan = th.querySelector('.sort-arrow');
            if (col === sortColumn) {
                th.classList.add('active-sort');
                th.setAttribute('aria-sort', sortDirection === 'asc' ? 'ascending' : 'descending');
                if (arrowSpan) {
                    arrowSpan.innerHTML = sortDirection === 'asc' ? ' &uarr;' : ' &darr;';
                }
            } else {
                th.classList.remove('active-sort');
                th.removeAttribute('aria-sort');
                if (arrowSpan) {
                    arrowSpan.innerHTML = ' &udarr;';
                }
            }
        });
    }

    /**
     * Opens detailed modal inspection view
     */
    function openDetailModal(cmsId) {
        const cms = cmsData.find(item => item.id === cmsId);
        if (!cms || !detailModalEl || !detailModalBodyEl) return;

        const tech = cms.technologyBase || {};
        const support = cms.supportDetails || {};

        detailModalBodyEl.innerHTML = `
            <div class="modal-cms-header">
                <div>
                    <h2 class="modal-cms-title">${escapeHtml(cms.system)}</h2>
                    <span class="cms-category-badge category-${slugify(cms.category)}">${escapeHtml(cms.category)}</span>
                </div>
                <a href="${escapeHtml(cms.officialSite)}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="margin-top: 5px;">
                    Visit Official Site &rarr;
                </a>
            </div>

            <div class="modal-section">
                <h3>Produced / Sold By &amp; Support Structure</h3>
                <p>${escapeHtml(cms.producedSoldBy)}</p>
                <div class="modal-meta-grid">
                    <div><strong>Licensing / Model:</strong> ${escapeHtml(support.model || 'N/A')}</div>
                    <div><strong>Maintainer / Vendor:</strong> ${escapeHtml(support.maintainer || 'N/A')}</div>
                    <div style="grid-column: 1 / -1;"><strong>Hosting Availability:</strong> ${escapeHtml(support.hostingAvailability || 'N/A')}</div>
                </div>
            </div>

            <div class="modal-section">
                <h3>Technology Stack Architecture</h3>
                <div class="modal-tech-box">
                    <p><strong>Stack Summary:</strong> ${escapeHtml(tech.summary || 'N/A')}</p>
                    <ul class="modal-tech-list">
                        <li><strong>Database Layer:</strong> ${escapeHtml(tech.databaseLayer || 'N/A')}</li>
                        <li><strong>Server &amp; Application Layer:</strong> ${escapeHtml(tech.serverLayer || 'N/A')}</li>
                        <li><strong>Client Software &amp; Templating:</strong> ${escapeHtml(tech.clientLayer || 'N/A')}</li>
                    </ul>
                </div>
            </div>

            <div class="modal-grid-2col">
                <div class="modal-section">
                    <h3 style="color: #059669;">Major Capabilities</h3>
                    <ul class="cms-feature-list capabilities-list">
                        ${(cms.majorCapabilities || []).map(c => `<li>${escapeHtml(c)}</li>`).join('')}
                    </ul>
                </div>
                <div class="modal-section">
                    <h3 style="color: #b91c1c;">Major Limitations</h3>
                    <ul class="cms-feature-list limitations-list">
                        ${(cms.majorLimitations || []).map(l => `<li>${escapeHtml(l)}</li>`).join('')}
                    </ul>
                </div>
            </div>

            <div class="modal-section">
                <h3>Production Real-World Examples</h3>
                <div class="modal-examples-grid">
                    ${(cms.exampleSites || []).map(ex => `
                        <div class="modal-example-card">
                            <a href="${escapeHtml(ex.url)}" target="_blank" rel="noopener noreferrer" class="modal-example-name">
                                ${escapeHtml(ex.name)} &#8599;
                            </a>
                            <p class="modal-example-desc">${escapeHtml(ex.description)}</p>
                            <span class="modal-example-url">${escapeHtml(ex.url)}</span>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="modal-section">
                <h3>Research Sources &amp; Documentation</h3>
                <ul class="modal-sources-list">
                    ${(cms.sources || []).map(s => `
                        <li>
                            <span class="source-tag">${escapeHtml(s.category || 'Reference')}</span>
                            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a>
                            <span class="source-url-text">${escapeHtml(s.url)}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `;

        detailModalEl.style.display = 'flex';
        detailModalEl.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeDetailModal() {
        if (!detailModalEl) return;
        detailModalEl.style.display = 'none';
        detailModalEl.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    /**
     * Opens the Raw JSON viewer modal
     */
    function openJsonViewer() {
        if (!jsonViewerModalEl || !jsonViewerContentEl) return;

        jsonViewerContentEl.textContent = JSON.stringify({
            title: "Content Management Systems (CMS) Comparative Technical Evaluation",
            course: "COP4813 Web Systems",
            student: "Dakota Freed",
            systems: cmsData
        }, null, 2);

        jsonViewerModalEl.style.display = 'flex';
        jsonViewerModalEl.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeJsonViewer() {
        if (!jsonViewerModalEl) return;
        jsonViewerModalEl.style.display = 'none';
        jsonViewerModalEl.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    /**
     * Copies the JSON payload to clipboard
     */
    function copyJsonToClipboard() {
        if (!jsonViewerContentEl) return;
        const text = jsonViewerContentEl.textContent;
        navigator.clipboard.writeText(text).then(() => {
            const copyBtn = document.getElementById('copy-json-btn');
            if (copyBtn) {
                const originalText = copyBtn.textContent;
                copyBtn.textContent = 'Copied to Clipboard!';
                copyBtn.style.backgroundColor = '#059669';
                setTimeout(() => {
                    copyBtn.textContent = originalText;
                    copyBtn.style.backgroundColor = '';
                }, 2000);
            }
        }).catch(err => {
            console.error('Failed to copy to clipboard:', err);
        });
    }

    /**
     * Displays loading spinner/indicator
     */
    function showLoadingState() {
        if (loadingStateEl) loadingStateEl.style.display = 'block';
        if (errorStateEl) errorStateEl.style.display = 'none';
        if (tableContainerEl) tableContainerEl.style.opacity = '0.4';
    }

    /**
     * Hides loading state
     */
    function hideLoadingState() {
        if (loadingStateEl) loadingStateEl.style.display = 'none';
        if (errorStateEl) errorStateEl.style.display = 'none';
        if (tableContainerEl) tableContainerEl.style.opacity = '1';
    }

    /**
     * Shows error state with friendly message
     */
    function showErrorState(message) {
        if (loadingStateEl) loadingStateEl.style.display = 'none';
        if (errorStateEl) {
            errorStateEl.style.display = 'block';
            const msgEl = document.getElementById('cms-error-message');
            if (msgEl) msgEl.textContent = message || 'Unknown error occurred while fetching CMS data.';
        }
        if (tableContainerEl) tableContainerEl.style.opacity = '0.2';
    }

    /**
     * Sanitizes strings to prevent XSS injection
     */
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Converts strings to URL-friendly slugs for CSS class naming
     */
    function slugify(text) {
        return (text || '')
            .toString()
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^\w\-]+/g, '')
            .replace(/\-\-+/g, '-')
            .replace(/^-+/, '')
            .replace(/-+$/, '');
    }

})();
