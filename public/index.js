const pageData = JSON.parse(document.getElementById('__page_data__').textContent);
const allUrls = Array.isArray(pageData.urls) ? pageData.urls : [];
const t = (key, vars) => window.KuraI18n.t(key, vars);

document.getElementById('user-name').textContent = pageData.title || 'Kura';

function renderStats() {
    document.getElementById('user-stats').textContent = t('stat.count', { n: allUrls.length });
}
renderStats();

// 配置了 logo 时替换内置 logo
if (pageData.logo) {
    const avatar = document.getElementById('user-avatar');
    const img = document.createElement('img');
    img.className = 'avatar-logo';
    img.src = pageData.logo;
    img.alt = '';
    avatar.textContent = '';
    avatar.appendChild(img);
}

// 从 /media/<目录名>/<相对路径> 还原图片 id
function idFromUrl(url) {
    return decodeURIComponent(url.slice(url.indexOf('/media/') + 7));
}

// ============================================================
// 网格渲染与入场动画
// ============================================================
const grid = document.getElementById('grid');
let loadedImgCount = 0;
let isGridReady = false;

/** 首屏预加载数量 同时作为入场动画的等待门槛 两处必须一致 */
const PRELOAD_COUNT = 50;
const targetLoadCount = Math.min(allUrls.length, PRELOAD_COUNT);

function triggerGridReady() {
    if (isGridReady) {
        return;
    }

    isGridReady = true;
    grid.classList.add('is-ready');

    setTimeout(() => {
        document.querySelectorAll('.sticker-card').forEach((card) => {
            card.style.transitionDelay = '';
        });
    }, 1500);
}

function onItemLoaded() {
    if (isGridReady) {
        return;
    }

    loadedImgCount++;

    if (loadedImgCount >= targetLoadCount) {
        triggerGridReady();
    }
}

