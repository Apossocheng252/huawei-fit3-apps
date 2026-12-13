// 手表图片查看器 v3 - 卡片转盘 + 缩放页
// FIT 3 (408x480) Lite Wearable JS
export default {
    data: {
        // 选图页
        selIndex: 0,
        pageText: '1 / 8',
        imgList: [],
        // 缩放页
        inZoom: false,
        zoomSrc: '',
        zoomVal: 50,
        scale: 1.0,
        zw: 408,
        zh: 480,
        zx: 0,
        zy: 0
    },
    onInit() {
        this.imgList = [
            'common/pic1.jpg',
            'common/pic2.jpg',
            'common/pic3.jpg',
            'common/sample.jpg',
            'common/pic4.jpg',
            'common/pic5.jpg',
            'common/pic6.jpg',
            'common/pic7.jpg'
        ];
        this.pageText = '1 / 8';
    },
    onShow() {
        if (!this.inZoom && this.$refs.carousel) {
            this.$refs.carousel.rotation({ focus: true });
        }
    },
    onHide() {
        if (this.$refs.carousel) {
            this.$refs.carousel.rotation({ focus: false });
        }
        if (this.$refs.zoomSlider) {
            this.$refs.zoomSlider.rotation({ focus: false });
        }
    },
    onSelChange(e) {
        if (e && e.index !== undefined) {
            this.selIndex = e.index;
        }
        this.pageText = (this.selIndex + 1) + ' / 8';
    },
    enterZoom() {
        this.zoomSrc = this.imgList[this.selIndex];
        this.inZoom = true;
        this.resetZoomData();
        var self = this;
        setTimeout(function() {
            if (self.$refs.carousel) {
                self.$refs.carousel.rotation({ focus: false });
            }
            if (self.$refs.zoomSlider) {
                self.$refs.zoomSlider.rotation({ focus: true });
            }
        }, 50);
    },
    exitZoom() {
        this.inZoom = false;
        var self = this;
        setTimeout(function() {
            if (self.$refs.zoomSlider) {
                self.$refs.zoomSlider.rotation({ focus: false });
            }
            if (self.$refs.carousel) {
                self.$refs.carousel.rotation({ focus: true });
            }
        }, 50);
    },
    resetZoomData() {
        this.zoomVal = 50;
        this.scale = 1.0;
        this.zw = 408;
        this.zh = 480;
        this.zx = 0;
        this.zy = 0;
    },
    resetZoom(e) {
        if (e && e.stopPropagation) {
            e.stopPropagation();
        }
        this.resetZoomData();
    },
    // 表冠旋转 -> slider 值变化 -> 按方向增减缩放（双向）
    onZoomChange(e) {
        var v = this.zoomVal;
        if (e && e.value !== undefined) {
            v = e.value;
        } else if (e && e.progress !== undefined) {
            v = e.progress;
        }
        var oldVal = this.zoomVal;
        this.zoomVal = v;
        if (v > oldVal) {
            this.scale = Math.min(3.0, this.scale + 0.15);
        } else if (v < oldVal) {
            this.scale = Math.max(1.0, this.scale - 0.15);
        } else {
            return;
        }
        var sw = Math.round(408 * this.scale);
        var sh = Math.round(480 * this.scale);
        var px = (204 - this.zx) / this.zw;
        var py = (240 - this.zy) / this.zh;
        this.zw = sw;
        this.zh = sh;
        this.zx = Math.round(204 - px * sw);
        this.zy = Math.round(240 - py * sh);
        var minX = 408 - this.zw;
        var minY = 480 - this.zh;
        if (this.zx > 0) {
            this.zx = 0;
        }
        if (this.zx < minX) {
            this.zx = minX;
        }
        if (this.zy > 0) {
            this.zy = 0;
        }
        if (this.zy < minY) {
            this.zy = minY;
        }
    },
    // 滑动平移：上下左右滑一下，图片往滑动方向挪一格
    onSwipePan(e) {
        if (e && e.stopPropagation) {
            e.stopPropagation();
        }
        var dir = '';
        if (e && e.direction) {
            dir = e.direction;
        }
        var step = 60;
        var nzx = this.zx;
        var nzy = this.zy;
        if (dir === 'left' || dir === 'topLeft' || dir === 'bottomLeft') {
            nzx -= step;
        } else if (dir === 'right' || dir === 'topRight' || dir === 'bottomRight') {
            nzx += step;
        }
        if (dir === 'top' || dir === 'topLeft' || dir === 'topRight') {
            nzy -= step;
        } else if (dir === 'bottom' || dir === 'bottomLeft' || dir === 'bottomRight') {
            nzy += step;
        }
        var minX = 408 - this.zw;
        var minY = 480 - this.zh;
        if (nzx > 0) {
            nzx = 0;
        }
        if (nzx < minX) {
            nzx = minX;
        }
        if (nzy > 0) {
            nzy = 0;
        }
        if (nzy < minY) {
            nzy = minY;
        }
        this.zx = Math.round(nzx);
        this.zy = Math.round(nzy);
    }
};
