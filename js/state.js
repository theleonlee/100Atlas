"use strict";
const $ = id => document.getElementById(id);
const state = {
    places: [], records: {}, enabled: new Set(ATLAS_LIST.map(a => a.id)),
    status: 'all', hoveredId: null, selected: null, drafts: new Map()
};
let storageAvailable = true;
const labels = {complete: '已完成', incomplete: '未完成', interested: '有興趣'};
const record = p => state.records[p.id] || {status: 'incomplete', date: '', note: ''};
const locationName = p => p.city || p.region_zh || p.region || '';
const normalized = text => String(text || '').normalize('NFKC').toLocaleLowerCase().trim();
const markers = new Map();
const failedSeries = new Set();
function notify(text) { $('notice').textContent = text; }
function textElement(tag, text, className) {
    const el = document.createElement(tag); el.textContent = text;
    if (className) el.className = className;
    return el;
}
