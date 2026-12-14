import { RailKitApi, escapeHtml, formatDateTime, getTodayIso } from './api.js';
import { initNavbar, renderAlert, setupStationAutocomplete } from './ui.js';

initNavbar('search');

const today = getTodayIso();
const params = new URLSearchParams(window.location.search);

const rkFromInput = document.getElementById('rk-from');
const rkToInput = document.getElementById('rk-to');
const rkDateInput = document.getElementById('rk-date');
const rkAlert = document.getElementById('rk-search-alert');
const rkResultsEl = document.getElementById('rk-results');
const rkHeading = document.getElementById('rk-results-heading');
const rkSubtitle = document.getElementById('rk-results-subtitle');
const rkSubmitBtn = document.getElementById('rk-search-submit');

rkDateInput.min = today;
rkDateInput.value = params.get('date') || today;
if (rkDateInput.value < today) {
    rkDateInput.value = today;
}
rkFromInput.value = (params.get('from') || '').toUpperCase();
rkToInput.value = (params.get('to') || '').toUpperCase();

setupStationAutocomplete(rkFromInput, document.getElementById('rk-from-menu'));
setupStationAutocomplete(rkToInput, document.getElementById('rk-to-menu'));

document.getElementById('rk-swap-btn').addEventListener('click', () => {
    const tmp = rkFromInput.value;
    rkFromInput.value = rkToInput.value;
    rkToInput.value = tmp;
});

function renderTrainCard(train, defaultFrom, defaultTo, dateIso) {
    const fromCode = train.fromCode || defaultFrom;
    const toCode = train.toCode || defaultTo;
    const classPills = (train.classes || [])
        .map((c) => `<span class="stop-chip">${escapeHtml(c)}</span>`)
        .join('');

    return `
        <article class="train-card" data-rk-train="${escapeHtml(train.trainNumber)}">
            <div class="train-card-top">
                <div class="train-identity">
                    <span class="train-no-badge">#${escapeHtml(train.trainNumber)}</span>
                    <h3 class="train-name">${escapeHtml(train.trainName)}</h3>
                </div>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                    <span class="badge badge-external">RailKit</span>
                    ${train.halts !== null && train.halts !== undefined ? `<span class="badge badge-neutral">${train.halts} halts</span>` : ''}
                </div>
            </div>

            <div class="train-journey-row">
                <div class="station-point">
                    <div class="time">${escapeHtml(train.departureTime || '--:--')}</div>
                    <div class="station">${escapeHtml(train.fromName || fromCode)} (<span class="mono">${escapeHtml(fromCode)}</span>)</div>
                </div>
                <div class="route-track">
                    <div class="muted" style="font-size: 0.8rem; font-weight: 600;">
                        ${escapeHtml(train.travelTime || '')}${train.distance ? ` &bull; ${escapeHtml(train.distance)} km` : ''}
                    </div>
                    <div class="route-line"></div>
                </div>
                <div class="station-point right">
                    <div class="time">${escapeHtml(train.arrivalTime || '--:--')}</div>
                    <div class="station">${escapeHtml(train.toName || toCode)} (<span class="mono">${escapeHtml(toCode)}</span>)</div>
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                    <button type="button" class="btn btn-outline btn-sm rk-route-btn">Route</button>
                    <button type="button" class="btn btn-primary btn-sm rk-avail-btn">Class Availability</button>
                    <button type="button" class="btn btn-outline btn-sm rk-live-btn">Live Status</button>
                </div>
            </div>

            ${classPills ? `<div class="route-stops-list">${classPills}</div>` : ''}

            <div class="rk-avail-controls railkit-panel-box hidden">
                <div style="display: flex; gap: 10px; align-items: end; flex-wrap: wrap; margin-bottom: 10px;">
                    <div class="field">
                        <label>Class</label>
                        <select class="select rk-class-select" style="height: 36px;">
                            <option value="3A">3A</option>
                            <option value="2A">2A</option>
                            <option value="1A">1A</option>
                            <option value="SL">SL</option>
                            <option value="CC">CC</option>
                            <option value="3E">3E</option>
                            <option value="EC">EC</option>
                            <option value="2S">2S</option>
                        </select>
                    </div>
                    <div class="field">
                        <label>Quota</label>
                        <select class="select rk-quota-select" style="height: 36px;">
                            <option value="GN">GN (General)</option>
                            <option value="TQ">TQ (Tatkal)</option>
                            <option value="LD">LD (Ladies)</option>
                            <option value="SS">SS (Senior)</option>
                        </select>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm rk-fetch-avail-btn">Check Fare &amp; Status</button>
                </div>
                <div class="rk-avail-output"></div>
            </div>

            <div class="rk-detail-output railkit-panel-box hidden"
                 data-from="${escapeHtml(fromCode)}"
                 data-to="${escapeHtml(toCode)}"
                 data-date="${escapeHtml(dateIso)}"></div>
        </article>
    `;
}

