// 手边书 - FIT3 (408x480) Lite Wearable JS,单页小说阅读
// 沿用 WatchVideo 骨架:JS FA liteWearable,无 designWidth,@system.fetch 回调式,
// 表冠隐形 slider 代理 + 焦点管理。正文分页阅读,不依赖 native list 表冠滚动
// (海龟汤多版 native list / slider 滚动真机未确认):点正文下一页,表冠按方向
// 前后翻页,底部还有「上页」按钮兜底,表冠失灵也读得下去。
// 引擎是 JerryScript ES6 子集:无 async/await/Promise,全回调式。JS 内存约 48KB,
// 所以一次只拉一段(<=1600 字),书架钳 20 本,目录一批 30 章,字段全清洗钳制。
import fetch from '@system.fetch';

// ===== 集中常量:换服务器/用户只改这里 =====
var API_BASE = 'https://example.com';
var USER = 'example-user';
// 手表专用钥匙:网站加锁后手表靠它读数据/存进度,上传删除仍要网页登录。
// 图片组件带不了请求头,所以跟在网址里;模拟器网页副本会抹掉这一行。
var WATCH_Q = '&key=YOUR_WATCH_KEY';
var TIMEOUT_MS = 15000;    // 联网超时,超时给重试,不无限等
var MAX_BOOKS = 20;
var TOC_BATCH = 30;        // 目录每批章数(协议固定)
var TOC_PER_PAGE = 5;      // 目录一屏 5 章,行高 58px 好点
var MAX_TEXT = 1600;       // 一段正文钳制,护内存
var PROG_DELAY_MS = 3000;  // 进度同步防抖:连翻页只发最后一次
var DEMO_PART = 260;       // 示例故意切小段,离线也能验跨段
var DEFAULT_COVER = 'common/cover-default.jpg'; // 本地默认封面 144x192
// 字号三档:cols/rows 是本地分页估算(故意比屏幕容量保守,防字体度量不同把
// 最后一行裁掉)。正文区 376x356。真机若每页空太多/裁行,只调这里。
var FONT = [
    { px: 24, lh: 32, cols: 14, rows: 11, label: '字·小' },
    { px: 28, lh: 37, cols: 12, rows: 9, label: '字·中' },
    { px: 32, lh: 42, cols: 10, rows: 8, label: '字·大' }
];

