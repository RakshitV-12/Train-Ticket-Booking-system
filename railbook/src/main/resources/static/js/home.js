import { RailKitApi, escapeHtml, formatDateTime, getTodayIso } from './api.js';
import { initNavbar, renderAlert, setupStationAutocomplete } from './ui.js';

initNavbar('home');

const today = getTodayIso();
const fromInput = document.getElementById('home-from');
const toInput = document.getElementById('home-to');
const dateInput = document.getElementById('home-date');
const searchAlert = document.getElementById('home-search-alert');

dateInput.value = today;
dateInput.min = today;

setupStationAutocomplete(fromInput, document.getElementById('home-from-menu'));
setupStationAutocomplete(toInput, document.getElementById('home-to-menu'));

document.getElementById('home-swap-btn').addEventListener('click', () => {
    const tmp = fromInput.value;
    fromInput.value = toInput.value;
    toInput.value = tmp;
});

document.getElementById('home-search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    renderAlert(searchAlert, null);

    const from = fromInput.value.trim().toUpperCase();
    const to = toInput.value.trim().toUpperCase();
    const date = dateInput.value || today;

    if (!/^[A-Z]{1,5}$/.test(from) || !/^[A-Z]{1,5}$/.test(to)) {
        renderAlert(searchAlert, 'Enter valid 1 to 5 letter station codes (or pick from autocomplete).');
        return;
    }
    if (from === to) {
        renderAlert(searchAlert, 'Source and destination station codes cannot be the same.');
        return;
    }

    const params = new URLSearchParams({ from, to, date });
    window.location.href = `/search.html?${params.toString()}`;
});

// PNR Lookup
const pnrInput = document.getElementById('pnr-lookup-input');
const pnrAlert = document.getElementById('pnr-lookup-alert');
const pnrResult = document.getElementById('pnr-lookup-result');
const pnrBtn = document.getElementById('pnr-lookup-btn');

document.getElementById('pnr-lookup-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    renderAlert(pnrAlert, null);
    pnrResult.innerHTML = '';

    const pnr = pnrInput.value.replace(/\D/g, '');
    if (pnr.length !== 10) {
        renderAlert(pnrAlert, 'PNR number must be exactly 10 digits.');
        return;
    }

    pnrBtn.disabled = true;
    try {
        const res = await RailKitApi.getPnrStatus(pnr);
        const passengersHtml = (res.passengers || [])
            .map((p) => `
                <span class="passenger-chip">
                    <strong>${escapeHtml(p.serialNumber)}</strong>:
                    ${escapeHtml(p.bookingStatus)} &rarr; <strong>${escapeHtml(p.currentStatus)}</strong>
                </span>
            `)
            .join('');

        pnrResult.innerHTML = `
            <div class="booking-card">
                <div class="booking-card-header">
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span class="pnr-chip">${escapeHtml(res.pnr)}</span>
                        <strong>#${escapeHtml(res.trainNumber)} ${escapeHtml(res.trainName)}</strong>
                    </div>
                    <span class="badge badge-external">${escapeHtml(res.chartStatus || 'PNR Status')}</span>
                </div>
                <div class="booking-meta-grid">
                    <div>
                        <div class="meta-label">Journey</div>
                        <div class="meta-value">${escapeHtml(res.sourceName || res.sourceCode)} &rarr; ${escapeHtml(res.destinationName || res.destinationCode)}</div>
                    </div>
                    <div>
                        <div class="meta-label">Date of Journey</div>
                        <div class="meta-value">${escapeHtml(res.dateOfJourney || 'N/A')}</div>
                    </div>
                    <div>
                        <div class="meta-label">Class / Quota</div>
                        <div class="meta-value">${escapeHtml(res.travelClass || '--')} / ${escapeHtml(res.quota || '--')}</div>
                    </div>
                    <div>
                        <div class="meta-label">Fare</div>
                        <div class="meta-value">${res.fare !== null && res.fare !== undefined ? `₹${res.fare}` : 'N/A'}</div>
                    </div>
                </div>
                <div class="passenger-chips" style="margin-bottom: 10px;">${passengersHtml || '<span class="muted">No passenger details returned.</span>'}</div>
                <div class="muted" style="font-size: 0.82rem;">Updated ${escapeHtml(formatDateTime(res.fetchedAt))}${res.cached ? ' (cached)' : ''}</div>
            </div>
        `;
    } catch (err) {
        renderAlert(pnrAlert, err);
    } finally {
        pnrBtn.disabled = false;
    }
});