function renderGrid() {
    const fragment = document.createDocumentFragment();
    allUrls.forEach((url, idx) => {
        const card = document.createElement('div');
        card.className = 'sticker-card';
        card.id = 'card-' + idx;
        if (idx < PRELOAD_COUNT) {
            card.style.transitionDelay = (idx * 0.02) + 's';
        }
        card.onclick = function () {
            handleCardClick(idx, this.querySelector('.sticker-img'));
        };

        const badge = document.createElement('div');
        badge.className = 'idx-badge';
        badge.textContent = idx + 1;

        const img = document.createElement('img');
        img.className = 'sticker-img';
        // 首屏这批立即加载 其余懒加载
        img.loading = idx < PRELOAD_COUNT ? 'eager' : 'lazy';
        img.decoding = 'async';
        img.src = url;
        img.onload = onItemLoaded;
        img.onerror = onItemLoaded;

        const overlay = document.createElement('div');
        overlay.className = 'sel-overlay';
        overlay.innerHTML = `
            <svg viewBox="0 0 24 24">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;

        card.appendChild(badge);
        card.appendChild(img);
        card.appendChild(overlay);
        fragment.appendChild(card);
    });
    grid.appendChild(fragment);

    if (targetLoadCount === 0) {
        triggerGridReady();
    }
}
renderGrid();

// 懒加载不加载视口外的图片 可能凑不满 targetLoadCount 这里兜底
setTimeout(triggerGridReady, 3000);

// ============================================================
// 目录筛选
// 只有一个目录时整条隐藏 有子目录时逐级下钻
// ============================================================
const folders = Array.isArray(pageData.folders) ? pageData.folders : [];
let currentFolder = '';

const folderBar = document.getElementById('folder-bar');
const folderCrumbs = document.getElementById('folder-crumbs');
const folderChips = document.getElementById('folder-chips');

// 目录多到放不下时 桌面端滚轮默认只滚竖向 这里转成横向
// 滚到头就停住 不接管页面滚动 否则会把目录栏顶出视野
folderChips.addEventListener('wheel', (event) => {
    if (folderChips.scrollWidth <= folderChips.clientWidth) {
        return;
    }
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
    }
    event.preventDefault();
    folderChips.scrollLeft += event.deltaY;
}, { passive: false });

// 两端渐隐 只在对应方向还有内容时出现
function updateChipFade() {
    const max = folderChips.scrollWidth - folderChips.clientWidth;
    folderChips.classList.toggle('can-left', folderChips.scrollLeft > 1);
    folderChips.classList.toggle('can-right', max > 1 && folderChips.scrollLeft < max - 1);
}

folderChips.addEventListener('scroll', updateChipFade, { passive: true });
window.addEventListener('resize', updateChipFade);

function matchesFolder(url) {
    if (!currentFolder) {
        return true;
    }
    return idFromUrl(url).startsWith(currentFolder + '/');
}

function childrenOf(parent) {
    const prefix = parent ? parent + '/' : '';
    return folders.filter((item) => {
        if (!item.path.startsWith(prefix)) {
            return false;
        }
        const rest = item.path.slice(prefix.length);
        return rest.length > 0 && !rest.includes('/');
    });
}

function renderFolderBar() {
    if (folders.length <= 1) {
        folderBar.style.display = 'none';
        return;
    }

    folderBar.style.display = '';

    folderCrumbs.textContent = '';
    const allBtn = document.createElement('button');
    allBtn.className = 'crumb' + (currentFolder ? '' : ' current');
    allBtn.textContent = t('folder.all');
    allBtn.onclick = () => setFolder('');
    folderCrumbs.appendChild(allBtn);

    if (currentFolder) {
        let acc = '';
        for (const seg of currentFolder.split('/')) {
            acc = acc ? `${acc}/${seg}` : seg;

            const sep = document.createElement('span');
            sep.className = 'crumb-sep';
            sep.textContent = '›';
            folderCrumbs.appendChild(sep);

            const btn = document.createElement('button');
            btn.className = 'crumb' + (acc === currentFolder ? ' current' : '');
            btn.textContent = seg;
            btn.onclick = () => setFolder(acc);
            folderCrumbs.appendChild(btn);
        }
    }

    folderChips.textContent = '';
    for (const child of childrenOf(currentFolder)) {
        const chip = document.createElement('button');
        chip.className = 'folder-chip';
        chip.appendChild(document.createTextNode(child.path.split('/').pop()));

        const count = document.createElement('span');
        count.className = 'folder-chip-count';
        count.textContent = child.count;
        chip.appendChild(count);

        chip.onclick = () => setFolder(child.path);
        folderChips.appendChild(chip);
    }

    updateChipFade();
}

function applyFolderFilter() {
    const cards = document.querySelectorAll('.sticker-card');
    cards.forEach((card, index) => {
        card.style.display = matchesFolder(allUrls[index]) ? '' : 'none';
    });
}

function setFolder(path) {
    currentFolder = path;
    applyFolderFilter();
    renderFolderBar();

    // 切换目录时清空选择
    if (isSelectMode) {
        selectedSet.clear();
        grid.classList.remove('bulk-select');
        document.querySelectorAll('.sticker-card.selected').forEach((el) => el.classList.remove('selected'));
        updateSelCount();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

renderFolderBar();

// ============================================================
// 多选状态
// ============================================================
let isSelectMode = false;
let selectedSet = new Set();
/** 打包和批量下载耗时较长 期间不允许再触发 */
let isDownloading = false;

function toggleSelectMode() {
    // 空图库不进入多选 否则操作栏会盖住空状态
    if (allUrls.length === 0) {
        showToast(t('empty.title'));
        return;
    }

    isSelectMode = !isSelectMode;
    const modeBtn = document.getElementById('mode-btn');
    const actionBar = document.getElementById('action-bar');
    if (isSelectMode) {
        modeBtn.classList.add('active');
        actionBar.classList.add('show');
    } else {
        modeBtn.classList.remove('active');
        actionBar.classList.remove('show');
        selectedSet.clear();

        // 退出多选后恢复逐张动画
        grid.classList.remove('bulk-select');

        const selectedCards = document.querySelectorAll('.sticker-card.selected');
        selectedCards.forEach((el) => {
            el.classList.remove('selected');
        });
    }
    updateSelCount();
}

// ============================================================
// 下载逻辑
// ============================================================

function buildDownloadUrl(idx, filename) {
    const params = new URLSearchParams({
        id: idFromUrl(allUrls[idx]),
        filename: filename || 'kura'
    });
    return '/api/download?' + params.toString();
}

function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    if (filename) {
        a.download = filename;
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

async function downloadOne(idx, filename) {
    const res = await fetch(buildDownloadUrl(idx, filename));
    if (!res.ok) {
        throw new Error('HTTP ' + res.status);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const finalName = getDownloadName(disposition, filename || 'kura');
    const blobUrl = URL.createObjectURL(blob);
    triggerDownload(blobUrl, finalName);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
}

function getDownloadName(disposition, fallbackName) {
    const matched = disposition.match(/filename\*=UTF-8''([^;]+)/i) || disposition.match(/filename="?([^";]+)"?/i);
    if (matched) {
        try {
            return decodeURIComponent(matched[1]);
        } catch (e) {
            return matched[1];
        }
    }
    return fallbackName;
}

async function downloadSelected(mode) {
    if (isDownloading) {
        return;
    }
    if (selectedSet.size === 0) {
        return showToast(t('toast.selectFirst'));
    }

    isDownloading = true;
    const indexes = Array.from(selectedSet);

    if (mode === 'zip') {
        showToast(t('toast.zipping'));
        try {
            const res = await fetch('/api/zip', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ids: indexes.map((i) => idFromUrl(allUrls[i])),
                    filename: 'kura'
                })
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.message || ('HTTP ' + res.status));
            }
            const blob = await res.blob();
            const blobUrl = URL.createObjectURL(blob);
            triggerDownload(blobUrl, 'kura.zip');
            setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
        } catch (err) {
            showToast(t('toast.zipFailed', { msg: err.message }));
        }
    } else {
        showToast(t('toast.downloadingMany', { n: indexes.length }));
        try {
            // 多文件下载串行触发
            for (let k = 0; k < indexes.length; k++) {
                await downloadOne(indexes[k], 'kura' + (k + 1));
                await new Promise(r => setTimeout(r, 250));
            }
        } catch (err) {
            showToast(t('toast.downloadFailed', { msg: err.message }));
        }
    }
    isDownloading = false;
    updateSelCount();
}

function handleCardClick(idx, imgElement) {
    if (isSelectMode) {
        grid.classList.remove('bulk-select');
        const card = document.getElementById('card-' + idx);
        if (selectedSet.has(idx)) {
            selectedSet.delete(idx);
            card.classList.remove('selected');
        } else {
            selectedSet.add(idx);
            card.classList.add('selected');
        }
        updateSelCount();
    } else {
        openPreview(idx, imgElement);
    }
}

function selectAll() {
    // 只对当前目录筛选出来的图片生效
    const visible = new Set();
    allUrls.forEach((url, i) => {
        if (matchesFolder(url)) visible.add(i);
    });

    const isAll = [...visible].every((i) => selectedSet.has(i));

    // 一次性批量更新选中状态
    grid.classList.add('bulk-select');

    visible.forEach((i) => {
        if (isAll) {
            selectedSet.delete(i);
        } else {
            selectedSet.add(i);
        }
    });

    const cards = document.querySelectorAll('.sticker-card');
    cards.forEach((card, i) => {
        if (!visible.has(i)) {
            return;
        }
        card.classList.toggle('selected', !isAll);
    });

    // 批量更新完就撤掉 恢复逐张动画 否则后续单点会一直没有过渡
    setTimeout(() => grid.classList.remove('bulk-select'), 120);

    updateSelCount();
}

function updateSelCount() {
    document.getElementById('sel-count').textContent = t('select.count', { n: selectedSet.size });
}

// ============================================================
// 通用文本复制
// ============================================================
async function copyText(text) {
    let copied = false;

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            copied = true;
        }
    } catch {
        copied = false;
    }

    // 非 HTTPS 或旧浏览器下退回 execCommand
    if (!copied) {
        const input = document.createElement('textarea');
        input.value = text;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        try {
            copied = document.execCommand('copy');
        } catch {
            copied = false;
        }
        document.body.removeChild(input);
    }

    return copied;
}

// ============================================================
// 扫码分享（HMAC 限时签名链接 + SVG 二维码）
// ============================================================
let shareTargets = [];
let shareTtl = 60;
let shareRequestToken = 0;

function openShareModal(indexes) {
    const list = Array.isArray(indexes) ? indexes : [...selectedSet];
    if (list.length === 0) {
        showToast(t('share.empty'));
        return;
    }

    shareTargets = list.map((i) => idFromUrl(allUrls[i]));

    const hint = document.getElementById('share-hint');
    if (shareTargets.length === 1) {
        hint.textContent = t('share.hintOne', { name: shareTargets[0].split('/').pop() });
    } else {
        hint.textContent = t('share.hintMany', { n: shareTargets.length });
    }

    document.querySelectorAll('.share-ttl-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.ttl) === shareTtl);
    });

    document.getElementById('share-overlay').classList.add('active');
    requestShareLink();
}

function sharePreview() {
    if (currentPreviewIdx < 0) {
        return;
    }
    openShareModal([currentPreviewIdx]);
}

function setShareTtl(minutes) {
    if (shareTtl === minutes) {
        return;
    }
    shareTtl = minutes;
    document.querySelectorAll('.share-ttl-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.ttl) === shareTtl);
    });
    requestShareLink();
}

function closeShareModal() {
    shareRequestToken += 1;
    document.getElementById('share-overlay').classList.remove('active');
}

function renderQrSvg(text) {
    const box = document.getElementById('share-qr');
    if (!box) {
        return;
    }
    if (typeof window.qrcode !== 'function') {
        box.textContent = t('share.qrMissing');
        return;
    }

    try {
        if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs['UTF-8']) {
            window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
        }
        const qr = window.qrcode(0, 'M');
        qr.addData(text);
        qr.make();

        const count = qr.getModuleCount();
        const margin = 4;
        const size = count + margin * 2;
        let pathData = '';

        for (let r = 0; r < count; r++) {
            for (let c = 0; c < count; c++) {
                if (qr.isDark(r, c)) {
                    pathData += `M${c + margin},${r + margin}h1v1h-1z`;
                }
            }
        }

        box.innerHTML =
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
            `<rect width="${size}" height="${size}" fill="#ffffff"/>` +
            `<path d="${pathData}" fill="#000000"/></svg>`;
    } catch {
        box.textContent = t('share.qrFailed');
    }
}

async function requestShareLink() {
    const token = ++shareRequestToken;
    const qrBox = document.getElementById('share-qr');
    const linkInput = document.getElementById('share-link');
    const expireEl = document.getElementById('share-expire');

    qrBox.textContent = t('share.creating');
    linkInput.value = '';
    expireEl.textContent = '';

    try {
        const res = await fetch('/api/share', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: shareTargets, ttlMinutes: shareTtl })
        });
        const data = await res.json().catch(() => ({}));
        if (token !== shareRequestToken) {
            return;
        }
        if (!res.ok || !data.ok) {
            qrBox.textContent = data.message || t('share.failed');
            return;
        }

        linkInput.value = data.url;
        const expireText = new Date(data.exp * 1000).toLocaleString();
        expireEl.textContent = t('share.expireAt', { time: expireText });
        renderQrSvg(data.url);
    } catch {
        if (token !== shareRequestToken) {
            return;
        }
        qrBox.textContent = t('share.failed');
    }
}

async function copyShareLink() {
    const text = document.getElementById('share-link').value;
    if (!text) {
        return;
    }
    const copied = await copyText(text);
    showToast(t(copied ? 'share.copied' : 'toast.copyFailed'));
}

function downloadShareQr() {
    const svg = document.querySelector('#share-qr svg');
    if (!svg) {
        return;
    }

    const raw = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
        const size = 600;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, size, size);
            ctx.drawImage(img, 0, 0, size, size);
            const pngUrl = canvas.toDataURL('image/png');
            triggerDownload(pngUrl, 'kura-share-qr.png');
        }
        URL.revokeObjectURL(url);
    };
    img.onerror = () => {
        URL.revokeObjectURL(url);
    };
    img.src = url;
}

// ============================================================
// 主动推送（LINE / 通用 Webhook）
// ============================================================
let pushTargets = [];
const pushChannels = Array.isArray(pageData.pushChannels) ? pageData.pushChannels : [];
let selectedPushChannels = new Set(pushChannels);
const CHANNEL_LABELS = { line: 'LINE', webhook: 'Webhook' };

if (pageData.pushEnabled && pushChannels.length > 0) {
    document.getElementById('push-btn').style.display = '';
    document.getElementById('preview-push-btn').style.display = '';
}

function renderPushChannels() {
    const box = document.getElementById('push-channels');
    box.textContent = '';

    for (const ch of pushChannels) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'push-chip' + (selectedPushChannels.has(ch) ? ' active' : '');
        btn.textContent = CHANNEL_LABELS[ch] || ch;
        btn.onclick = () => {
            if (selectedPushChannels.has(ch)) {
                selectedPushChannels.delete(ch);
            } else {
                selectedPushChannels.add(ch);
            }
            btn.classList.toggle('active', selectedPushChannels.has(ch));
        };
        box.appendChild(btn);
    }
}

function openPushModal(indexes) {
    const list = Array.isArray(indexes) ? indexes : [...selectedSet];
    if (list.length === 0) {
        showToast(t('push.empty'));
        return;
    }

    pushTargets = list.map((i) => idFromUrl(allUrls[i]));
    selectedPushChannels = new Set(pushChannels);
    renderPushChannels();

    const hint = document.getElementById('push-hint');
    if (pushTargets.length === 1) {
        hint.textContent = t('push.hintOne', { name: pushTargets[0].split('/').pop() });
    } else {
        hint.textContent = t('push.hintMany', { n: pushTargets.length });
    }

    document.getElementById('push-note').value = '';
    document.getElementById('push-overlay').classList.add('active');
    setTimeout(() => document.getElementById('push-password').focus(), 120);
}

function pushPreview() {
    if (currentPreviewIdx < 0) {
        return;
    }
    openPushModal([currentPreviewIdx]);
}

function closePushModal() {
    document.getElementById('push-overlay').classList.remove('active');
}

/** 服务端错误码对应的文案 */
const PUSH_ERRORS = {
    not_configured: 'push.errNotConfigured',
    bad_password: 'push.errPassword',
    locked: 'push.errLocked',
    empty: 'push.empty',
    no_files: 'push.errNoFiles',
    too_many: 'push.errTooMany',
    too_long: 'push.errTooLong',
    no_channels: 'push.noChannels',
    push_failed: 'push.failed'
};

async function submitPush() {
    const button = document.getElementById('push-submit');
    const passwordInput = document.getElementById('push-password');
    const noteInput = document.getElementById('push-note');

    // 正在推送时按钮是禁用的 回车不能绕过
    if (button.disabled) {
        return;
    }

    const channels = [...selectedPushChannels];
    if (channels.length === 0) {
        showToast(t('push.noChannels'));
        return;
    }

    const password = passwordInput.value;
    if (!password) {
        showToast(t('push.needPassword'));
        return;
    }

    button.disabled = true;
    button.textContent = t('push.sending');

    try {
        const res = await fetch('/api/push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ids: pushTargets,
                channels,
                note: noteInput.value.trim(),
                password
            })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.ok) {
            closePushModal();
            passwordInput.value = '';
            const okNames = (data.okChannels || []).map((c) => CHANNEL_LABELS[c] || c).join(' / ');
            const failNames = (data.failedChannels || []).map((c) => CHANNEL_LABELS[c] || c).join(' / ');
            if (failNames) {
                showToast(t('push.partial', { ok: okNames, fail: failNames }));
            } else {
                showToast(t('push.sent', { channels: okNames }));
            }
            if (isSelectMode) {
                toggleSelectMode();
            }
        } else {
            const key = PUSH_ERRORS[data.code];
            showToast(key ? t(key) : (data.message || t('push.failed')));
        }
    } catch (err) {
        showToast(t('push.failed'));
    } finally {
        button.disabled = false;
        button.textContent = t('push.send');
    }
}

// ============================================================
// 发送到邮箱
// 不超过 DIRECT_LIMIT 张时逐张作为附件 超过则打包成 ZIP
// ============================================================
let emailTargets = [];

/** 与服务端 DIRECT_LIMIT 保持一致 */
const DIRECT_LIMIT = 5;

if (pageData.emailEnabled) {
    document.getElementById('email-btn').style.display = '';
    document.getElementById('preview-email-btn').style.display = '';
}

function openEmailModal(indexes) {
    const list = Array.isArray(indexes) ? indexes : [...selectedSet];
    if (list.length === 0) {
        showToast(t('email.empty'));
        return;
    }

    emailTargets = list.map((i) => idFromUrl(allUrls[i]));

    const hint = document.getElementById('email-hint');
    const submit = document.getElementById('email-submit');

    let text;
    if (emailTargets.length === 1) {
        text = t('email.hintOne', { name: emailTargets[0].split('/').pop() });
    } else if (emailTargets.length <= DIRECT_LIMIT) {
        text = t('email.hintFew', { n: emailTargets.length });
    } else {
        text = t('email.hintMany', { n: emailTargets.length });
    }

    const limit = pageData.emailMaxBytes || 0;
    const raw = list.reduce((sum, i) => sum + ((pageData.sizes && pageData.sizes[i]) || 0), 0);
    // base64 编码后体积约为原始大小的 4/3
    const encoded = Math.ceil(raw * 4 / 3) + 4096;

    if (limit > 0) {
        text += ' · ' + t('email.limit', { size: formatSize(limit) });
    }

    if (limit > 0 && encoded > limit) {
        text = t('email.tooLarge', { size: formatSize(limit) });
        submit.disabled = true;
    } else {
        submit.disabled = false;
    }

    hint.textContent = text;

    document.getElementById('email-overlay').classList.add('active');
    setTimeout(() => document.getElementById('email-input').focus(), 120);
}

function emailPreview() {
    if (currentPreviewIdx < 0) {
        return;
    }
    openEmailModal([currentPreviewIdx]);
}

function closeEmailModal() {
    document.getElementById('email-overlay').classList.remove('active');
}

/** 服务端错误码对应的文案 */
const EMAIL_ERRORS = {
    not_configured: 'email.errNotConfigured',
    bad_password: 'email.errPassword',
    locked: 'email.errLocked',
    bad_email: 'email.invalid',
    no_ids: 'email.empty',
    too_many: 'email.errTooMany',
    no_files: 'email.errNoFiles',
    read_failed: 'email.errSend',
    too_large: 'email.errTooLarge',
    send_failed: 'email.errSend'
};

async function submitEmail() {
    const input = document.getElementById('email-input');
    const passwordInput = document.getElementById('email-password');
    const button = document.getElementById('email-submit');

    // 正在发送或附件超限时按钮是禁用的 回车不能绕过
    if (button.disabled) {
        return;
    }

    const to = input.value.trim();
    const password = passwordInput.value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        showToast(t('email.invalid'));
        return;
    }
    if (!password) {
        showToast(t('email.needPassword'));
        return;
    }

    button.disabled = true;
    button.textContent = t('email.sending');

    try {
        const res = await fetch('/api/email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: emailTargets, to, password })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.ok) {
            closeEmailModal();
            passwordInput.value = '';
            showToast(t('email.sent', { to }));
            if (isSelectMode) {
                toggleSelectMode();
            }
        } else {
            const key = EMAIL_ERRORS[data.code];
            showToast(key ? t(key) : (data.message || t('email.failed')));
        }
    } catch (err) {
        showToast(t('email.failed'));
    } finally {
        button.disabled = false;
        button.textContent = t('email.send');
    }
}

// ============================================================
// 预览模态框（FLIP 动画）
// ============================================================
const previewModal = document.getElementById('preview-modal');
const previewImg = document.getElementById('preview-img');
let currentSourceEl = null;
let previewTimeout = null;
let currentPreviewIdx = -1;

/**
 * 把字节数转成易读的大小
 * @param {number} bytes
 * @returns {string}
 */
function formatSize(bytes) {
    if (!bytes || bytes < 0) {
        return '';
    }
    if (bytes < 1024) {
        return bytes + ' B';
    }
    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(0) + ' KB';
    }
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

/**
 * 刷新 dock 左侧的图片信息 格式 尺寸 大小
 * @param {number} idx
 */
function renderPreviewMeta(idx) {
    const meta = document.getElementById('dock-meta');
    if (!meta || idx < 0) {
        return;
    }

    const id = idFromUrl(allUrls[idx]);
    const ext = (id.split('.').pop() || '').toUpperCase();
    const parts = [];

    if (ext) {
        parts.push(ext);
    }
    if (previewImg.naturalWidth > 0) {
        parts.push(`${previewImg.naturalWidth}×${previewImg.naturalHeight}`);
    }

    const size = pageData.sizes ? pageData.sizes[idx] : 0;
    const sizeText = formatSize(size);
    if (sizeText) {
        parts.push(sizeText);
    }

    meta.textContent = parts.join('  ·  ');
}

// 解码完成后补一次尺寸
previewImg.addEventListener('load', () => renderPreviewMeta(currentPreviewIdx));

function openPreview(idx, sourceElement) {
    if (previewTimeout) {
        clearTimeout(previewTimeout);
        previewTimeout = null;
    }
    currentSourceEl = sourceElement;
    currentPreviewIdx = idx;
    previewImg.src = allUrls[idx];
    renderPreviewMeta(idx);
    const rect = sourceElement.getBoundingClientRect();

    // 路径标签在图片上方居中
    const pathEl = document.getElementById('preview-path');
    pathEl.textContent = idFromUrl(allUrls[idx]);
    const pillHeight = pathEl.offsetHeight || 30;

    // 上方要给路径标签留位置 窗口较矮时按可用高度缩图
    const topGap = pillHeight + 12;
    const maxByHeight = Math.max(160, window.innerHeight - topGap * 2);
    const targetSize = Math.min(window.innerWidth * 0.9, window.innerHeight * 0.8, 600, maxByHeight);
    const targetLeft = (window.innerWidth - targetSize) / 2;
    const targetTop = Math.max(topGap, (window.innerHeight - targetSize) / 2 - 30);

    pathEl.style.top = Math.max(0, (targetTop - pillHeight) / 2) + 'px';

    previewImg.style.transition = 'none';
    previewImg.style.width = targetSize + 'px';
    previewImg.style.height = targetSize + 'px';
    previewImg.style.left = targetLeft + 'px';
    previewImg.style.top = targetTop + 'px';

    const scale = rect.width / targetSize;
    const tx = rect.left - targetLeft;
    const ty = rect.top - targetTop;

    previewImg.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;

    previewModal.classList.add('active');
    // 强制布局刷新
    void previewImg.offsetWidth;

    previewImg.style.transition = 'transform 0.4s cubic-bezier(0.2, 0.85, 0.3, 1)';
    previewImg.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
}

function closePreview() {
    previewModal.classList.remove('active');
    if (currentSourceEl) {
        const rect = currentSourceEl.getBoundingClientRect();
        const targetSize = parseFloat(previewImg.style.width);
        const targetLeft = parseFloat(previewImg.style.left);
        const targetTop = parseFloat(previewImg.style.top);
        const scale = rect.width / targetSize;
        const tx = rect.left - targetLeft;
        const ty = rect.top - targetTop;
        previewImg.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    }
    if (previewTimeout) {
        clearTimeout(previewTimeout);
    }
    previewTimeout = setTimeout(() => {
        if (!previewModal.classList.contains('active')) {
            currentSourceEl = null;
            // 关掉后释放 src 否则动图会在后台一直解码
            previewImg.removeAttribute('src');
        }
    }, 350);
}

async function copyPreviewLink() {
    const copied = await copyText(previewImg.src);
    showToast(t(copied ? 'toast.linkCopied' : 'toast.copyFailed'));
}

function downloadPreview() {
    if (currentPreviewIdx < 0) {
        return;
    }
    downloadOne(currentPreviewIdx, 'kura').catch((err) => {
        showToast(t('toast.downloadFailed', { msg: err.message }));
    });
}

// ============================================================
// 控制中心与色彩引擎
// 主题存在 localStorage 通过 CSS 变量生效
// ============================================================
const root = document.documentElement;

function openDrawer() {
    document.getElementById('drawer').classList.add('active');
    document.getElementById('drawer-overlay').classList.add('active');
}

function closeDrawer() {
    const drawer = document.getElementById('drawer');
    document.getElementById('drawer-overlay').classList.remove('active');
    drawer.classList.remove('active');
    // 拖拽时留下过内联 transform 不清掉的话 CSS 的收起状态不生效 会卡在半空
    drawer.style.transform = '';
    setTimeout(() => {
        drawer.style.transition = '';
    }, 300);
}

// ============================================================
// 控制中心拖拽（移动端）
// ============================================================
const drawerPanel = document.getElementById('drawer');
let drawerStartY = 0,
    drawerCurrentY = 0,
    isDrawerDragging = false;

drawerPanel.addEventListener('touchstart', (e) => {
    if (window.innerWidth > 768) {
        return;
    }
    drawerStartY = e.touches[0].clientY;

    const panelTop = drawerPanel.getBoundingClientRect().top;
    if (drawerStartY - panelTop <= 60) {
        isDrawerDragging = true;
        drawerPanel.style.transition = 'none';
    }
}, { passive: true });

drawerPanel.addEventListener('touchmove', (e) => {
    if (window.innerWidth > 768) {
        return;
    }

    const touchY = e.touches[0].clientY;
    const deltaY = touchY - drawerStartY;

    if (isDrawerDragging) {
        if (deltaY > 0) {
            drawerPanel.style.transform = `translateY(${deltaY}px)`;
            drawerCurrentY = deltaY;
        }
        if (e.cancelable) e.preventDefault();
        return;
    }
    if (drawerPanel.scrollTop <= 0 && deltaY > 0) {
        if (e.cancelable) e.preventDefault();
    }
}, { passive: false });

drawerPanel.addEventListener('touchend', () => {
    if (!isDrawerDragging) {
        return;
    }

    isDrawerDragging = false;
    drawerPanel.style.transition = 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)';

    if (drawerCurrentY > 80) {
        closeDrawer();
        setTimeout(() => { drawerPanel.style.transform = ''; drawerPanel.style.transition = ''; }, 300);
    } else {
        drawerPanel.style.transform = '';
        setTimeout(() => { drawerPanel.style.transition = ''; }, 300);
    }
    drawerCurrentY = 0;
});

function setBaseTheme(theme) {
    if (theme === 'dark') {
        root.classList.add('dark');
    } else {
        root.classList.remove('dark');
    }
    localStorage.setItem('kura_theme_mode', theme);
    document.getElementById('theme-light').classList.toggle('active', theme === 'light');
    document.getElementById('theme-dark').classList.toggle('active', theme === 'dark');
}

function setGlobalColor(h, s, l = '55%', saveManual = true, el = null) {
    if (isNaN(h) || isNaN(parseFloat(s))) {
        return;
    }

    root.style.setProperty('--t-h', h);
    root.style.setProperty('--t-s', s);
    root.style.setProperty('--t-l', l);
    document.getElementById('cp-inner').style.background = `hsl(${h}, ${s}, ${l})`;
    localStorage.setItem('kura_theme_hue', h);
    localStorage.setItem('kura_theme_sat', s);
    localStorage.setItem('kura_theme_lit', l);

    if (saveManual) {
        localStorage.setItem('kura_manual_h', h);
        localStorage.setItem('kura_manual_s', s);
        localStorage.setItem('kura_manual_l', l);

        if (isAutoColor) {
            toggleAutoColor(false);
        }
    }

    if (el) {
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
        el.classList.add('active');
    }
}

// 将原生 color input 的 HEX 转为 HSL
function handleCustomColor(hex) {
    let r = parseInt(hex.substr(1, 2), 16) / 255;
    let g = parseInt(hex.substr(3, 2), 16) / 255;
    let b = parseInt(hex.substr(5, 2), 16) / 255;
    let max = Math.max(r, g, b),
        min = Math.min(r, g, b);
    let h = 0,
        s = 0,
        l = (max + min) / 2;
    if (max != min) {
        let d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = (g - b) / d + (g < b ? 6 : 0);
                break;
            case g:
                h = (b - r) / d + 2;
                break;
            case b:
                h = (r - g) / d + 4;
                break;
        }
        h /= 6;
    }
    setGlobalColor(Math.round(h * 360) || 0, Math.max(Math.round(s * 100), 50) + '%', Math.round(l * 100) + '%');
    document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
}

let isGlobalColor = localStorage.getItem('kura_color_mode') === 'global';
const globalColorToggle = document.getElementById('global-color-toggle');
function toggleGlobalColorMode() {
    isGlobalColor = !isGlobalColor;
    if (isGlobalColor) {
        root.classList.add('global-color');
    } else {
        root.classList.remove('global-color');
    }
    localStorage.setItem('kura_color_mode', isGlobalColor ? 'global' : 'accent');
    globalColorToggle.classList.toggle('active', isGlobalColor);
}

// ============================================================
// 壁纸引擎
// 网络图存 URL 本地图存 IndexedDB
// ============================================================
let isAutoColor = localStorage.getItem('kura_auto_color') === 'true';
const wpLayer = document.getElementById('wallpaper-layer');
const autoToggle = document.getElementById('auto-color-toggle');

function updateBlur(val) {
    const px = Number(val) || 0;
    // 模糊为 0 时不挂滤镜
    root.style.setProperty('--wp-filter', px > 0 ? `blur(${px}px)` : 'none');
    document.getElementById('blur-val').textContent = px + 'px';
    localStorage.setItem('kura_wp_blur', px);
}

// 壁纸操作会延时生效 用序号丢弃过期的回调
let wallpaperToken = 0;
// 本地壁纸的 blob 地址 换掉时要释放 否则会一直占内存
let currentBlobUrl = null;

async function setWallpaper(url, isLocal = false) {
    if (!url) {
        return clearWallpaper();
    }

    const token = ++wallpaperToken;
    wpLayer.style.opacity = 0;
    setTimeout(() => {
        if (token !== wallpaperToken) {
            return;
        }
        const img = new Image();
        img.onload = () => {
            // 期间可能已经清除或换了别的壁纸 过期的回调不能再画
            if (token !== wallpaperToken) {
                return;
            }
            wpLayer.style.backgroundImage = `url(${JSON.stringify(url)})`;
            wpLayer.style.opacity = 1;
            if (isAutoColor) extractColorFromImage(url);

            // 新壁纸已经画上 旧的 blob 可以释放了
            if (url.startsWith('blob:')) {
                if (currentBlobUrl && currentBlobUrl !== url) {
                    URL.revokeObjectURL(currentBlobUrl);
                }
                currentBlobUrl = url;
            } else if (currentBlobUrl) {
                URL.revokeObjectURL(currentBlobUrl);
                currentBlobUrl = null;
            }
        };
        img.src = url;
    }, 400);
    if (!isLocal) {
        localStorage.setItem('kura_wp_url', url);
        localStorage.removeItem('kura_wp_local');
        document.getElementById('wp-url').value = url;
    }
}

function clearWallpaper() {
    const token = ++wallpaperToken;
    wpLayer.style.opacity = 0;
    setTimeout(() => {
        if (token !== wallpaperToken) {
            return;
        }
        wpLayer.style.backgroundImage = 'none';
        if (currentBlobUrl) {
            URL.revokeObjectURL(currentBlobUrl);
            currentBlobUrl = null;
        }
    }, 600);
    localStorage.removeItem('kura_wp_url');
    localStorage.removeItem('kura_wp_local');
    clearLocalBlob();
    document.getElementById('wp-url').value = '';
    showToast(t('toast.wallpaperCleared'));
}

function toggleAutoColor(forceState) {
    isAutoColor = forceState !== undefined ? forceState : !isAutoColor;
    localStorage.setItem('kura_auto_color', isAutoColor);
    if (isAutoColor) {
        autoToggle.classList.add('active');
        const currentBg = wpLayer.style.backgroundImage.replace(/^url\(["']?|["']?\)$/g, '');
        if (currentBg) {
            extractColorFromImage(currentBg);
        }
    } else {
        autoToggle.classList.remove('active');
        const mh = localStorage.getItem('kura_manual_h') || '210';
        const ms = localStorage.getItem('kura_manual_s') || '80%';
        const ml = localStorage.getItem('kura_manual_l') || '55%';
        setGlobalColor(mh, ms, ml, false);
    }
}

function extractColorFromImage(src) {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
        // 32x32 降采样提取主色
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }
        ctx.drawImage(img, 0, 0, 32, 32);
        let data;
        try {
            data = ctx.getImageData(0, 0, 32, 32).data;
        } catch (err) {
            // 跨域图片直接保留当前主题色
            return;
        }
        let maxScore = -1;
        let bestRGB = [59, 130, 246];
        // 从采样点中选择高饱和且亮度适中的颜色
        for (let i = 0; i < data.length; i += 16) {
            let r = data[i],
                g = data[i + 1],
                b = data[i + 2];
            let max = Math.max(r, g, b),
                min = Math.min(r, g, b);
            let l = (max + min) / 2 / 255;
            let s = max == min ? 0 : (l > 0.5 ? (max - min) / (510 - max - min) : (max - min) / (max + min));
            let score = (s * 100) - Math.abs(l - 0.5) * 100;
            if (score > maxScore) {
                maxScore = score;
                bestRGB = [r, g, b];
            }
        }
        // 转为 HSL 后写回 CSS 变量
        let r = bestRGB[0] / 255,
            g = bestRGB[1] / 255,
            b = bestRGB[2] / 255;
        let max = Math.max(r, g, b),
            min = Math.min(r, g, b);
        let h = 0,
            s = 0,
            l = (max + min) / 2;
        if (max != min) {
            let d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r:
                    h = (g - b) / d + (g < b ? 6 : 0);
                    break;
                case g:
                    h = (b - r) / d + 2;
                    break;
                case b:
                    h = (r - g) / d + 4;
                    break;
            }
            h /= 6;
        }
        // 最低饱和度限制为 50%
        setGlobalColor(Math.round(h * 360) || 0, Math.max(Math.round(s * 100), 50) + '%', Math.round(l * 100) + '%', false);
    };
    img.onerror = () => {
        // 加载失败不打断页面
    };
    img.src = src;
}

// ============================================================
// IndexedDB 本地壁纸存储
// 保存用户上传的原始 File
// ============================================================
function getDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open('KuraDB', 1);
        req.onupgradeneeded = e => {
            if (!e.target.result.objectStoreNames.contains('bg')) e.target.result.createObjectStore('bg');
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e);
    });
}

async function handleLocalWallpaper(e) {
    const file = e.target.files[0];
    if (!file) {
        return;
    }

    // 清空选择 否则再选同一张图不会触发 change
    e.target.value = '';

    const objUrl = URL.createObjectURL(file);
    setWallpaper(objUrl, true);
    localStorage.setItem('kura_wp_local', 'true');
    // 换成本地图后清掉之前记录的网络壁纸地址
    localStorage.removeItem('kura_wp_url');
    document.getElementById('wp-url').value = '';
    showToast(t('toast.wallpaperApplied'));
    try {
        const db = await getDB();
        db.transaction('bg', 'readwrite').objectStore('bg').put(file, 'bg_file');
    } catch (e) {
        // ignore
    }
}

async function loadLocalBlob() {
    try {
        const db = await getDB();
        return new Promise(r => {
            const req = db.transaction('bg', 'readonly').objectStore('bg').get('bg_file');
            req.onsuccess = () => r(req.result);
            req.onerror = () => r(null);
        });
    } catch (e) {
        return null;
    }
}

async function clearLocalBlob() {
    try {
        const db = await getDB();
        db.transaction('bg', 'readwrite').objectStore('bg').delete('bg_file');
    } catch (e) {
        // ignore
    }
}

let toastTimer = 0;

function showToast(msg) {
    const toastEl = document.getElementById('toast');
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    // 连续提示时重置计时 否则上一条的定时器会把这一条提前关掉
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
}

// 页面初始化
window.onload = async () => {
    const initTheme = localStorage.getItem('kura_theme_mode') || 'dark';
    setBaseTheme(initTheme);
    const blurVal = localStorage.getItem('kura_wp_blur') || '0';
    document.getElementById('blur-slider').value = blurVal;
    updateBlur(blurVal);

    if (isGlobalColor) {
        root.classList.add('global-color');
        globalColorToggle.classList.add('active');
    }
    if (isAutoColor) autoToggle.classList.add('active');

    const isLocal = localStorage.getItem('kura_wp_local');
    if (isLocal) {
        const blob = await loadLocalBlob();
        if (blob) {
            setWallpaper(URL.createObjectURL(blob), true);
        }
    } else {
        const url = localStorage.getItem('kura_wp_url');
        if (url) setWallpaper(url);
    }
};

// ============================================================
// 空状态
// 目录里没有图片时给出放置路径提示
// ============================================================
let emptyTitle = null;
let emptyDesc = null;
let emptyFormats = null;

if (allUrls.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <path d="M21 15l-5-5L5 21"></path>
        </svg>
    `;

    emptyTitle = document.createElement('h2');
    emptyTitle.textContent = t('empty.title');

    emptyDesc = document.createElement('p');
    emptyDesc.textContent = t('empty.desc');

    emptyFormats = document.createElement('p');
    emptyFormats.className = 'empty-formats';
    emptyFormats.textContent = t('empty.formats');

    const dirList = document.createElement('div');
    dirList.className = 'empty-dirs';

    for (const dir of (pageData.dirs || [])) {
        const code = document.createElement('code');
        code.textContent = dir;
        dirList.appendChild(code);
    }

    empty.append(icon, emptyTitle, emptyDesc, emptyFormats, dirList);
    document.body.appendChild(empty);
}

// ============================================================
// 切换语言后重渲染动态文案
// ============================================================
window.addEventListener('kura:langchange', () => {
    renderStats();
    renderFolderBar();
    updateSelCount();

    if (emptyTitle && emptyDesc) {
        emptyTitle.textContent = t('empty.title');
        emptyDesc.textContent = t('empty.desc');
        if (emptyFormats) {
            emptyFormats.textContent = t('empty.formats');
        }
    }
});

// ============================================================
// Esc 关闭当前打开的浮层
// ============================================================
window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') {
        return;
    }
    if (document.getElementById('push-overlay').classList.contains('active')) {
        closePushModal();
        return;
    }
    if (document.getElementById('share-overlay').classList.contains('active')) {
        closeShareModal();
        return;
    }
    if (previewModal.classList.contains('active')) {
        closePreview();
        return;
    }
    if (document.getElementById('email-overlay').classList.contains('active')) {
        closeEmailModal();
        return;
    }
    if (document.getElementById('drawer').classList.contains('active')) {
        closeDrawer();
    }
});

