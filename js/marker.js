function markerFill(hex, opacity) {
    const number = Number.parseInt(hex.replace('#', ''), 16);
    return `rgba(${number >> 16}, ${(number >> 8) & 255}, ${number & 255}, ${opacity})`;
}
function markerStyle(p) { const status = record(p).status; return {radius: state.hoveredId === p.id ? 9 : 5.5, weight: state.hoveredId === p.id ? 3 : 1.5, color: '#fff', opacity: 1, fillColor: status === 'interested' ? '#ee4266' : COLORS[p.atlas.id], fillOpacity: status === 'incomplete' ? .4 : 1}; }

function createAtlasMarker(p) {
    const atlas = p.atlas;
    // 使用原生 Marker 承載圓點外觀，讓群聚外掛能平移至真實座標。
    const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({className: 'atlas-marker', iconSize: [24, 24], iconAnchor: [12, 12],
            html: '<span class="atlas-marker-dot"></span>'}),
        bubblingMouseEvents: false, keyboard: true, title: displayPlaceName(p), alt: displayPlaceName(p)
    });
    marker.setStyle = function (style) {
        this.atlasStyle = style;
        const dot = this.getElement()?.querySelector('.atlas-marker-dot');
        if (dot) {
            dot.style.width = `${style.radius * 2}px`; dot.style.height = `${style.radius * 2}px`;
            dot.style.borderWidth = `${style.weight}px`;
            dot.style.backgroundColor = markerFill(style.fillColor, style.fillOpacity);
        }
        return this;
    };
    marker.bringToFront = function () { return this.setZIndexOffset(markerPriority(p) * 1000); };
    marker.on('add', () => marker.setStyle(markerStyle(p)));
    marker.setStyle(markerStyle(p));
    marker.atlasId = atlas.id;
    marker.atlasClusterKey = clusterKey(p);
    markerLabels.add(p, marker);
    const popup = document.createElement('div');
    popup.append(textElement('b', displayPlaceName(p)));
    popup.append(textElement('div', [atlas.name, locationName(p)].filter(Boolean).join(' · '), 'popup-meta'));
    marker.bindPopup(popup, {closeButton: false, autoPan: false, className: 'marker-preview'});
    // 點擊一律開詳細資料；只在具有精準指標的裝置啟用 hover 簡介。
    marker.off('click');
    marker.on('mouseover', event => {
        const original = event.originalEvent;
        if (!window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches ||
            original?.pointerType === 'touch' || original?.sourceCapabilities?.firesTouchEvents) return;
        state.hoveredId = p.id;
        marker.setStyle(markerStyle(p));
        orderMarkers();
        marker.closeTooltip();
        marker.openPopup();
    });
    marker.on('mouseout', () => {
        if (state.hoveredId === p.id) state.hoveredId = null;
        marker.setStyle(markerStyle(p));
        orderMarkers();
        marker.closePopup();
    });
    marker.on('click', () => selectPlace(p, false, true));
    markers.set(p.id, marker);
    return marker;
}
