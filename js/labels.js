// Labels stay attached to actual coordinates. At regional zooms, suppress
// overlapping names; hovering a marker still reveals its name at any zoom.
function createPlaceLabels(map) {
    const entries = [];
    let selectedId = null;
    function update() {
        const occupied = [];
        const size = map.getSize();
        const sorted = entries.slice().sort((a, b) =>
            Number(b.place.id === selectedId) - Number(a.place.id === selectedId));
        for (const {place, marker} of sorted) {
            const selected = place.id === selectedId;
            if (!map.hasLayer(marker) || (map.getZoom() < 9 && !selected)) {
                marker.closeTooltip(); continue;
            }
            const point = map.latLngToContainerPoint(marker.getLatLng());
            const width = Array.from(displayPlaceName(place)).length * 11 + 8;
            const rect = {left: point.x + 12, right: point.x + 12 + width,
                top: point.y - 10, bottom: point.y + 10};
            const outside = rect.right < 0 || rect.left > size.x || rect.bottom < 0 || rect.top > size.y;
            const overlaps = occupied.some(r => rect.left < r.right + 6 && rect.right > r.left - 6 && rect.top < r.bottom + 4 && rect.bottom > r.top - 4);
            if (outside || (overlaps && !selected)) marker.closeTooltip();
            else { marker.openTooltip(); occupied.push(rect); }
        }
    }
    let pending = false;
    function schedule() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; update(); }); }
    map.on('zoomend moveend layeradd layerremove', schedule);
    return {
        add(place, marker) {
            const name = document.createElement('span');
            name.textContent = displayPlaceName(place);
            marker.bindTooltip(name, {permanent: true, direction: 'right',
                offset: [10, 0], opacity: 1, className: 'atlas-marker-label'});
            marker.closeTooltip();
            marker.on('mouseover', () => marker.openTooltip());
            marker.on('mouseout', update);
            entries.push({place, marker});
        },
        refresh(id = null) { selectedId = id; update(); }
    };
}
