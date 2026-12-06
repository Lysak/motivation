// Snow Animation Logic
class Snowflake {
    constructor(canvas) {
        this.canvas = canvas;
        this.reset();
        const height = canvas.height || window.innerHeight;
        this.y = Math.random() * height;
    }

    reset() {
        const width = this.canvas.width || window.innerWidth;
        this.x = Math.random() * width;
        this.y = -10;
        this.size = Math.random() * 2 + 1;
        this.speed = Math.random() * 0.5 + 0.3;
        this.opacity = Math.random() * 0.5 + 0.3;
        this.color = `rgba(255, 255, 255, ${this.opacity})`;
        this.wind = Math.random() * 0.3 - 0.15;
    }

    update() {
        this.y += this.speed;
        this.x += this.wind;

        if (this.y > this.canvas.height) {
            this.reset();
        }

        if (this.x < 0) {
            this.x = this.canvas.width;
        } else if (this.x > this.canvas.width) {
            this.x = 0;
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
}

class SnowAnimation {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.animationId = null;
        this.snowflakes = [];
        this.isRunning = false;
        this.flakeCount = 80;
        this.resizeHandler = null;
    }

    init() {
        if (!this.canvas) {
            this.canvas = document.createElement('canvas');
            this.canvas.id = 'advent-snow-canvas';

            // Check if already exists (though CSS handles styles now, we keep ID check)
            const existingCanvas = document.getElementById('advent-snow-canvas');
            if (existingCanvas) {
                this.canvas = existingCanvas;
            } else {
                document.body.appendChild(this.canvas);
            }

            this.ctx = this.canvas.getContext('2d');

            this.resizeHandler = () => {
                if (this.canvas) {
                    this.canvas.width = window.innerWidth;
                    this.canvas.height = window.innerHeight;
                }
            };

            this.resizeHandler();
            window.addEventListener('resize', this.resizeHandler);

            for (let i = 0; i < this.flakeCount; i++) {
                this.snowflakes.push(new Snowflake(this.canvas));
            }
        }
    }

    start() {
        if (!this.isRunning) {
            if (!this.canvas) {
                this.init();
            }
            this.isRunning = true;
            this.animate();
        }
    }

    stop() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        if (this.canvas && this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    destroy() {
        this.stop();
        if (this.resizeHandler) {
            window.removeEventListener('resize', this.resizeHandler);
        }
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.remove();
            this.canvas = null;
            this.ctx = null;
        }
    }

    animate() {
        if (!this.isRunning || !this.canvas || !this.ctx) return;

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        for (let i = 0; i < this.snowflakes.length; i++) {
            this.snowflakes[i].update();
            this.snowflakes[i].draw(this.ctx);
        }

        this.animationId = requestAnimationFrame(() => this.animate());
    }
}

let snowInstance = null;
let snowShouldRun = false;
let snowDisabled = false;
let snowChangedDuringLoad = false;
let snowSettingsReady = false;
const debugSnow = new URLSearchParams(window.location.search).get('debugSnow') === '1';

function syncSnowVisibility() {
    const month = new Date().getMonth();
    snowShouldRun = (debugSnow || month === 11 || month === 0 || month === 1) && !snowDisabled;
    if (snowSettingsReady && snowShouldRun && !document.hidden) {
        snowInstance.start();
    } else {
        snowInstance.stop();
    }
}

document.addEventListener('visibilitychange', syncSnowVisibility);

function initAdventSnow() {
    if (!snowInstance) {
        snowInstance = new SnowAnimation();
    }

    // Check preference from chrome.storage
    // Note: chrome.storage is async, so we wrap the start logic
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get({ snowDisabled: false, allAnimationsDisabled: false }, function (items) {
            if (chrome.runtime && chrome.runtime.lastError) return;
            const isSnowDisabled = items.snowDisabled;
            if (!snowChangedDuringLoad) snowDisabled = isSnowDisabled;
            snowSettingsReady = true;
            syncSnowVisibility();
        });
    } else {
        // Fallback for non-extension environment (local testing)
        // or if permissions are missing
        snowSettingsReady = true;
        syncSnowVisibility();
    }

    return snowInstance;
}

// Auto-start on load
initAdventSnow();

if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'sync' || !changes.snowDisabled) return;
        snowChangedDuringLoad = true;
        snowDisabled = Boolean(changes.snowDisabled.newValue);
        snowSettingsReady = true;
        syncSnowVisibility();
    });
}