async function runSearch() {
    renderAlert(rkAlert, null);

    const from = rkFromInput.value.trim().toUpperCase();
    const to = rkToInput.value.trim().toUpperCase();
    const date = rkDateInput.value || today;

    if (!/^[A-Z]{1,5}$/.test(from) || !/^[A-Z]{1,5}$/.test(to)) {
        renderAlert(rkAlert, 'Please enter valid 1 to 5 letter station codes (e.g. NDLS and CNB), or pick from autocomplete.');
        return;
    }
    if (from === to) {
        renderAlert(rkAlert, 'Source and destination station codes cannot be the same.');
        return;
    }

    rkSubmitBtn.disabled = true;
    rkResultsEl.innerHTML = '<div class="card muted">Querying RailKit via internal bridge...</div>';
    try {
        const res = await RailKitApi.searchTrainsBetween(from, to, date);
        const trains = res?.trains || [];
        rkHeading.textContent = `${res.from} → ${res.to}`;
        rkSubtitle.textContent = `${trains.length} train${trains.length === 1 ? '' : 's'} found` +
            `${res.fetchedAt ? ` · Last updated ${formatDateTime(res.fetchedAt)}` : ''}` +
            `${res.cached ? ' (cached)' : ''}`;

        if (!trains.length) {
            rkResultsEl.innerHTML = `
                <div class="empty-state">
                    <h3>No direct trains found</h3>
                    <p>RailKit returned 0 direct trains between <strong>${escapeHtml(from)}</strong> and <strong>${escapeHtml(to)}</strong>.</p>
                </div>
            `;
            return;
        }

        rkResultsEl.innerHTML = trains.map((t) => renderTrainCard(t, from, to, date)).join('');
    } catch (err) {
        renderAlert(rkAlert, err);
        rkResultsEl.innerHTML = '';
    } finally {
        rkSubmitBtn.disabled = false;
    }
}

document.getElementById('rk-search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const from = rkFromInput.value.trim().toUpperCase();
    const to = rkToInput.value.trim().toUpperCase();
    const date = rkDateInput.value || today;
    const nextParams = new URLSearchParams({ from, to, date });
    window.history.replaceState({}, '', `/search.html?${nextParams.toString()}`);
    runSearch();
});

