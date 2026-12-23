const ACHIEVEMENT_SERIES_ART = {
    taiwan100smallpeaks: 'hills', taiwan100peaks: 'peaks', japan100mountains: 'fuji',
    korea100mountains: 'crater', japan100castles: 'castle', japan100continuedcastles: 'walls'
};

const ACHIEVEMENTS = [
    {id: 'first', title: '全站第一站', hidden: true, art: 'pin', color: '#a74936', goal: 1,
        condition: '第一次將任一地標標記為「已完成」。'},
    ...ATLAS_LIST.filter(atlas => ACHIEVEMENT_SERIES_ART[atlas.id]).flatMap(atlas =>
        [10, 50, 100].map(goal => ({
            id: `${atlas.id}-${goal}`, title: `${atlas.name} ${goal} 處`, series: atlas.id,
            milestone: true, goal, art: ACHIEVEMENT_SERIES_ART[atlas.id], color: COLORS[atlas.id],
            condition: `累計完成 ${goal} 處${atlas.name}地標。`
        }))),
    {id: 'pilgrimage', title: '四國遍路', art: 'temple', color: COLORS.shikoku88,
        series: 'shikoku88', goal: 88, condition: '完成四國遍路全部 88 所。'},
    {id: 'nakahechi', title: '熊野古道中邊路', art: 'trail', color: COLORS.kumanoNakahechi,
        series: 'kumanoNakahechi', goal: 41, condition: '完成站內熊野古道中邊路全部 41 處。'},
    {id: 'outlying', title: '離島制霸', art: 'islets', color: '#356e69', goal: 4,
        ids: ['s097', 's098', 's099', 's100'], condition: '完成紅頭山、雲台山、太武山和蛇頭山。'},
    {id: 'ryukyu', title: '琉球制霸', art: 'ryukyu', color: '#346f73', goal: 5,
        prefectures: ['沖繩縣'], condition: '完成沖繩縣跨系列全部 5 處。'},
    {id: 'hokkaido', title: '北海道制霸', art: 'hokkaido', color: '#316789', goal: 14,
        prefectures: ['北海道'], condition: '完成北海道跨系列全部 14 處。'},
    {id: 'kyushu', title: '九州制霸', art: 'kyushu', color: '#86533f', goal: 37,
        prefectures: ['福岡縣', '佐賀縣', '長崎縣', '熊本縣', '大分縣', '宮崎縣', '鹿兒島縣'],
        condition: '完成九州七縣跨系列全部 37 處。沖繩另計。'},
    {id: 'shikoku', title: '四國制霸', art: 'shikoku', color: '#6a527e', goal: 105,
        prefectures: ['德島縣', '香川縣', '愛媛縣', '高知縣'], includePilgrimage: true,
        condition: '完成四國跨系列全部 105 處，含四國遍路 88 所。'},
    {id: 'summits', title: '三地之巔', art: 'summits', color: '#425d79', goal: 3,
        ids: ['tp001', 'jm072', 'km093'], condition: '完成玉山主峰、富士山和漢拏山。'},
    {id: 'editors-ten', title: '小百岳十選', art: 'seal', color: '#a6372d', goal: 10,
        ids: ['s001', 's005', 's011', 's034', 's035', 's041', 's056', 's072', 's082', 's099'],
        condition: '完成版主自選的 10 座小百岳，造訪順序不限。'},
    {id: 'banknotes', title: '鈔票上的山', art: 'banknote', color: '#376554', goal: 3,
        ids: ['tp027', 'tp001', 'tp008'],
        condition: '完成 500 元的大霸尖山、1,000 元的玉山主峰和 2,000 元的南湖大山。大霸尖山以抵達霸基計入。'}
];

const ACHIEVEMENT_REGION_SERIES = new Set(['japan100mountains', 'japan100castles', 'japan100continuedcastles']);
const HIDDEN_ACHIEVEMENT_DISPLAY_ORDER = [
    'first', 'summits', 'banknotes', 'editors-ten', 'outlying', 'hokkaido', 'shikoku', 'kyushu', 'ryukyu'
];

function achievementProgress(places) {
    const byId = new Map(places.map(place => [place.id, place]));
    const completed = new Set(places.filter(place => record(place).status === 'complete').map(place => place.id));
    return ACHIEVEMENTS.map(achievement => {
        const {id, series, goal, ids, prefectures, includePilgrimage} = achievement;
        const hidden = Boolean(achievement.hidden || ids || prefectures);
        let required = [];
        if (ids) required = ids.map(placeId => byId.get(placeId)).filter(Boolean);
        else if (prefectures) {
            required = places.filter(place => {
                const atlasId = place.atlas.id;
                if (atlasId === 'shikoku88') return includePilgrimage;
                return ACHIEVEMENT_REGION_SERIES.has(atlasId)
                    && (place.city || '').split('/').some(city => prefectures.includes(city.trim()));
            });
        } else if (series) required = places.filter(place => place.atlas.id === series);

        const count = id === 'first' ? completed.size : required.filter(place => completed.has(place.id)).length;
        const available = ids || prefectures ? required.length === goal : !series || !failedSeries.has(series);
        return {...achievement, hidden, required, count: Math.min(count, goal), available, unlocked: available && count >= goal};
    });
}