// Train Number Schedule & Live Status Lookup
const trainInput = document.getElementById('train-number-input');
const trainDateInput = document.getElementById('train-live-date');
const trainAlert = document.getElementById('train-lookup-alert');
const trainResult = document.getElementById('train-lookup-result');
const scheduleBtn = document.getElementById('train-schedule-btn');
const liveBtn = document.getElementById('train-live-btn');

trainDateInput.value = today;

function readValidTrainNo() {
    const trainNo = trainInput.value.trim();
    if (!/^\d{5}$/.test(trainNo)) {
        renderAlert(trainAlert, 'Train number must be exactly 5 digits.');
        return null;
    }
    return trainNo;
}

scheduleBtn.addEventListener('click', async () => {
    renderAlert(trainAlert, null);
    trainResult.innerHTML = '';
    const trainNo = readValidTrainNo();
    if (!trainNo) {
        return;
    }

    scheduleBtn.disabled = true;
    try {
        const info = await RailKitApi.getTrainDetails(trainNo);
        const stops = (info.route || [])
            .map((s) => `<span class="stop-chip">${s.stopOrder}. ${escapeHtml(s.stationName)} (<span class="mono">${escapeHtml(s.stationCode)}</span>) ${escapeHtml(s.departure || s.arrival)}</span>`)
            .join('');
        trainResult.innerHTML = `
            <div class="booking-card">
                <div class="booking-card-header">
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span class="train-no-badge">#${escapeHtml(info.trainNumber)}</span>
                        <strong>${escapeHtml(info.trainName)}</strong>
                    </div>
                    <span class="badge badge-neutral">${escapeHtml(info.trainType || 'Schedule')}</span>
                </div>
                <div class="muted" style="margin-bottom: 10px;">
                    ${escapeHtml(info.sourceName || info.sourceCode)} (${escapeHtml(info.departureTime)}) &rarr;
                    ${escapeHtml(info.destinationName || info.destinationCode)} (${escapeHtml(info.arrivalTime)})
                    ${info.travelTime ? ` &bull; ${escapeHtml(info.travelTime)}` : ''}
                </div>
                <div class="route-stops-list">${stops || '<span class="muted">No route stops returned.</span>'}</div>
                <div class="muted" style="font-size: 0.82rem; margin-top: 10px;">Updated ${escapeHtml(formatDateTime(info.fetchedAt))}${info.cached ? ' (cached)' : ''}</div>
            </div>
        `;
    } catch (err) {
        renderAlert(trainAlert, err);
    } finally {
        scheduleBtn.disabled = false;
    }
});

document.getElementById('train-lookup-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    renderAlert(trainAlert, null);
    trainResult.innerHTML = '';
    const trainNo = readValidTrainNo();
    if (!trainNo) {
        return;
    }

    liveBtn.disabled = true;
    try {
        const live = await RailKitApi.getLiveStatus(trainNo, trainDateInput.value || today);
        trainResult.innerHTML = `
            <div class="booking-card">
                <div class="booking-card-header">
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        <span class="train-no-badge">#${escapeHtml(live.trainNumber)}</span>
                        <strong>${escapeHtml(live.trainName)}</strong>
                    </div>
                    <span class="badge badge-external">Live Running Status</span>
                </div>
                <div>
                    <strong>Current Station:</strong> ${escapeHtml(live.currentStationName || 'N/A')} (<span class="mono">${escapeHtml(live.currentStationCode || '--')}</span>)
                </div>
                <div class="muted" style="margin-top: 4px;">${escapeHtml(live.statusNote || 'No status note available')}</div>
                <div class="muted" style="font-size: 0.82rem; margin-top: 8px;">
                    RailKit update: ${escapeHtml(live.lastUpdate || 'N/A')} &bull; Last checked: ${escapeHtml(formatDateTime(live.fetchedAt))}${live.cached ? ' (cached)' : ''}
                </div>
            </div>
        `;
    } catch (err) {
        renderAlert(trainAlert, err);
    } finally {
        liveBtn.disabled = false;
    }
});
