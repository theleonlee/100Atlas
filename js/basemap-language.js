// 僅轉換向量圖磚的中文名稱值；座標、幾何、日文及其他屬性原樣保留。
(function () {
    const convert = OpenCC.Converter({from: 'cn', to: 'tw'});
    const decode = new TextDecoder();
    const encode = new TextEncoder();
    function readVarint(bytes, cursor) {
        let value = 0, shift = 0, byte;
        do {
            if (cursor.pos >= bytes.length || shift > 49) throw new Error('Invalid tile varint');
            byte = bytes[cursor.pos++]; value += (byte & 127) * 2 ** shift; shift += 7;
        } while (byte & 128);
        return value;
    }
    function varint(value) {
        const result = [];
        do { const byte = value % 128; value = Math.floor(value / 128); result.push(byte | (value ? 128 : 0)); } while (value);
        return Uint8Array.from(result);
    }
    function join(parts) {
        const result = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
        let pos = 0;
        for (const part of parts) { result.set(part, pos); pos += part.length; }
        return result;
    }
    function fields(bytes) {
        const result = [], cursor = {pos: 0};
        while (cursor.pos < bytes.length) {
            const start = cursor.pos, tag = readVarint(bytes, cursor), wire = tag % 8;
            let data;
            if (wire === 2) {
                const length = readVarint(bytes, cursor), end = cursor.pos + length;
                if (end > bytes.length) throw new Error('Invalid tile field');
                data = bytes.subarray(cursor.pos, end); cursor.pos = end;
            } else if (wire === 0) {
                // Feature IDs may be uint64; skip their bytes without numeric conversion.
                while (cursor.pos < bytes.length && bytes[cursor.pos++] & 128) {}
            } else if (wire === 1) cursor.pos += 8;
            else if (wire === 5) cursor.pos += 4;
            else throw new Error('Unsupported tile field');
            result.push({tag, number: Math.floor(tag / 8), wire, data, raw: bytes.subarray(start, cursor.pos)});
        }
        return result;
    }
    const packed = field => join([varint(field.tag), varint(field.data.length), field.data]);
    function translateLayer(bytes) {
        const layer = fields(bytes);
        const keys = layer.filter(f => f.number === 3).map(f => decode.decode(f.data));
        const indexes = new Set();
        for (const feature of layer.filter(f => f.number === 2)) {
            for (const tags of fields(feature.data).filter(f => f.number === 2)) {
                const cursor = {pos: 0};
                while (cursor.pos < tags.data.length) {
                    const key = keys[readVarint(tags.data, cursor)], index = readVarint(tags.data, cursor);
                    if (key === 'name:zh' || key === 'name:zh-Hans' || key === 'name:zh_CN') indexes.add(index);
                }
            }
        }
        let index = 0;
        return join(layer.map(field => {
            if (field.number !== 4) return field.raw;
            if (!indexes.has(index++)) return field.raw;
            field.data = join(fields(field.data).map(value => {
                if (value.number !== 1) return value.raw;
                const text = decode.decode(value.data), traditional = convert(text);
                if (text === traditional) return value.raw;
                return packed({...value, data: encode.encode(traditional)});
            }));
            return packed(field);
        }));
    }
    function translateTile(buffer) {
        return join(fields(new Uint8Array(buffer)).map(field => {
            if (field.number !== 3) return field.raw;
            return packed({...field, data: translateLayer(field.data)});
        })).buffer;
    }
    window.AtlasBasemapLanguage = {translateTile, convert};
    maplibregl.addProtocol('atlas-zh', async (params, abortController) => {
        const response = await fetch(params.url.slice('atlas-zh://'.length), {signal: abortController.signal});
        if (!response.ok) throw new Error(`底圖載入失敗：${response.status}`);
        return {data: translateTile(await response.arrayBuffer())};
    });
})();
