/* Kura 界面多语言
   默认中文 支持 English 和 日本語
   语言选择存在 localStorage 的 kura_lang */
(function () {
    const STORAGE_KEY = 'kura_lang'
    const LANGS = ['zh', 'en', 'ja']

    const DICT = {
        zh: {
            'stat.count': '{n} 张图片',
            'folder.all': '全部',
            'select.count': '已选 {n}',
            'action.selectAll': '全选',
            'action.download': '下载',
            'action.zip': '打包',
            'action.email': '邮箱',
            'action.push': '推送',
            'action.share': '分享',
            'preview.copy': '复制',
            'preview.save': '保存',
            'preview.email': '邮箱',
            'preview.push': '推送',
            'preview.share': '分享',

            'share.title': '扫码分享',
            'share.hintOne': '将生成 {name} 的限时分享链接',
            'share.hintMany': '将生成 {n} 张图片的限时分享链接',
            'share.ttl10m': '10 分钟',
            'share.ttl1h': '1 小时',
            'share.ttl1d': '1 天',
            'share.ttl7d': '7 天',
            'share.creating': '正在生成链接...',
            'share.expireAt': '过期时间 {time}',
            'share.copy': '复制链接',
            'share.downloadQr': '保存二维码',
            'share.close': '关闭',
            'share.copied': '分享链接已复制',
            'share.empty': '请先选择图片',
            'share.failed': '生成分享失败',
            'share.qrMissing': '未找到 public/qrcode.js',
            'share.qrFailed': '二维码生成失败',

            'push.title': '推送图片',
            'push.hintOne': '将把 {name} 推送到所选渠道',
            'push.hintMany': '将把 {n} 张图片推送到所选渠道',
            'push.notePlaceholder': '备注（可选）',
            'push.passwordPlaceholder': '密码',
            'push.send': '推送',
            'push.sending': '正在推送...',
            'push.cancel': '取消',
            'push.sent': '已推送到 {channels}',
            'push.partial': '部分成功 {ok} 失败 {fail}',
            'push.empty': '请先选择图片',
            'push.noChannels': '请至少选择一个推送渠道',
            'push.needPassword': '请输入密码',
            'push.failed': '推送失败',
            'push.errNotConfigured': '还没有配置推送渠道或密码',
            'push.errPassword': '密码错误',
            'push.errLocked': '密码错误次数过多 请十分钟后再试',
            'push.errTooMany': '一次推送的图片太多',
            'push.errTooLong': '文件路径过长 请少选几张',
            'push.errNoFiles': '文件不存在',

            'email.title': '发送到邮箱',
            'email.placeholder': 'you@example.com',
            'email.send': '发送',
            'email.cancel': '取消',
            'email.sending': '正在发送...',
            'email.sent': '已发送到 {to}',
            'email.invalid': '邮箱地址不正确',
            'email.failed': '发送失败',
            'email.empty': '请先选择图片',
            'email.hintOne': '将把 {name} 作为附件发送',
            'email.hintFew': '将把 {n} 张图片作为附件发送',
            'email.hintMany': '将把 {n} 张图片打包成 ZIP 发送',
            'email.passwordPlaceholder': '密码',
            'email.needPassword': '请输入密码',
            'email.errNotConfigured': '还没有配置发件邮箱',
            'email.errPassword': '密码错误',
            'email.errLocked': '密码错误次数过多 请十分钟后再试',
            'email.errTooMany': '一次发送的图片太多',
            'email.errNoFiles': '文件不存在',
            'email.errTooLarge': '附件太大 请少选几张',
            'email.errSend': '发送失败',
            'email.limit': '上限 {size}',
            'email.tooLarge': '图片太大 超过 {size} 上限',

            'toast.selectFirst': '请先选择图片',
            'toast.zipping': '正在打包 ZIP 请稍候...',
            'toast.zipFailed': '打包失败: {msg}',
            'toast.downloadingMany': '正在连续下载 {n} 张图片...',
            'toast.downloadFailed': '下载失败: {msg}',
            'toast.linkCopied': '链接已复制',
            'toast.copyFailed': '复制失败 请手动选择',
            'toast.wallpaperCleared': '已清除壁纸',
            'toast.wallpaperApplied': '已应用本地壁纸',

            'empty.title': '这里还没有图片',
            'empty.desc': '把图片放进下面的目录，刷新页面就能看到。',
            'empty.formats': '支持 png / jpg / gif / webp / avif / jpeg / bmp',

            'drawer.title': '主题外观',
            'drawer.theme': '视觉模式',
            'drawer.light': '纯净白',
            'drawer.dark': '深邃黑',
            'drawer.color': '色彩系统',
            'drawer.extract': '✨ 提取壁纸主色',
            'drawer.global': '🌌 全局色彩沉浸',
            'drawer.wallpaper': '沉浸壁纸',
            'drawer.wallpaperPlaceholder': '输入网络图片链接...',
            'drawer.chooseImage': '📁 选择图片',
            'drawer.removeWallpaper': '🚫 移除壁纸',
            'drawer.blur': '模糊度'
        },
        en: {
            'stat.count': '{n} images',
            'folder.all': 'All',
            'select.count': '{n} selected',
            'action.selectAll': 'Select all',
            'action.download': 'Download',
            'action.zip': 'ZIP',
            'action.email': 'Email',
            'action.push': 'Push',
            'action.share': 'Share',
            'preview.copy': 'Copy',
            'preview.save': 'Save',
            'preview.email': 'Email',
            'preview.push': 'Push',
            'preview.share': 'Share',

            'share.title': 'Share via QR',
            'share.hintOne': 'Creates a temporary link for {name}',
            'share.hintMany': 'Creates a temporary link for {n} images',
            'share.ttl10m': '10 mins',
            'share.ttl1h': '1 hour',
            'share.ttl1d': '1 day',
            'share.ttl7d': '7 days',
            'share.creating': 'Generating link...',
            'share.expireAt': 'Expires at {time}',
            'share.copy': 'Copy link',
            'share.downloadQr': 'Save QR',
            'share.close': 'Close',
            'share.copied': 'Share link copied',
            'share.empty': 'Select some images first',
            'share.failed': 'Failed to create share link',
            'share.qrMissing': 'public/qrcode.js not found',
            'share.qrFailed': 'Failed to render QR code',

            'push.title': 'Push images',
            'push.hintOne': 'Will push {name} to the selected channels',
            'push.hintMany': 'Will push {n} images to the selected channels',
            'push.notePlaceholder': 'Note (optional)',
            'push.passwordPlaceholder': 'Password',
            'push.send': 'Push',
            'push.sending': 'Pushing...',
            'push.cancel': 'Cancel',
            'push.sent': 'Pushed to {channels}',
            'push.partial': 'Sent {ok} failed {fail}',
            'push.empty': 'Select some images first',
            'push.noChannels': 'Select at least one channel',
            'push.needPassword': 'Enter the password',
            'push.failed': 'Push failed',
            'push.errNotConfigured': 'Push channels or password not configured',
            'push.errPassword': 'Wrong password',
            'push.errLocked': 'Too many wrong passwords try again in ten minutes',
            'push.errTooMany': 'Too many images at once',
            'push.errTooLong': 'Paths too long select fewer images',
            'push.errNoFiles': 'File not found',

            'email.title': 'Send to email',
            'email.placeholder': 'you@example.com',
            'email.send': 'Send',
            'email.cancel': 'Cancel',
            'email.sending': 'Sending...',
            'email.sent': 'Sent to {to}',
            'email.invalid': 'Invalid email address',
            'email.failed': 'Send failed',
            'email.empty': 'Select some images first',
            'email.hintOne': 'Will send {name} as an attachment',
            'email.hintFew': 'Will send {n} images as attachments',
            'email.hintMany': 'Will send {n} images as a ZIP',
            'email.passwordPlaceholder': 'Password',
            'email.needPassword': 'Enter the password',
            'email.errNotConfigured': 'Mail is not configured',
            'email.errPassword': 'Wrong password',
            'email.errLocked': 'Too many wrong passwords try again in ten minutes',
            'email.errTooMany': 'Too many images at once',
            'email.errNoFiles': 'File not found',
            'email.errTooLarge': 'Attachment too large select fewer images',
            'email.errSend': 'Send failed',
            'email.limit': 'Limit {size}',
            'email.tooLarge': 'Too large the limit is {size}',

            'toast.selectFirst': 'Select some images first',
            'toast.zipping': 'Packaging ZIP please wait...',
            'toast.zipFailed': 'Packaging failed: {msg}',
            'toast.downloadingMany': 'Downloading {n} images...',
            'toast.downloadFailed': 'Download failed: {msg}',
            'toast.linkCopied': 'Link copied',
            'toast.copyFailed': 'Copy failed select it manually',
            'toast.wallpaperCleared': 'Wallpaper removed',
            'toast.wallpaperApplied': 'Local wallpaper applied',

            'empty.title': 'No images yet',
            'empty.desc': 'Put images into the folder below and refresh the page.',
            'empty.formats': 'Supports png / jpg / gif / webp / avif / jpeg / bmp',

            'drawer.title': 'Appearance',
            'drawer.theme': 'Theme',
            'drawer.light': 'Light',
            'drawer.dark': 'Dark',
            'drawer.color': 'Color',
            'drawer.extract': '✨ Extract wallpaper color',
            'drawer.global': '🌌 Global tint',
            'drawer.wallpaper': 'Wallpaper',
            'drawer.wallpaperPlaceholder': 'Paste an image URL...',
            'drawer.chooseImage': '📁 Choose image',
            'drawer.removeWallpaper': '🚫 Remove wallpaper',
            'drawer.blur': 'Blur'
        },
        ja: {
            'stat.count': '{n} 枚の画像',
            'folder.all': 'すべて',
            'select.count': '{n} 件選択',
            'action.selectAll': 'すべて選択',
            'action.download': '保存',
            'action.zip': 'ZIP',
            'action.email': 'メール',
            'action.push': 'プッシュ',
            'action.share': '共有',
            'preview.copy': 'コピー',
            'preview.save': '保存',
            'preview.push': 'プッシュ',
            'preview.email': 'メール',
            'preview.share': '共有',

            'share.title': 'QR で共有',
            'share.hintOne': '{name} の期限付き共有リンクを作成します',
            'share.hintMany': '{n} 枚の期限付き共有リンクを作成します',
            'share.ttl10m': '10 分',
            'share.ttl1h': '1 時間',
            'share.ttl1d': '1 日',
            'share.ttl7d': '7 日',
            'share.creating': 'リンクを作成中...',
            'share.expireAt': '有効期限 {time}',
            'share.copy': 'リンクをコピー',
            'share.downloadQr': 'QR を保存',
            'share.close': '閉じる',
            'share.copied': '共有リンクをコピーしました',
            'share.empty': '先に画像を選んでください',
            'share.failed': '共有リンクの作成に失敗しました',
            'share.qrMissing': 'public/qrcode.js が見つかりません',
            'share.qrFailed': 'QR コードの生成に失敗しました',

            'push.title': '画像をプッシュ送信',
            'push.hintOne': '{name} を選択したチャネルに送信します',
            'push.hintMany': '{n} 枚を選択したチャネルに送信します',
            'push.notePlaceholder': 'メモ（任意）',
            'push.passwordPlaceholder': 'パスワード',
            'push.send': '送信',
            'push.sending': '送信中...',
            'push.cancel': 'キャンセル',
            'push.sent': '{channels} に送信しました',
            'push.partial': '成功 {ok} 失敗 {fail}',
            'push.empty': '先に画像を選んでください',
            'push.noChannels': '送信先を 1 つ以上選んでください',
            'push.needPassword': 'パスワードを入力してください',
            'push.failed': '送信に失敗しました',
            'push.errNotConfigured': '送信先またはパスワードが設定されていません',
            'push.errPassword': 'パスワードが違います',
            'push.errLocked': 'パスワードの誤りが多すぎます 10分後に再試行してください',
            'push.errTooMany': '一度に送る画像が多すぎます',
            'push.errTooLong': 'パスが長すぎます 枚数を減らしてください',
            'push.errNoFiles': 'ファイルが見つかりません',

            'email.title': 'メールで送信',
            'email.placeholder': 'you@example.com',
            'email.send': '送信',
            'email.cancel': 'キャンセル',
            'email.sending': '送信中...',
            'email.sent': '{to} に送信しました',
            'email.invalid': 'メールアドレスが正しくありません',
            'email.failed': '送信に失敗しました',
            'email.empty': '先に画像を選んでください',
            'email.hintOne': '{name} を添付して送信します',
            'email.hintFew': '{n} 枚を添付して送信します',
            'email.hintMany': '{n} 枚を ZIP にして送信します',
            'email.passwordPlaceholder': 'パスワード',
            'email.needPassword': 'パスワードを入力してください',
            'email.errNotConfigured': 'メールが設定されていません',
            'email.errPassword': 'パスワードが違います',
            'email.errLocked': 'パスワードの誤りが多すぎます 10分後に再試行してください',
            'email.errTooMany': '一度に送る画像が多すぎます',
            'email.errNoFiles': 'ファイルが見つかりません',
            'email.errTooLarge': '添付が大きすぎます 枚数を減らしてください',
            'email.errSend': '送信に失敗しました',
            'email.limit': '上限 {size}',
            'email.tooLarge': 'サイズが上限 {size} を超えています',

            'toast.selectFirst': '先に画像を選んでください',
            'toast.zipping': 'ZIP を作成しています しばらくお待ちください',
            'toast.zipFailed': 'ZIP の作成に失敗しました: {msg}',
            'toast.downloadingMany': '{n} 枚をダウンロードしています...',
            'toast.downloadFailed': 'ダウンロードに失敗しました: {msg}',
            'toast.linkCopied': 'リンクをコピーしました',
            'toast.copyFailed': 'コピーに失敗しました 手動で選択してください',
            'toast.wallpaperCleared': '壁紙を削除しました',
            'toast.wallpaperApplied': 'ローカル壁紙を適用しました',

            'empty.title': 'まだ画像がありません',
            'empty.desc': '下のフォルダに画像を入れてページを再読み込みしてください',
            'empty.formats': 'png / jpg / gif / webp / avif / jpeg / bmp に対応しています',

            'drawer.title': '外観',
            'drawer.theme': 'テーマ',
            'drawer.light': 'ライト',
            'drawer.dark': 'ダーク',
            'drawer.color': 'カラー',
            'drawer.extract': '✨ 壁紙からメインカラーを抽出',
            'drawer.global': '🌌 全体をカラーで染める',
            'drawer.wallpaper': '壁紙',
            'drawer.wallpaperPlaceholder': '画像の URL を入力...',
            'drawer.chooseImage': '📁 画像を選ぶ',
            'drawer.removeWallpaper': '🚫 壁紙を削除',
            'drawer.blur': 'ぼかし'
        }
    }

    const LABELS = { zh: '中', en: 'EN', ja: '日' }

    let current = localStorage.getItem(STORAGE_KEY)
    if (!DICT[current]) {
        current = 'zh'
    }

    /**
     * 取一条文案
     * @param {string} key
     * @param {Record<string, string | number>} [vars]
     * @returns {string}
     */
    function t(key, vars) {
        const table = DICT[current] || DICT.zh
        let text = table[key]

        if (text === undefined) {
            text = DICT.zh[key]
        }
        if (text === undefined) {
            return key
        }
        if (vars) {
            for (const name of Object.keys(vars)) {
                text = text.split('{' + name + '}').join(String(vars[name]))
            }
        }
        return text
    }

    /**
     * 翻译页面上所有带 data-i18n 的元素
     * @param {ParentNode} [root]
     */
    function apply(root) {
        const scope = root || document

        scope.querySelectorAll('[data-i18n]').forEach((el) => {
            el.textContent = t(el.dataset.i18n)
        })
        scope.querySelectorAll('[data-i18n-ph]').forEach((el) => {
            el.placeholder = t(el.dataset.i18nPh)
        })

        document.documentElement.lang = current === 'zh' ? 'zh-CN' : current

        const button = document.getElementById('lang-btn')
        if (button) {
            button.textContent = LABELS[current]
            button.title = 'Language'
        }
    }

    /**
     * 切换语言
     * @param {string} lang
     */
    function setLang(lang) {
        if (!DICT[lang] || lang === current) {
            return
        }
        current = lang
        localStorage.setItem(STORAGE_KEY, lang)
        apply()
        window.dispatchEvent(new CustomEvent('kura:langchange', { detail: { lang } }))
    }

    /** 按 中 → EN → 日 循环 */
    function cycleLang() {
        const next = LANGS[(LANGS.indexOf(current) + 1) % LANGS.length]
        setLang(next)
    }

    window.KuraI18n = {
        t,
        apply,
        setLang,
        cycleLang,
        getLang: () => current,
        LANGS
    }

    apply()
})()

