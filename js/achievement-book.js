const progressDialog = $('progress-dialog');
const progressContent = $('progress-content');
const achievementTabs = [$('progress-tab'), $('achievement-tab')];
let selectedAchievement = null;
let shownAchievementState = '';
let recentAchievements = new Set();
let achievementNoticeTimer;
let achievementScroll = 0;
const previewAllBadges = location.hostname === '127.0.0.1'
    && new URLSearchParams(location.search).get('badges') === 'all';

function stampImage(achievement) {
    const image = document.createElement('img');
    image.className = 'stamp-image';
    image.alt = '';
    image.width = 72;
    image.height = 72;
    const suffix = achievement.unlocked || previewAllBadges ? '' : '-locked';
    image.src = `assets/achievements/${achievement.id}${suffix}.svg?v=badge-set-27`;
    return image;
}

function stampButton(achievement) {
    const button = textElement('button', '', achievement.unlocked ? 'stamp-button' : 'stamp-button stamp-locked');
    button.type = 'button';
    button.dataset.stamp = achievement.id;
    const caption = achievement.milestone ? `${achievement.goal} 處` : achievement.title;
    const status = achievement.unlocked ? '已解鎖' : '未解鎖';
    button.setAttribute('aria-label', `${achievement.title}，${status}`);
    button.append(stampImage(achievement), textElement('span', caption));
    button.onclick = () => {
        achievementScroll = progressContent.scrollTop;
        selectedAchievement = achievement.id;
        refreshAchievementBook();
        $('achievement-detail').querySelector('h3').focus();
        progressContent.scrollTop = 0;
    };
    return button;
}

function stampRow(achievements) {
    const row = textElement('div', '', 'stamp-row');
    row.append(...achievements.map(stampButton));
    return row;
}

function renderStampCollection(achievements) {
    const book = $('achievement-book');
    const hidden = achievements.filter(achievement => achievement.hidden);
    const hiddenById = new Map(hidden.map(achievement => [achievement.id, achievement]));
    const found = HIDDEN_ACHIEVEMENT_DISPLAY_ORDER.map(id => hiddenById.get(id))
        .filter(achievement => achievement && (previewAllBadges || achievement.unlocked));
    book.replaceChildren(textElement('p', `已解鎖 ${achievements.filter(item => item.unlocked).length}／${achievements.length}`, 'achievement-count'));
    for (const atlas of ATLAS_LIST) {
        const milestones = achievements.filter(item => item.series === atlas.id && item.milestone);
        if (!milestones.length) continue;
        book.append(textElement('h3', atlas.name), stampRow(milestones));
    }
    book.append(textElement('h3', '巡禮路線'), stampRow(achievements.filter(item => item.id === 'pilgrimage' || item.id === 'nakahechi')));
    const slots = stampRow(found);
    slots.classList.add('hidden-stamps');
    for (let i = found.length; i < hidden.length; i++) {
        const slot = textElement('div', '', 'stamp-slot');
        slot.setAttribute('aria-hidden', 'true');
        slots.append(slot);
    }
    book.append(textElement('h3', `隱藏成就 · 已發現 ${hidden.filter(item => item.unlocked).length}／${hidden.length}`), slots);
    if (failedSeries.size) book.append(textElement('p', '部分系列載入失敗，集章結果可能不完整。', 'detail-hint'));
}

function renderStampDetail(achievement) {
    const detail = $('achievement-detail');
    const back = textElement('button', '← 返回集章冊', 'stamp-back');
    back.type = 'button';
    back.onclick = () => {
        selectedAchievement = null;
        refreshAchievementBook();
        $('achievement-book').querySelector(`[data-stamp="${achievement.id}"]`).focus({preventScroll: true});
        progressContent.scrollTop = achievementScroll;
    };
    const heading = textElement('h3', achievement.title);
    heading.tabIndex = -1;
    const progress = achievement.available ? `目前 ${achievement.count}／${achievement.goal}` : '系列資料載入失敗';
    detail.replaceChildren(back, stampImage(achievement), heading, textElement('p', achievement.condition),
        textElement('p', achievement.unlocked ? `已解鎖 · ${progress}` : progress, 'achievement-detail-progress'));
    if (!achievement.hidden || !achievement.required.length) return;

    const groups = new Map();
    for (const place of achievement.required) {
        const series = place.atlas.name;
        if (!groups.has(series)) groups.set(series, []);
        groups.get(series).push(place);
    }
    for (const [series, places] of groups) {
        const list = textElement('ul', '', 'stamp-place-list');
        for (const place of places) {
            const number = achievement.id === 'editors-ten' ? `${String(placeNumber(place, place.atlas)).padStart(3, '0')} ` : '';
            list.append(textElement('li', number + displayPlaceName(place)));
        }
        detail.append(textElement('h4', series), list);
    }
}