rkResultsEl.addEventListener('click', async (event) => {
    const card = event.target.closest('[data-rk-train]');
    if (!card) {
        return;
    }

    const trainNo = card.dataset.rkTrain;
    const detailBox = card.querySelector('.rk-detail-output');
    const availControls = card.querySelector('.rk-avail-controls');
    const availOutput = card.querySelector('.rk-avail-output');
    const fromCode = detailBox.dataset.from;
    const toCode = detailBox.dataset.to;
    const dateIso = detailBox.dataset.date;

    if (event.target.classList.contains('rk-avail-btn')) {
        availControls.classList.toggle('hidden');
        return;
    }

    if (event.target.classList.contains('rk-fetch-avail-btn')) {
        const travelClass = card.querySelector('.rk-class-select').value;
        const quota = card.querySelector('.rk-quota-select').value;
        event.target.disabled = true;
        availOutput.innerHTML = '<div class="muted">Checking availability...</div>';
        try {
            const res = await RailKitApi.getAvailability(trainNo, fromCode, toCode, dateIso, travelClass, quota);
            const entries = (res.availability || [])
                .map((a) => `<span class="stop-chip highlight">${escapeHtml(a.date)}: ${escapeHtml(a.availabilityText || a.status)}</span>`)
                .join('');
            const fare = res.fare?.totalFare ? `₹${res.fare.totalFare}` : 'N/A';
            availOutput.innerHTML = `
                <div style="margin-bottom: 8px;">
                    <strong>Class ${escapeHtml(res.travelClass)} (${escapeHtml(res.quota)})</strong>
                    &middot; Total Fare: <strong>${escapeHtml(fare)}</strong>
                    <span class="muted" style="font-size: 0.82rem;"> &bull; Updated ${escapeHtml(formatDateTime(res.fetchedAt))}${res.cached ? ' (cached)' : ''}</span>
                </div>
                <div class="route-stops-list" style="margin-top: 4px;">${entries || '<span class="muted">No availability entries returned.</span>'}</div>
            `;
        } catch (err) {
            availOutput.innerHTML = `<div class="alert alert-error" style="margin: 0;">${escapeHtml(err.message)}</div>`;
        } finally {
            event.target.disabled = false;
        }
        return;
    }

    if (event.target.classList.contains('rk-route-btn')) {
        detailBox.classList.remove('hidden');
        detailBox.innerHTML = '<div class="muted">Loading train route...</div>';
        try {
            const info = await RailKitApi.getTrainDetails(trainNo);
            const stopsHtml = (info.route || [])
                .map(
                    (stop) => `<span class="stop-chip">${stop.stopOrder}. ${escapeHtml(stop.stationName)} (<span class="mono">${escapeHtml(stop.stationCode)}</span>) ${escapeHtml(stop.departure || stop.arrival)}</span>`
                )
                .join('');
            detailBox.innerHTML = `
                <div style="margin-bottom: 8px;">
                    <strong>${escapeHtml(info.trainType || 'Route')}</strong>
                    ${info.totalDistanceKm ? ` &middot; ${escapeHtml(info.totalDistanceKm)} km` : ''}
                    <span class="muted" style="font-size: 0.82rem;"> &bull; Updated ${escapeHtml(formatDateTime(info.fetchedAt))}${info.cached ? ' (cached)' : ''}</span>
                </div>
                <div class="route-stops-list">${stopsHtml || '<span class="muted">No route stops returned.</span>'}</div>
            `;
        } catch (err) {
            detailBox.innerHTML = `<div class="alert alert-error" style="margin: 0;">${escapeHtml(err.message)}</div>`;
        }
        return;
    }

    if (event.target.classList.contains('rk-live-btn')) {
        detailBox.classList.remove('hidden');
        detailBox.innerHTML = '<div class="muted">Checking live running status...</div>';
        try {
            const live = await RailKitApi.getLiveStatus(trainNo, dateIso);
            detailBox.innerHTML = `
                <div>
                    <strong>Current Position:</strong> ${escapeHtml(live.currentStationName || 'N/A')} (<span class="mono">${escapeHtml(live.currentStationCode || '--')}</span>)
                </div>
                <div class="muted" style="margin-top: 4px;">${escapeHtml(live.statusNote || 'Status unavailable')}</div>
                <div class="muted" style="font-size: 0.82rem; margin-top: 6px;">
                    RailKit update: ${escapeHtml(live.lastUpdate || 'N/A')} &bull; Last checked: ${escapeHtml(formatDateTime(live.fetchedAt))}${live.cached ? ' (cached)' : ''}
                </div>
            `;
        } catch (err) {
            detailBox.innerHTML = `<div class="alert alert-error" style="margin: 0;">${escapeHtml(err.message)}</div>`;
        }
    }
});

if (rkFromInput.value && rkToInput.value) {
    runSearch();
}
