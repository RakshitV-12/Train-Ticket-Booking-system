import { RailKitApi, escapeHtml } from './api.js';

const stationAutocompleteCache = new Map();

export function renderAlert(container, errOrMessage, type = 'error') {
    if (!container) {
        return;
    }
    if (!errOrMessage) {
        container.innerHTML = '';
        container.classList.add('hidden');
        return;
    }

    const message = typeof errOrMessage === 'string' ? errOrMessage : errOrMessage.message;
    const validationErrors = typeof errOrMessage === 'object' ? errOrMessage.validationErrors : null;

    let detailsHtml = '';
    if (validationErrors && Object.keys(validationErrors).length > 0) {
        const items = Object.entries(validationErrors)
            .map(([field, msg]) => `<li><strong>${escapeHtml(field)}:</strong> ${escapeHtml(msg)}</li>`)
            .join('');
        detailsHtml = `<ul>${items}</ul>`;
    }

    container.className = `alert alert-${type}`;
    container.innerHTML = `<div>${escapeHtml(message)}</div>${detailsHtml}`;
    container.classList.remove('hidden');
}

export function initNavbar(activeKey) {
    const header = document.getElementById('app-navbar');
    if (!header) {
        return;
    }

    const navItems = [
        { key: 'home', href: '/', label: 'Home & PNR' },
        { key: 'search', href: '/search.html', label: 'Search Trains' }
    ];

    header.className = 'navbar';
    header.innerHTML = `
        <div class="container navbar-inner">
            <a class="brand" href="/">
                <span class="brand-mark" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="4" y="3" width="16" height="14" rx="3"></rect>
                        <path d="M4 11h16"></path>
                        <path d="M12 3v8"></path>
                        <path d="M8 17l-2 4"></path>
                        <path d="M16 17l2 4"></path>
                        <circle cx="8.5" cy="14" r="1"></circle>
                        <circle cx="15.5" cy="14" r="1"></circle>
                    </svg>
                </span>
                <span>RailBook</span>
            </a>
            <nav class="nav-links" aria-label="Primary">
                ${navItems
                    .map(
                        (item) =>
                            `<a class="nav-link ${item.key === activeKey ? 'active' : ''}" href="${item.href}">${item.label}</a>`
                    )
                    .join('')}
            </nav>
            <span class="badge badge-external">Powered by RailKit</span>
        </div>
    `;
}

export function setupStationAutocomplete(inputEl, menuEl) {
    if (!inputEl || !menuEl) {
        return;
    }
    let timer = null;

    const hideMenu = () => {
        menuEl.classList.add('hidden');
        menuEl.innerHTML = '';
    };

    const renderOptions = (stations) => {
        if (!stations.length) {
            hideMenu();
            return;
        }
        menuEl.innerHTML = stations
            .map(
                (s) => `
                    <button type="button" class="autocomplete-item" data-code="${escapeHtml(s.code)}">
                        <span>${escapeHtml(s.name)}</span>
                        <strong class="mono">${escapeHtml(s.code)}</strong>
                    </button>
                `
            )
            .join('');
        menuEl.classList.remove('hidden');
    };

    inputEl.addEventListener('input', () => {
        clearTimeout(timer);
        const query = inputEl.value.trim();
        if (query.length < 2) {
            hideMenu();
            return;
        }

        const key = query.toLowerCase();
        if (stationAutocompleteCache.has(key)) {
            renderOptions(stationAutocompleteCache.get(key));
            return;
        }

        timer = setTimeout(async () => {
            try {
                const res = await RailKitApi.searchStations(query);
                const stations = res?.stations || [];
                stationAutocompleteCache.set(key, stations);
                renderOptions(stations);
            } catch {
                hideMenu();
            }
        }, 400);
    });

    menuEl.addEventListener('click', (event) => {
        const item = event.target.closest('.autocomplete-item');
        if (!item) {
            return;
        }
        inputEl.value = item.dataset.code;
        hideMenu();
    });

    document.addEventListener('click', (event) => {
        if (!inputEl.contains(event.target) && !menuEl.contains(event.target)) {
            hideMenu();
        }
    });
}