// 内置示例:原创短篇三章,离线可验翻页/表冠/跨段跨章/目录/字号
var DEMO = [
    { t: '第一章 夜航的灯', text: '雾是从傍晚开始漫上来的。林澈把灯塔的门闩好，提着一盏小油灯，一级一级数着台阶往上走。九十七级，他数了三年，从来没有数错过。\n灯室里很安静，只有齿轮转动时轻轻的咔哒声。他擦亮透镜，点上灯，光柱便慢慢转起来，扫过黑沉沉的海面。远处有船鸣了一声笛，像是远远地打了个招呼。\n守塔的日子就是这样：白天补觉、晒网、给菜园浇水，晚上守着一盏灯，看它把光送到很远的地方。镇上的人说这活儿太孤单，林澈却觉得，海每天都不一样，风也不一样，怎么会孤单呢。\n今晚的雾却有些怪。光柱转到东南边的时候，总像被什么东西挡了一下，雾里浮着一小片更亮的白。他眯起眼睛看了很久，那片白既不散，也不走，就停在礁石群的外面。\n他翻开值班簿，写下：二十一点四十分，东南海面有不明亮斑。写完自己先笑了。值班簿用了三年，头一回写下天气以外的话。上一页还是妹妹寄来的信，他夹在里面，信上说，哥，等我放假，就去塔上陪你数台阶。\n半夜，风停了。楼下忽然传来轻轻的敲门声，三下，停一停，又三下。林澈握着油灯站在楼梯口，心跳得比齿轮还响。这座塔在海岛的最南边，退潮时才有一条小路通向镇子，而现在，正是涨潮的时候。' },
    { t: '第二章 雾里的人', text: '门外站着一个浑身湿透的老人，怀里抱着一只同样湿透的木匣子。老人说，他的船在礁石外头搁了浅，看见灯，就顺着光游了过来。\n林澈赶紧生火，煮了一锅姜汤。老人捧着碗，眼睛却一直望着灯室的方向。他说，年轻的时候，他也守过这座塔，那时候灯还烧煤油，透镜要两个人抬。\n木匣子里是一本旧航海日志，纸页被海水泡得发皱。老人一页一页翻给他看：哪一年冬天海面结了薄冰，哪一年夏天有鲸鱼在塔下停了三天，哪一夜大雾里，他听见有人在海上唱歌。\n“守塔的人都以为自己在看海，”老人说，“其实是海在陪我们。”\n天快亮的时候雾散了。礁石外头果然停着一条小渔船，船头挂着一盏小小的马灯，还在亮着。林澈这才明白，昨夜雾里那片更亮的白，就是它。\n退潮后，镇上的船把老人接走了。临走他把木匣子留在桌上，说日志该回家了。林澈站在塔下，看船越走越远，忽然觉得，九十七级台阶，今天好像没有那么长。' },
    { t: '第三章 数台阶的人', text: '妹妹是放暑假那天来的，背着一个大书包，书包里一半是作业，一半是镇上买的桃子。她一进门就问：哥，你说的那本日志呢？\n那天晚上，灯室里第一次有了两个人的说话声。妹妹趴在值班簿上，一笔一画地写：今天晴，风从南边来，塔上多了一个人。写完又在后面画了一只小小的船。\n光柱慢慢转着，扫过海面，扫过礁石，又扫回来。远处的货船鸣了一声笛，妹妹立刻站起来，朝着海面用力挥手，也不管人家看不看得见。\n“他们看得见灯就行了。”林澈说。\n“那灯也替我挥手了。”妹妹说得理直气壮。\n下楼的时候，她在前面一级一级数台阶，数到六十多级就乱了，干脆从头再数。林澈提着油灯跟在后面，第一次没有纠正她。\n塔还是那座塔，海还是那片海。只是从这一夜起，值班簿上的字，慢慢多起来了。（示例完，真正的书在网站上传后，回到书架刷新就能读。）' }
];

function clampInt(v, lo, hi, dft) {
    if (v === undefined || v === null || v === '') {
        return dft;
    }
    var n = Number(v);
    if (n !== n) {
        return dft;
    }
    n = Math.round(n);
    if (n < lo) {
        return lo;
    }
    if (n > hi) {
        return hi;
    }
    return n;
}

function cut(v, max, dft) {
    var s = (v === undefined || v === null) ? '' : String(v);
    if (!s) {
        s = dft;
    }
    return s.length > max ? s.substring(0, max) : s;
}

function fmtChars(n) {
    if (!n) {
        return '';
    }
    if (n >= 10000) {
        return ' · ' + (Math.round(n / 1000) / 10) + '万字';
    }
    return ' · ' + n + '字';
}

// 本地分页:返回每页起始字符下标。按行模拟,中文算 2 个半宽单位,ASCII 算 1,
// 换行断行。只存下标不存页文本,省内存。
function pageOffsets(text, f) {
    var offs = [];
    var n = text.length;
    var cap = f.cols * 2;
    var i = 0;
    while (i < n) {
        while (i < n && (text.charAt(i) === '\n' || text.charAt(i) === '\r')) {
            i++;
        }
        if (i >= n) {
            break;
        }
        offs.push(i);
        var lines = 0;
        var col = 0;
        while (i < n && lines < f.rows) {
            var ch = text.charAt(i);
            if (ch === '\r') {
                i++;
                continue;
            }
            if (ch === '\n') {
                i++;
                lines++;
                col = 0;
                continue;
            }
            var w = text.charCodeAt(i) < 128 ? 1 : 2;
            if (col + w > cap) {
                lines++;
                col = 0;
                continue; // 这个字放到下一行重新算
            }
            col += w;
            i++;
        }
    }
    return offs.length ? offs : [0];
}

