// 看视频 - FIT3 (408x480) Lite Wearable JS,单页
// 事实边界:liteWearable 无 video 组件;@system.audio 是白名单能力,个人开发者
// 基本不可用。所以这里是「网络 JPEG 帧序列逐帧切换」,无声,没有音量可调——
// 表冠改作调播放进度(快进/快退)。不要在本文件里假装有声音。
// 引擎是 JerryScript ES6 子集:无 async/await/Promise,全回调式。
import fetch from '@system.fetch';

// ===== 集中常量:换服务器/用户只改这里 =====
var API_BASE = 'https://example.com';
var USER = 'example-user';
// 手表专用钥匙:网站加锁后手表靠它读数据/存进度,上传删除仍要网页登录。
// 图片组件带不了请求头,所以跟在网址里;模拟器网页副本会抹掉这一行。
var WATCH_Q = '&key=YOUR_WATCH_KEY';
var LIST_TIMEOUT_MS = 15000;   // 拉清单超时,超时给重试按钮,不无限转圈
var MAX_VIDEOS = 20;           // 清单上限,护住约 48KB 的 JS 内存
var MAX_FPS = 15;              // 服务端 fps 再高也钳到 15,防手表卡死
var CROWN_SEC_PER_STEP = 1;    // 表冠每步快进/快退秒数,真机手感不对改这里
var DEMO_FRAMES = 24;
var DEMO_FPS = 8;

function fmtTime(sec) {
    var s = Math.round(sec);
    if (s < 0) {
        s = 0;
    }
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : r);
}

function clampNum(v, lo, hi, dft) {
    var n = Number(v);
    if (!n || n !== n) {
        return dft;
    }
    if (n < lo) {
        return lo;
    }
    if (n > hi) {
        return hi;
    }
    return n;
}

function netFrameUrl(id, i) {
    return API_BASE + '/frame?user=' + USER +
        '&id=' + encodeURIComponent(id) + '&i=' + i + WATCH_Q;
}

function makeDemo() {
    return {
        id: '',
        title: '内置示例',
        meta: fmtTime(DEMO_FRAMES / DEMO_FPS) + ' · 无声 · 离线',
        cover: 'common/demo00.jpg',
        frames: DEMO_FRAMES,
        fps: DEMO_FPS,
        dur: DEMO_FRAMES / DEMO_FPS,
        local: true
    };
}