function refreshAchievementBook() {
    const achievements = achievementProgress(state.places);
    const selected = achievements.find(item => item.id === selectedAchievement && (!item.hidden || item.unlocked || previewAllBadges));
    const previousFocus = document.activeElement.dataset.stamp;
    const detailHadFocus = $('achievement-detail').contains(document.activeElement);
    selectedAchievement = selected?.id ?? null;
    const signature = JSON.stringify([
        selectedAchievement, [...failedSeries],
        achievements.map(item => [item.id, item.available, item.count, item.unlocked])
    ]);
    if (shownAchievementState === signature) return;
    shownAchievementState = signature;
    $('achievement-book').hidden = Boolean(selected);
    $('achievement-detail').hidden = !selected;
    if (selected) {
        renderStampDetail(selected);
        if (detailHadFocus) $('achievement-detail').querySelector('h3').focus({preventScroll: true});
    } else {
        $('achievement-detail').replaceChildren();
        renderStampCollection(achievements);
        if (previousFocus || detailHadFocus) {
            const button = $('achievement-book').querySelector(`[data-stamp="${previousFocus}"]`);
            (button || $('achievement-panel')).focus({preventScroll: true});
        }
    }
}

function switchProgressTab(index) {
    achievementTabs.forEach((tab, tabIndex) => {
        const active = index === tabIndex;
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute('aria-selected', String(active));
        $(tab.getAttribute('aria-controls')).hidden = !active;
    });
    if (index === 1) refreshAchievementBook();
    progressContent.scrollTop = 0;
}

achievementTabs.forEach((tab, index) => {
    tab.onclick = () => {
        if (tab.getAttribute('aria-selected') !== 'true') switchProgressTab(index);
        tab.focus({preventScroll: true});
    };
    tab.onkeydown = event => {
        const next = {ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1}[event.key];
        if (next === undefined) return;
        event.preventDefault();
        if (next !== index) switchProgressTab(next);
        achievementTabs[next].focus();
    };
});

function isProgressBackdrop(event) {
    if (event.target !== progressDialog) return false;
    const {left, right, top, bottom} = progressDialog.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}

let progressPointerOnBackdrop = false;
progressDialog.addEventListener('pointerdown', event => {
    progressPointerOnBackdrop = isProgressBackdrop(event);
});
progressDialog.addEventListener('click', event => {
    if (progressPointerOnBackdrop && isProgressBackdrop(event)) progressDialog.close();
    progressPointerOnBackdrop = false;
});

function openProgressDialog(index = 0) {
    selectedAchievement = null;
    switchProgressTab(index);
    renderProgress();
    progressDialog.showModal();
    achievementTabs[index].focus();
}

function announceNewAchievements(before) {
    const unlocked = new Set(before.filter(item => item.unlocked).map(item => item.id));
    const fresh = achievementProgress(state.places).filter(item => item.unlocked && !unlocked.has(item.id));
    if (!fresh.length) return;
    const active = new Set([...recentAchievements, ...fresh.map(item => item.id)]);
    updateAchievementNotice(achievementProgress(state.places).filter(item => item.unlocked && active.has(item.id)));
}

function dismissAchievementNotice() {
    const notice = $('achievement-notice');
    if (notice.contains(document.activeElement)) $('overview').focus();
    clearTimeout(achievementNoticeTimer);
    notice.hidden = true;
    recentAchievements.clear();
}

function updateAchievementNotice(achievements) {
    clearTimeout(achievementNoticeTimer);
    if (!achievements.length) {
        dismissAchievementNotice();
        return;
    }
    recentAchievements = new Set(achievements.map(item => item.id));
    const names = achievements.map(item => item.title).join('、');
    $('achievement-notice-text').textContent = `已解鎖成就：${names}`;
    $('achievement-notice').hidden = false;
    achievementNoticeTimer = setTimeout(dismissAchievementNotice, 5000);
}

function reconcileAchievementNotice() {
    if (!recentAchievements.size) return;
    const remaining = achievementProgress(state.places).filter(item => item.unlocked && recentAchievements.has(item.id));
    if (remaining.length !== recentAchievements.size) updateAchievementNotice(remaining);
}

$('achievement-notice-open').onclick = () => {
    dismissAchievementNotice();
    openProgressDialog(1);
};
$('achievement-notice-close').onclick = dismissAchievementNotice;