// 封面:cv>0 才给网络小图 URL(240x320 JPEG,组件自己拉,JS 不下载字节),
// cv 缺失/0/坏值一律本地默认图。ArkUI.Lite 官方 image 只有
// click/longpress/swipe,没有 error 事件也没有 alt 占位,所以回退靠
// HML 里默认图垫底 + 这张叠在上面:网络图拉不到/没拉完时默认图仍在
// (前提是失败的 image 不画不透明空白,真机未确认,见 README 风险)。
function coverSrc(id, cv) {
    if (!cv) {
        return DEFAULT_COVER;
    }
    return API_BASE + '/cover?user=' + USER +
        '&id=' + encodeURIComponent(id) + '&v=' + cv + WATCH_Q;
}

function demoBook() {
    return {
        id: '', title: '夜航的灯', meta: '共3章 · 内置示例',
        prog: '离线可读 · 点开试翻页', chapters: DEMO.length,
        pc: 0, pp: 0, pg: 0, cv: 0, cover: DEFAULT_COVER, local: true
    };
}

export default {
    data: {
        // 视图(四者互斥)
        showMsg: true,
        showShelf: false,
        inReader: false,
        showToc: false,
        // 提示页
        msgTitle: '正在找书…',
        msgText: '向网站拉取书架',
        msgText2: '等不及可先看示例',
        showRetry: false,
        // 书架
        books: [],
        selIndex: 0,
        pageText: '书架',
        listReady: false,
        listLoading: false,
        started: false,
        reqSeq: 0,
        // 阅读(当前一段)
        curId: '',
        curTitle: '手边书',
        curLocal: true,
        totalCh: 0,
        c: 0,
        p: 0,
        parts: 1,
        chTitle: ' ',
        curText: '',
        offsets: [0],
        page: 0,
        bodyText: ' ',
        progText: ' ',
        fontIdx: 1,
        fontPx: 28,
        linePx: 37,
        fontLabel: '字·中',
        busy: false,
        lastTap: 0,
        // 阅读页浮层(加载/失败重试/到头提示)
        showOverlay: false,
        showOverlayBtn: false,
        overlayText: ' ',
        overlayBtn: '重试',
        overlayKind: '',
        rpC: 0, rpP: 0, rpPg: 0, rpLast: false, rpEnd: false,
        // 目录
        tocFrom: 0,
        tocPage: 0,
        tocItems: [],
        tocShow: [],
        tocInfo: '目录',
        tocWant: 0,
        showTocRetry: false,
        // 表冠与进度同步
        crownVal: 500,
        crownIgnore: false,
        progTimer: 0,
        progDirty: false,
        progBusy: false
    },

    onInit() {
        this.books = [demoBook()];
    },
    onShow() {
        if (!this.started) {
            this.started = true;
            this.retry();
            return;
        }
        if (this.showShelf) {
            this.focusCarousel();
        } else if (this.inReader || this.showToc) {
            this.focusCrown();
        }
    },
    onHide() {
        this.flushProgress();
        this.unfocusAll();
    },
    onDestroy() {
        if (this.progTimer) {
            clearTimeout(this.progTimer);
            this.progTimer = 0;
        }
    },

    // ===== 焦点(表冠)管理,同旧工程:切视图后延时 50ms 再抢焦点 =====
    unfocusAll() {
        try {
            if (this.$refs.carousel) {
                this.$refs.carousel.rotation({ focus: false });
            }
            if (this.$refs.crown) {
                this.$refs.crown.rotation({ focus: false });
            }
        } catch (e) {
            console.info('unfocus: ' + e);
        }
    },
    focusCarousel() {
        var self = this;
        setTimeout(function () {
            try {
                if (self.$refs.crown) {
                    self.$refs.crown.rotation({ focus: false });
                }
                if (self.showShelf && self.$refs.carousel) {
                    self.$refs.carousel.rotation({ focus: true });
                }
            } catch (e) {
                console.info('focusCarousel: ' + e);
            }
        }, 50);
    },
    focusCrown() {
        var self = this;
        setTimeout(function () {
            try {
                if (self.$refs.carousel) {
                    self.$refs.carousel.rotation({ focus: false });
                }
                if ((self.inReader || self.showToc) && self.$refs.crown) {
                    self.$refs.crown.rotation({ focus: true });
                }
            } catch (e) {
                console.info('focusCrown: ' + e);
            }
        }, 50);
    },

    // ===== 联网 GET JSON:@system.fetch 回调式,超时 + 序号防迟到回调 =====
    // err(title, detail) 如实带错误码;进度 POST 不走这里(不作废前台请求)
    getJson(url, ok, err) {
        var self = this;
        this.reqSeq = this.reqSeq + 1;
        var seq = this.reqSeq;
        var done = false;
        setTimeout(function () {
            if (done || seq !== self.reqSeq) {
                return;
            }
            done = true;
            self.reqSeq = self.reqSeq + 1; // 迟到的回调直接作废
            err('联网超时', '检查手机蓝牙和网络');
        }, TIMEOUT_MS);
        try {
            if (!fetch || typeof fetch.fetch !== 'function') {
                done = true;
                err('这台手表不能联网', '系统没有提供网络接口');
                return;
            }
            fetch.fetch({
                url: url,
                method: 'GET',
                responseType: 'text',
                success: function (response) {
                    if (done || seq !== self.reqSeq) {
                        return;
                    }
                    done = true;
                    if (!response || response.code !== 200) {
                        err('服务器没答应', '状态码 ' + (response ? response.code : '?'));
                        return;
                    }
                    var obj = null;
                    try {
                        obj = (typeof response.data === 'string') ?
                            JSON.parse(response.data) : response.data;
                    } catch (e) {
                        err('数据看不懂', '服务器返回的不是有效数据');
                        return;
                    }
                    if (!obj || typeof obj !== 'object') {
                        err('数据看不懂', '服务器返回的不是有效数据');
                        return;
                    }
                    ok(obj);
                },
                fail: function (data, code) {
                    if (done || seq !== self.reqSeq) {
                        return;
                    }
                    done = true;
                    console.info('fetch fail code=' + code + ' data=' + data);
                    err('联网失败', '错误码 ' + code + ' · 检查蓝牙和网络');
                }
            });
        } catch (e) {
            // 同步异常必须走 err 复位状态,否则界面假死(华为论坛实测坑)
            done = true;
            console.info('fetch exception: ' + e);
            err('联网出错', '网络接口抛了异常');
        }
    },

    // ===== 书架 =====
    retry() {
        if (this.listLoading || this.inReader || this.showToc) {
            return;
        }
        this.showMsg = true;
        this.showShelf = false;
        this.showRetry = false;
        this.msgTitle = '正在找书…';
        this.msgText = '向网站拉取书架';
        this.msgText2 = '等不及可先看示例';
        this.loadList();
    },
    loadList() {
        var self = this;
        this.listLoading = true;
        this.getJson(API_BASE + '/list?user=' + USER + WATCH_Q, function (obj) {
            self.listLoading = false;
            self.applyList(obj);
        }, function (t, d) {
            self.listLoading = false;
            self.failMsg(t, d, '也可以先看内置示例');
        });
    },
    failMsg(title, t1, t2) {
        this.listReady = false;
        this.msgTitle = title;
        this.msgText = t1;
        this.msgText2 = t2;
        this.showRetry = true;
        if (!this.inReader && !this.showToc) {
            this.showMsg = true;
            this.showShelf = false;
        }
    },
    applyList(obj) {
        var src = (obj && obj.books && obj.books.length) ? obj.books : [];
        var out = [];
        for (var i = 0; i < src.length && out.length < MAX_BOOKS; i++) {
            var b = src[i];
            if (!b || b.id === undefined || b.id === null || String(b.id) === '') {
                continue;
            }
            var chapters = clampInt(b.chapters, 0, 100000, 0);
            var pc = clampInt(b.pc, 0, 100000, 0);
            if (chapters > 0 && pc > chapters - 1) {
                pc = chapters - 1;
            }
            var pp = clampInt(b.pp, 0, 999, 0);
            var pg = clampInt(b.pg, 0, 999, 0);
            // cv 可能是递增号也可能是毫秒时间戳,上限留足;负数/坏值/缺失=0
            var cv = clampInt(b.cv, 0, 9999999999999, 0);
            out.push({
                id: String(b.id),
                title: cut(b.title, 18, '未命名'),
                meta: '共' + chapters + '章' + fmtChars(clampInt(b.chars, 0, 100000000, 0)),
                prog: (pc || pp || pg) ? '读到第' + (pc + 1) + '章 · 点开接着读' : '还没开始 · 点开读',
                chapters: chapters,
                pc: pc, pp: pp, pg: pg, cv: cv,
                cover: coverSrc(String(b.id), cv), local: false
            });
        }
        if (out.length === 0) {
            this.failMsg('书架还是空的', '先在网站上传小说', '传好后点重试刷新');
            return;
        }
        out.push(demoBook()); // 示例垫底,方便离线对照
        this.books = out;
        this.selIndex = 0;
        this.listReady = true;
        this.updatePageText();
        if (!this.inReader && !this.showToc) {
            this.showMsg = false;
            this.showShelf = true;
            this.focusCarousel();
        }
    },
    updatePageText() {
        this.pageText = (this.selIndex + 1) + ' / ' + this.books.length +
            ' · 左右滑 · 点卡片阅读';
    },
    onSelChange(e) {
        if (e && e.index !== undefined) {
            this.selIndex = clampInt(e.index, 0, this.books.length - 1, 0);
        }
        this.updatePageText();
    },
    openCurrent() {
        if (this.inReader || this.showToc) {
            return; // 卡片内层也绑了点击,冒泡的第二次直接忽略
        }
        var b = this.books[this.selIndex];
        if (b) {
            this.openBook(b);
        }
    },
    openDemo() {
        if (!this.inReader && !this.showToc) {
            this.openBook(demoBook());
        }
    },

    // ===== 阅读 =====
    openBook(b) {
        this.flushProgress(); // 上一本的进度先发出去
        this.curId = b.id;
        this.curTitle = b.title;
        this.curLocal = b.local;
        this.totalCh = b.chapters;
        this.c = b.pc;
        this.p = b.pp;
        this.parts = 1;
        this.chTitle = b.title;
        this.curText = '';
        this.offsets = [0];
        this.page = 0;
        this.bodyText = ' ';
        this.progText = ' ';
        this.busy = false;
        this.crownVal = 500;
        this.crownIgnore = false;
        this.inReader = true;
        this.showMsg = false;
        this.showShelf = false;
        this.showToc = false;
        this.focusCrown();
        if (!b.local && b.chapters === 0) {
            this.overlay('这本书还没有章节\n先在网站上传内容', '知道了', 'ok');
            return;
        }
        this.loadPart(b.pc, b.pp, b.pg, false, false);
    },
    overlay(text, btn, kind) {
        this.overlayText = text;
        this.overlayBtn = btn || '重试';
        this.overlayKind = kind || '';
        this.showOverlayBtn = !!kind;
        this.showOverlay = true;
    },
    hideOverlay() {
        this.showOverlay = false;
        this.showOverlayBtn = false;
        this.overlayKind = '';
    },
    overlayTap() {
        if (this.overlayKind === 'read') {
            this.loadPart(this.rpC, this.rpP, this.rpPg, this.rpLast, this.rpEnd);
        } else {
            this.hideOverlay();
        }
    },
    // 拉一段正文。last=落到本段最后一页(往回翻);endCh=要本章最末尾
    // (从下一章开头往回翻:先拉 p=0 知道 parts,再拉最后一段)
    loadPart(c, p, pg, last, endCh) {
        this.rpC = c; this.rpP = p; this.rpPg = pg;
        this.rpLast = last; this.rpEnd = endCh;
        if (this.curLocal) {
            var dc = clampInt(c, 0, DEMO.length - 1, 0);
            var ch = DEMO[dc];
            var parts = Math.ceil(ch.text.length / DEMO_PART);
            var dp = endCh ? parts - 1 : clampInt(p, 0, parts - 1, 0);
            this.displayPart(dc, dp, parts, DEMO.length, ch.t,
                ch.text.substring(dp * DEMO_PART, (dp + 1) * DEMO_PART), pg, last);
            return;
        }
        var self = this;
        this.busy = true;
        this.overlay('正在加载…', '', '');
        this.getJson(API_BASE + '/read?user=' + USER +
            '&id=' + encodeURIComponent(this.curId) + '&c=' + c + '&p=' + p + WATCH_Q,
        function (obj) {
            self.busy = false;
            var rc = clampInt(obj.c, 0, 100000, c);
            var rp = clampInt(obj.p, 0, 999, p);
            var rparts = clampInt(obj.parts, 1, 1000, 1);
            var total = clampInt(obj.total, 0, 100000, 0) || self.totalCh;
            if (endCh && rp < rparts - 1) {
                self.loadPart(rc, rparts - 1, 0, true, false);
                return;
            }
            var text = (typeof obj.text === 'string') ? obj.text : '';
            if (text.length > MAX_TEXT) {
                text = text.substring(0, MAX_TEXT);
            }
            self.displayPart(rc, rp, rparts, total,
                cut(obj.title, 18, '第' + (rc + 1) + '章'),
                text || '（这一段暂无内容）', pg, last);
        }, function (t, d) {
            self.busy = false;
            self.overlay(t + '\n' + d, '重试', 'read');
        });
    },
    displayPart(c, p, parts, total, title, text, pg, last) {
        this.c = c;
        this.p = p;
        this.parts = parts;
        if (total > 0) {
            this.totalCh = total;
        }
        this.chTitle = title;
        this.curText = text;
        this.offsets = pageOffsets(text, FONT[this.fontIdx]);
        this.page = last ? this.offsets.length - 1 :
            clampInt(pg, 0, this.offsets.length - 1, 0);
        this.hideOverlay();
        this.showPage();
        this.queueProgress();
    },
    showPage() {
        var start = this.offsets[this.page];
        var end = (this.page + 1 < this.offsets.length) ?
            this.offsets[this.page + 1] : this.curText.length;
        while (end > start && (this.curText.charAt(end - 1) === '\n' ||
                this.curText.charAt(end - 1) === '\r')) {
            end--;
        }
        this.bodyText = this.curText.substring(start, end) || ' ';
        this.progText = '第' + (this.c + 1) + '/' + (this.totalCh || '?') + '章' +
            (this.parts > 1 ? ' · 第' + (this.p + 1) + '/' + this.parts + '段' : '') +
            ' · ' + (this.page + 1) + '/' + this.offsets.length + '页';
    },
    tapNext() {
        // 正文 div 和 text 都绑了点击,300ms 内只翻一次,防冒泡跳页
        var now = Date.now();
        if (now - this.lastTap < 300) {
            return;
        }
        this.lastTap = now;
        this.turn(1);
    },
    prevBtn() {
        this.turn(-1);
    },
    turn(dir) {
        if (!this.inReader || this.busy || this.showOverlay) {
            return;
        }
        if (dir > 0) {
            if (this.page < this.offsets.length - 1) {
                this.page++;
                this.showPage();
                this.queueProgress();
            } else if (this.p + 1 < this.parts) {
                this.loadPart(this.c, this.p + 1, 0, false, false);
            } else if (this.totalCh > 0 && this.c + 1 < this.totalCh) {
                this.loadPart(this.c + 1, 0, 0, false, false);
            } else {
                this.overlay('已经是最后一章了', '知道了', 'ok');
            }
        } else {
            if (this.page > 0) {
                this.page--;
                this.showPage();
                this.queueProgress();
            } else if (this.p > 0) {
                this.loadPart(this.c, this.p - 1, 0, true, false);
            } else if (this.c > 0) {
                this.loadPart(this.c - 1, 0, 0, true, true);
            } else {
                this.overlay('已经是开头了', '知道了', 'ok');
            }
        }
    },
    cycleFont() {
        if (this.busy) {
            return;
        }
        var at = this.offsets[this.page] || 0; // 记住当前页首字,换字号尽量不丢位置
        this.fontIdx = (this.fontIdx + 1) % FONT.length;
        var f = FONT[this.fontIdx];
        this.fontPx = f.px;
        this.linePx = f.lh;
        this.fontLabel = f.label;
        this.offsets = pageOffsets(this.curText, f);
        var pg = 0;
        for (var i = 0; i < this.offsets.length; i++) {
            if (this.offsets[i] <= at) {
                pg = i;
            }
        }
        this.page = pg;
        this.showPage();
        this.queueProgress();
    },
    backToShelf() {
        this.flushProgress();
        this.inReader = false;
        this.showToc = false;
        this.busy = false;
        this.hideOverlay();
        if (this.listReady) {
            this.showShelf = true;
            this.showMsg = false;
            this.updatePageText();
            this.focusCarousel();
        } else {
            this.showMsg = true;
            this.showShelf = false;
            this.unfocusAll();
        }
    },

    // ===== 目录:一批 30 章,一屏 5 章按钮选,不塞几百章进内存 =====
    openToc() {
        if (this.busy) {
            return;
        }
        this.flushProgress();
        this.inReader = false;
        this.showToc = true;
        this.hideOverlay();
        var from = Math.floor(this.c / TOC_BATCH) * TOC_BATCH;
        this.focusCrown();
        this.loadToc(from, Math.floor((this.c - from) / TOC_PER_PAGE));
    },
    loadToc(from, wantPage) {
        this.tocFrom = from;
        this.tocWant = wantPage;
        this.showTocRetry = false;
        if (this.curLocal) {
            var items = [];
            for (var i = 0; i < DEMO.length; i++) {
                items.push({ i: i, t: DEMO[i].t });
            }
            this.tocItems = items;
            this.tocPage = wantPage;
            this.showTocPage();
            return;
        }
        var self = this;
        this.busy = true;
        this.tocShow = [];
        this.tocInfo = '正在拉目录…';
        this.getJson(API_BASE + '/chapters?user=' + USER +
            '&id=' + encodeURIComponent(this.curId) + '&from=' + from + WATCH_Q,
        function (obj) {
            self.busy = false;
            var total = clampInt(obj.total, 0, 100000, 0);
            if (total > 0) {
                self.totalCh = total;
            }
            self.tocFrom = clampInt(obj.from, 0, 100000, from);
            var src = (obj.items && obj.items.length) ? obj.items : [];
            var out = [];
            for (var i = 0; i < src.length && out.length < TOC_BATCH; i++) {
                if (!src[i]) {
                    continue;
                }
                var idx = clampInt(src[i].i, 0, 100000, self.tocFrom + i);
                out.push({ i: idx, t: cut(src[i].t, 12, '第' + (idx + 1) + '章') });
            }
            self.tocItems = out;
            self.tocPage = wantPage;
            self.showTocPage();
            if (out.length === 0) {
                self.tocInfo = '这一批没有章节';
            }
        }, function (t, d) {
            self.busy = false;
            self.tocInfo = t + ' · ' + d;
            self.showTocRetry = true;
        });
    },
    tocRetry() {
        this.loadToc(this.tocFrom, this.tocWant);
    },
    showTocPage() {
        var pages = Math.max(1, Math.ceil(this.tocItems.length / TOC_PER_PAGE));
        this.tocPage = clampInt(this.tocPage, 0, pages - 1, 0);
        var show = [];
        var s = this.tocPage * TOC_PER_PAGE;
        for (var i = s; i < this.tocItems.length && show.length < TOC_PER_PAGE; i++) {
            var it = this.tocItems[i];
            show.push({
                i: it.i,
                label: (it.i + 1) + '  ' + it.t + (it.i === this.c ? ' ·在读' : '')
            });
        }
        this.tocShow = show;
        this.tocInfo = '共' + (this.totalCh || '?') + '章' +
            (this.tocItems.length ?
                ' · 第' + (this.tocFrom + 1) + '-' +
                (this.tocFrom + this.tocItems.length) + '章' : '');
    },
    tocTurn(dir) {
        if (this.busy || !this.showToc) {
            return;
        }
        var pages = Math.max(1, Math.ceil(this.tocItems.length / TOC_PER_PAGE));
        var np = this.tocPage + dir;
        if (np >= 0 && np < pages) {
            this.tocPage = np;
            this.showTocPage();
        } else {
            this.tocBatch(dir, dir > 0 ? 0 : 99);
        }
    },
    tocBatch(dir, wantPage) {
        if (this.busy || !this.showToc) {
            return;
        }
        var from = this.tocFrom + dir * TOC_BATCH;
        if (from < 0) {
            this.tocInfo = '已经是第一批了 · 共' + (this.totalCh || '?') + '章';
            return;
        }
        if (this.totalCh > 0 && from >= this.totalCh) {
            this.tocInfo = '已经是最后一批了 · 共' + this.totalCh + '章';
            return;
        }
        this.loadToc(from, wantPage || 0);
    },
    tocPrev() { this.tocTurn(-1); },
    tocNext() { this.tocTurn(1); },
    tocPrevBatch() { this.tocBatch(-1, 0); },
    tocNextBatch() { this.tocBatch(1, 0); },
    tocTap(idx) {
        if (!this.showToc || this.busy) {
            return; // 行和文字都绑了点击,第二次已不在目录页
        }
        var it = this.tocShow[clampInt(idx, 0, this.tocShow.length - 1, 0)];
        if (!it) {
            return;
        }
        this.showToc = false;
        this.inReader = true;
        this.focusCrown();
        this.loadPart(it.i, 0, 0, false, false);
    },
    backToReader() {
        this.showToc = false;
        this.inReader = true;
        this.busy = false;
        this.focusCrown();
    },

    // ===== 进度同步:防抖 POST,失败静默不打扰阅读 =====
    queueProgress() {
        if (this.curLocal || !this.curId) {
            return;
        }
        this.progDirty = true;
        if (this.progTimer) {
            clearTimeout(this.progTimer);
        }
        var self = this;
        this.progTimer = setTimeout(function () {
            self.progTimer = 0;
            self.sendProgress();
        }, PROG_DELAY_MS);
    },
    flushProgress() {
        if (this.progTimer) {
            clearTimeout(this.progTimer);
            this.progTimer = 0;
        }
        if (this.progDirty) {
            this.sendProgress();
        }
    },
    sendProgress() {
        if (!this.progDirty || this.curLocal || !this.curId) {
            this.progDirty = false;
            return;
        }
        if (this.progBusy) {
            this.queueProgress(); // 上一次还没回来,过会儿再发最新位置
            return;
        }
        this.progDirty = false;
        this.progBusy = true;
        var self = this;
        var done = function () {
            self.progBusy = false;
            if (self.progDirty) {
                self.queueProgress();
            }
        };
        try {
            if (!fetch || typeof fetch.fetch !== 'function') {
                done();
                return;
            }
            fetch.fetch({
                url: API_BASE + '/progress?user=' + USER +
                    '&id=' + encodeURIComponent(this.curId) +
                    '&c=' + this.c + '&p=' + this.p + '&pg=' + this.page + WATCH_Q,
                method: 'POST',
                data: '',
                responseType: 'text',
                success: done,
                fail: function (data, code) {
                    console.info('progress fail code=' + code);
                    done();
                }
            });
        } catch (e) {
            console.info('progress exception: ' + e);
            done();
        }
    },

    // ===== 表冠:隐形 slider 代理,只按方向步进(每事件一页,不怕步长未知跳页) =====
    onCrown(e) {
        if (this.crownIgnore || (!this.inReader && !this.showToc)) {
            return;
        }
        var v;
        if (e && e.value !== undefined) {
            v = e.value;
        } else if (e && e.progress !== undefined) {
            v = e.progress;
        } else {
            return;
        }
        var d = v - this.crownVal;
        this.crownVal = v;
        if (d !== 0) {
            if (this.inReader) {
                this.turn(d > 0 ? 1 : -1);
            } else {
                this.tocTurn(d > 0 ? 1 : -1);
            }
        }
        // 快撞到 slider 两端就悄悄回中,免得表冠转到头失灵
        if (v < 150 || v > 850) {
            var self = this;
            this.crownIgnore = true;
            this.crownVal = 500;
            setTimeout(function () {
                self.crownIgnore = false;
            }, 120);
        }
    }
};
