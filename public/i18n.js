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
            'preview.copy': '复制',
            'preview.save': '保存',

            'action.email': '发送到邮箱',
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
            'preview.copy': 'Copy',
            'preview.save': 'Save',

            'action.email': 'Send to email',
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
            'action.download': 'ダウンロード',
            'action.zip': 'ZIP 保存',
            'preview.copy': 'コピー',
            'preview.save': '保存',

            'action.email': 'メールで送信',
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