export default {
    data: {
        // 视图(三者互斥)
        showMsg: true,
        showList: false,
        inPlayer: false,
        // 提示页
        msgTitle: '正在找视频…',
        msgText: '向网站拉取清单',
        msgText2: '',
        showRetry: false,
        // 列表
        videos: [],
        selIndex: 0,
        pageText: '',
        listReady: false,
        loading: false,
        started: false,
        reqSeq: 0,
        // 播放
        curTitle: '',
        curId: '',
        curFrames: 1,
        curFps: 8,
        curDur: 0,
        curLocal: true,
        frameIdx: 0,
        frameSrc: '',
        nextSrc: '',
        playing: false,
        ended: false,
        playLabel: '继续',
        progW: 0,
        timeText: '',
        netHint: '',
        errShown: false,
        crownVal: 500,
        crownIgnore: false,
        timer: 0
    },

    onInit() {
        this.videos = [makeDemo()];
    },
    onShow() {
        if (!this.started) {
            this.started = true;
            this.retry();
            return;
        }
        if (this.showList) {
            this.focusCarousel();
        } else if (this.inPlayer) {
            this.focusCrown();
        }
    },
    onHide() {
        if (this.playing) {
            this.pausePlay();
        }
        this.unfocusAll();
    },
    onDestroy() {
        this.stopTimer();
    },

    // ===== 焦点(表冠)管理,按旧工程:切视图后延时 50ms 再抢焦点 =====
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
                if (self.showList && self.$refs.carousel) {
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
                if (self.inPlayer && self.$refs.crown) {
                    self.$refs.crown.rotation({ focus: true });
                }
            } catch (e) {
                console.info('focusCrown: ' + e);
            }
        }, 50);
    },

    // ===== 拉清单:@system.fetch,回调式,带超时和序号防旧回调 =====
    retry() {
        if (this.loading || this.inPlayer) {
            return;
        }
        this.showMsg = true;
        this.showList = false;
        this.showRetry = false;
        this.msgTitle = '正在找视频…';
        this.msgText = '向网站拉取清单';
        this.msgText2 = '等不及可先看示例';
        this.loadList();
    },
    loadList() {
        var self = this;
        this.loading = true;
        this.reqSeq = this.reqSeq + 1;
        var seq = this.reqSeq;
        setTimeout(function () {
            if (seq !== self.reqSeq || !self.loading) {
                return;
            }
            self.loading = false;
            self.reqSeq = self.reqSeq + 1; // 迟到的回调直接作废
            self.failMsg('联网超时', '检查手机蓝牙和网络', '也可以先看内置示例');
        }, LIST_TIMEOUT_MS);
        try {
            if (!fetch || typeof fetch.fetch !== 'function') {
                this.loading = false;
                this.failMsg('这台手表不能联网', '系统没有提供网络接口', '内置示例仍可播放');
                return;
            }
            fetch.fetch({
                url: API_BASE + '/list?user=' + USER + WATCH_Q,
                method: 'GET',
                responseType: 'text',
                success: function (response) {
                    if (seq !== self.reqSeq) {
                        return;
                    }
                    self.loading = false;
                    if (!response || response.code !== 200) {
                        self.failMsg('服务器没答应',
                            '状态码 ' + (response ? response.code : '?'),
                            '稍后再点重试');
                        return;
                    }
                    self.applyList(response.data);
                },
                fail: function (data, code) {
                    if (seq !== self.reqSeq) {
                        return;
                    }
                    self.loading = false;
                    console.info('list fetch fail code=' + code + ' data=' + data);
                    self.failMsg('联网失败', '检查手机蓝牙和网络',
                        '错误码 ' + code + ' · 可先看示例');
                }
            });
        } catch (e) {
            // 同步异常必须复位 loading,否则界面假死(华为论坛实测坑)
            this.loading = false;
            console.info('list fetch exception: ' + e);
            this.failMsg('联网出错', '网络接口抛了异常', '内置示例仍可播放');
        }
    },
    failMsg(title, t1, t2) {
        this.listReady = false;
        this.msgTitle = title;
        this.msgText = t1;
        this.msgText2 = t2;
        this.showRetry = true;
        if (!this.inPlayer) {
            this.showMsg = true;
            this.showList = false;
        }
    },
    applyList(raw) {
        var obj = null;
        try {
            obj = (typeof raw === 'string') ? JSON.parse(raw) : raw;
        } catch (e) {
            this.failMsg('清单看不懂', '服务器返回的不是有效数据', '稍后再点重试');
            return;
        }
        var src = (obj && obj.videos) ? obj.videos : [];
        var out = [];
        for (var i = 0; i < src.length && out.length < MAX_VIDEOS; i++) {
            var v = src[i];
            if (!v || v.id === undefined || v.id === null || !Number(v.frames)) {
                continue;
            }
            var frames = Math.round(clampNum(v.frames, 1, 200000, 1));
            var fps = clampNum(v.fps, 1, MAX_FPS, 8);
            var dur = Number(v.dur) > 0 ? Number(v.dur) : frames / fps;
            var title = String(v.title || '未命名');
            if (title.length > 12) {
                title = title.substring(0, 12);
            }
            out.push({
                id: String(v.id),
                title: title,
                meta: fmtTime(dur) + ' · 无声',
                // 封面就是第 0 帧的网络 URL;网络 image 未经官方确认,
                // 加载失败只是封面空白,标题照常、照样能点进去
                cover: netFrameUrl(String(v.id), 0),
                frames: frames,
                fps: fps,
                dur: dur,
                local: false
            });
        }
        if (out.length === 0) {
            this.failMsg('还没有视频', '先在网站上上传', '传好后点重试刷新');
            return;
        }
        out.push(makeDemo()); // 示例垫底,方便离线对照验播放
        this.videos = out;
        this.selIndex = 0;
        this.listReady = true;
        this.updatePageText();
        if (!this.inPlayer) {
            this.showMsg = false;
            this.showList = true;
            this.focusCarousel();
        }
    },

    // ===== 列表 =====
    updatePageText() {
        this.pageText = (this.selIndex + 1) + ' / ' + this.videos.length +
            ' · 左右滑 · 点封面播放';
    },
    onSelChange(e) {
        if (e && e.index !== undefined) {
            this.selIndex = e.index;
        }
        this.updatePageText();
    },
    openCurrent() {
        if (this.inPlayer) {
            return; // 卡片和封面都绑了点击,冒泡的第二次直接忽略
        }
        var v = this.videos[this.selIndex];
        if (v) {
            this.openVideo(v);
        }
    },
    playDemo() {
        if (!this.inPlayer) {
            this.openVideo(makeDemo());
        }
    },

    // ===== 播放:setInterval 切 image src,下层预加载下一帧 =====
    openVideo(v) {
        this.stopTimer();
        this.curTitle = v.title;
        this.curId = v.id;
        this.curFrames = v.frames;
        this.curFps = v.fps;
        this.curDur = v.dur;
        this.curLocal = v.local;
        this.frameIdx = 0;
        this.ended = false;
        this.netHint = '';
        this.errShown = false;
        this.crownVal = 500;
        this.crownIgnore = false;
        this.inPlayer = true;
        this.showMsg = false;
        this.showList = false;
        this.showFrame();
        this.startPlay();
        this.focusCrown();
    },
    srcOf(i) {
        if (this.curLocal) {
            return 'common/demo' + (i < 10 ? '0' + i : i) + '.jpg';
        }
        return netFrameUrl(this.curId, i);
    },
    showFrame() {
        this.frameSrc = this.srcOf(this.frameIdx);
        var n = this.frameIdx + 1;
        if (n > this.curFrames - 1) {
            n = this.curFrames - 1;
        }
        this.nextSrc = this.srcOf(n);
        this.progW = this.curFrames <= 1 ? 368 :
            Math.round(368 * this.frameIdx / (this.curFrames - 1));
        var t = fmtTime(this.frameIdx / this.curFps) + ' / ' +
            fmtTime(this.curDur) + ' · 表冠调进度';
        if (t !== this.timeText) {
            this.timeText = t;
        }
    },
    tick() {
        if (this.frameIdx >= this.curFrames - 1) {
            this.ended = true;
            this.pausePlay();
            return;
        }
        this.frameIdx = this.frameIdx + 1;
        this.showFrame();
    },
    startPlay() {
        this.stopTimer();
        this.playing = true;
        this.playLabel = '暂停';
        var self = this;
        this.timer = setInterval(function () {
            self.tick();
        }, Math.round(1000 / this.curFps));
    },
    pausePlay() {
        this.stopTimer();
        this.playing = false;
        this.playLabel = this.ended ? '重播' : '继续';
    },
    stopTimer() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = 0;
        }
    },
    togglePlay() {
        if (!this.inPlayer) {
            return;
        }
        if (this.playing) {
            this.pausePlay();
            return;
        }
        if (this.ended) {
            this.ended = false;
            this.frameIdx = 0;
            this.showFrame();
        }
        this.startPlay();
    },
    togglePlayBtn(e) {
        if (e && e.stopPropagation) {
            e.stopPropagation();
        }
        this.togglePlay();
    },
    backToList(e) {
        if (e && e.stopPropagation) {
            e.stopPropagation();
        }
        this.stopTimer();
        this.playing = false;
        this.inPlayer = false;
        if (this.listReady) {
            this.showList = true;
            this.showMsg = false;
            this.updatePageText();
            this.focusCarousel();
        } else {
            this.showMsg = true;
            this.showList = false;
            this.unfocusAll();
        }
    },
    onFrameError() {
        // 网络帧拿不到时只提示一次,不崩、不刷屏;进度照走,用户可返回
        if (!this.curLocal && !this.errShown) {
            this.errShown = true;
            this.netHint = '画面加载失败 · 检查网络';
        }
    },

    // ===== 表冠:隐形 slider 代理,按方向步进快进/快退 =====
    onCrown(e) {
        if (this.crownIgnore || !this.inPlayer) {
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
        if (d === 0) {
            return;
        }
        if (d > 5) {
            d = 5;
        }
        if (d < -5) {
            d = -5;
        }
        var idx = this.frameIdx + Math.round(d * CROWN_SEC_PER_STEP * this.curFps);
        if (idx < 0) {
            idx = 0;
        }
        if (idx > this.curFrames - 1) {
            idx = this.curFrames - 1;
        }
        this.frameIdx = idx;
        this.ended = false;
        if (!this.playing) {
            this.playLabel = '继续';
        }
        this.showFrame();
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
