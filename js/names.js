// 有既有編號時優先使用；三個山岳系列沿用原資料 ID 的序號，並非新增官方排名。
function placeNumber(place, atlas) {
    const id = atlas?.id || place.atlas?.id;
    if (id === 'korea100mountains') return null;
    if (place.official_no != null) return place.official_no;
    const prefixes = {taiwan100smallpeaks: 's', taiwan100peaks: 'tp', japan100mountains: 'jm'};
    const prefix = prefixes[id];
    if (!prefix) return null;
    const match = place.id.match(new RegExp(`^${prefix}(\\d+)$`));
    return match ? Number(match[1]) : null;
}

// Keep the Chinese display name separate from original-language names.
// `name` remains a fallback for records created before the bilingual fields.
function displayPlaceName(place) {
    return place.display_name || place.name_zh || place.name;
}

function placeNameDetails(place) {
    const rows = [];
    const fullName = place.name_zh || place.name;
    if (fullName !== displayPlaceName(place)) rows.push(['完整名稱', fullName]);
    const primary = new Set([displayPlaceName(place), fullName, place.name_jp, place.name_en, place.name_ko]);
    const aliases = new Set();
    for (const variant of place.name_variants || []) {
        const name = variant.name_zh || variant.name_jp || variant.name_ko || variant.name_en;
        if (!name || primary.has(name)) continue;
        const reading = name === variant.name_jp && !variant.of && name.match(/^(.+)（([ぁ-ゖァ-ヺー]+)）$/);
        if (reading && reading[1] === place.name_jp) continue;
        aliases.add(variant.of ? `${variant.of}：${name}` : name);
    }
    if (aliases.size) rows.push(['別名', [...aliases].join('、')]);
    const groups = new Map();
    for (const relation of place.name_relations || []) {
        if (relation.kind === '同一入選項目') continue; // Already shown in the full name.
        const name = relation.name_zh || relation.name_jp || relation.name_ko || relation.name_en;
        if (!name) continue;
        if (!groups.has(relation.kind)) groups.set(relation.kind, new Set());
        groups.get(relation.kind).add(name);
    }
    for (const [kind, names] of groups) rows.push([kind, [...names].join('、')]);
    return rows;
}

function alternatePlaceNames(place) {
    const seen = new Set();
    return [[place.name_en, 'en'], [place.name_jp, 'ja'], [place.name_ko, 'ko']]
        .filter(([name]) => name && !seen.has(name) && seen.add(name))
        .map(([name, lang]) => ({name, lang}));
}

function placeSearchText(place, atlas) {
    return [
        displayPlaceName(place), place.name, place.name_zh, place.name_jp, place.name_en, place.name_ko,
        ...(place.name_aliases || []), place.summit_name_zh, place.summit_name_jp,
        ...(place.name_variants || []).flatMap(v => [v.name_zh, v.name_jp, v.name_ko, v.name_en, v.of]),
        ...(place.name_relations || []).flatMap(v => [v.name_zh, v.name_jp, v.name_ko, v.name_en]),
        placeNumber(place, atlas), place.address, place.city, place.region_zh, place.region,
        atlas.name, atlas.detailName
    ].filter(value => value != null).join(' ').normalize('NFKC').toLocaleLowerCase().trim();
}
