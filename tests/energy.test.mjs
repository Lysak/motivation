import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

function createPage({ hidden = false, settings = {}, birthday = '2000-12-06', time = '2026-12-06T12:00:00Z', deferSettings = false } = {}) {
    const handlers = {};
    const classes = new Set();
    const intervals = new Map();
    const frames = new Map();
    const storageListeners = [];
    const pendingReads = [];
    const elements = Object.fromEntries(['date', 'year', 'milliseconds', 'dob-template', 'age-template'].map(id => [id, {
        style: {}, textContent: '', addEventListener() {},
    }]));
    const context2d = { clearRect: vi.fn(), beginPath() {}, arc() {}, fill() {} };
    const document = {
        hidden,
        body: {
            appendChild() {},
            classList: {
                add: name => classes.add(name),
                toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
            },
        },
        addEventListener: (name, fn) => (handlers[name] ||= []).push(fn),
        getElementById: id => elements[id] || null,
        querySelector: () => ({ addEventListener() {} }),
        createElement: () => ({ getContext: () => context2d }),
    };
    let now = Date.parse(time);
    let nextId = 1;
    class Clock extends Date {
        constructor(...args) { super(...(args.length ? args : [now])); }
        static now() { return now; }
    }
    const globals = {
        document, Date: Clock, URLSearchParams,
        window: { location: { search: '' }, innerWidth: 800, innerHeight: 600, addEventListener() {} },
        localStorage: { getItem: () => birthday ? String(Date.parse(`${birthday}T00:00:00Z`)) : null },
        chrome: { storage: { sync: { get: (defaults, callback) => { const result = { ...defaults, ...settings }; if (deferSettings) pendingReads.push(() => callback(result)); else callback(result); } }, onChanged: { addListener: fn => storageListeners.push(fn) } } },
        setInterval: (fn, delay) => { const id = nextId++; intervals.set(id, { fn, delay }); return id; },
        clearInterval: id => intervals.delete(id),
        requestAnimationFrame: fn => { const id = nextId++; frames.set(id, fn); return id; },
        cancelAnimationFrame: id => frames.delete(id),
    };
    if (settings.__readError) {
        globals.chrome.runtime = { lastError: { message: 'Storage unavailable' } };
        globals.chrome.storage.sync.get = (defaults, callback) => callback(undefined);
    }
    function emit(name) { for (const fn of handlers[name] || []) fn(); }
    function setHidden(value) { document.hidden = value; emit('visibilitychange'); }
    function load(path) { runInNewContext(readFileSync(path, 'utf8'), globals); }
    return { classes, context2d, elements, intervals, frames, emit, setHidden, load, finishReads: () => pendingReads.forEach(fn => fn()), changeSettings: (changes, area = 'sync') => storageListeners.forEach(fn => fn(changes, area)), setTime: value => { now = Date.parse(value); } };
}

describe('new tab energy lifecycle', () => {
    it('shows the saved age and keeps snow stopped when settings cannot be read', () => {
        const page = createPage({ settings: { __readError: true } });
        page.load('app/app.js');
        page.load('app/snow.js');
        page.emit('DOMContentLoaded');
        expect(page.elements.year.textContent).toBe('26');
        expect(page.frames.size).toBe(0);
        expect(page.classes.has('no-animations')).toBe(true);
        page.changeSettings({ allAnimationsDisabled: { newValue: false } });
        expect(page.classes.has('no-animations')).toBe(false);
    });
    it('stops the age timer while hidden and resumes once with the current time', () => {
        const page = createPage();
        page.load('app/app.js');
        page.emit('DOMContentLoaded');
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([100]);
        page.setHidden(true);
        expect(page.intervals.size).toBe(0);
        expect(page.classes.has('page-hidden')).toBe(true);
        page.setTime('2027-12-06T12:00:00Z');
        page.setHidden(false);
        expect(page.elements.year.textContent).toBe('27');
        page.setHidden(false);
        expect(page.intervals.size).toBe(1);
        expect(page.classes.has('page-hidden')).toBe(false);
    });

    it('does not start the age timer when initially hidden and honors the slower setting', () => {
        const page = createPage({ hidden: true, settings: { limitUpdateRate: true } });
        page.load('app/app.js');
        page.emit('DOMContentLoaded');
        expect(page.intervals.size).toBe(0);
        page.setHidden(false);
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([500]);
    });

    it('recalculates from the current clock on the first timer tick after a long pause', () => {
        const page = createPage();
        page.load('app/app.js');
        page.emit('DOMContentLoaded');
        page.setTime('2027-12-06T12:00:00Z');
        [...page.intervals.values()][0].fn();
        expect(page.elements.year.textContent).toBe('27');
    });

    it('cancels snow frames while hidden and resumes without duplicate frames', () => {
        const page = createPage();
        page.load('app/snow.js');
        expect(page.frames.size).toBe(1);
        page.setHidden(true);
        expect(page.frames.size).toBe(0);
        expect(page.context2d.clearRect).toHaveBeenCalled();
        page.setHidden(false);
        page.setHidden(false);
        expect(page.frames.size).toBe(1);
    });

    it('keeps snow stopped when initially hidden or disabled', () => {
        const hiddenPage = createPage({ hidden: true });
        hiddenPage.load('app/snow.js');
        expect(hiddenPage.frames.size).toBe(0);
        hiddenPage.setHidden(false);
        expect(hiddenPage.frames.size).toBe(1);
        const disabledPage = createPage({ settings: { snowDisabled: true } });
        disabledPage.load('app/snow.js');
        disabledPage.setHidden(true);
        disabledPage.setHidden(false);
        expect(disabledPage.frames.size).toBe(0);
    });

    it('does not start snow on visibility changes before the saved setting is read', () => {
        const page = createPage({ hidden: true, deferSettings: true, settings: { snowDisabled: true } });
        page.load('app/snow.js');
        page.setHidden(false);
        expect(page.frames.size).toBe(0);
        page.finishReads();
        expect(page.frames.size).toBe(0);
    });

    it('starts snow after a delayed read permits it', () => {
        const page = createPage({ hidden: true, deferSettings: true });
        page.load('app/snow.js');
        page.setHidden(false);
        expect(page.frames.size).toBe(0);
        page.finishReads();
        expect(page.frames.size).toBe(1);
    });

    it('keeps the snow independent from background animations', () => {
        const page = createPage({ settings: { allAnimationsDisabled: true, snowDisabled: false } });
        page.load('app/snow.js');
        expect(page.frames.size).toBe(1);
    });

    it('applies setting changes immediately and preserves the hidden state', () => {
        const page = createPage();
        page.load('app/app.js');
        page.load('app/snow.js');
        page.emit('DOMContentLoaded');
        page.changeSettings({ allAnimationsDisabled: { newValue: true }, snowDisabled: { newValue: true }, limitUpdateRate: { newValue: true } });
        expect(page.classes.has('no-animations')).toBe(true);
        expect(page.frames.size).toBe(0);
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([500]);
        page.setHidden(true);
        page.changeSettings({ snowDisabled: { newValue: false }, limitUpdateRate: { newValue: false } });
        expect(page.frames.size).toBe(0);
        expect(page.intervals.size).toBe(0);
        page.setHidden(false);
        expect(page.frames.size).toBe(1);
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([100]);
        page.changeSettings({ allAnimationsDisabled: { newValue: false } });
        expect(page.classes.has('no-animations')).toBe(false);
        expect(page.frames.size).toBe(1);
    });

    it('rechecks the snow season when an old tab becomes visible again', () => {
        const page = createPage();
        page.load('app/snow.js');
        expect(page.frames.size).toBe(1);
        page.setHidden(true);
        page.setTime('2027-03-15T12:00:00Z');
        page.setHidden(false);
        expect(page.frames.size).toBe(0);
    });

    it('does not let an old settings read overwrite newer changes', () => {
        const page = createPage({ deferSettings: true, settings: { allAnimationsDisabled: true, limitUpdateRate: true, snowDisabled: false } });
        page.load('app/app.js');
        page.load('app/snow.js');
        page.emit('DOMContentLoaded');
        page.changeSettings({ allAnimationsDisabled: { newValue: false }, limitUpdateRate: { newValue: false }, snowDisabled: { newValue: true } });
        page.finishReads();
        expect(page.classes.has('no-animations')).toBe(false);
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([100]);
        expect(page.frames.size).toBe(0);
    });

    it('honors settings enabled before the initial read completes', () => {
        const page = createPage({ deferSettings: true, settings: { allAnimationsDisabled: false, limitUpdateRate: false, snowDisabled: true } });
        page.load('app/app.js');
        page.load('app/snow.js');
        page.emit('DOMContentLoaded');
        page.changeSettings({ allAnimationsDisabled: { newValue: true }, limitUpdateRate: { newValue: true }, snowDisabled: { newValue: false } });
        page.finishReads();
        expect(page.classes.has('no-animations')).toBe(true);
        expect([...page.intervals.values()].map(interval => interval.delay)).toEqual([500]);
        expect(page.frames.size).toBe(1);
    });
});

describe('settings initialization', () => {
    it('keeps settings pages in sync, including changes during a pending read or failed write', () => {
        const listeners = [];
        const pendingReads = [];
        const pendingWrites = [];
        const store = { snowDisabled: false, allAnimationsDisabled: false, limitUpdateRate: false };
        function makePage() {
            const handlers = {};
            const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate', 'snowOptionContainer'].map(id => [id, {
                id, checked: false, style: {}, addEventListener: (event, fn) => { handlers[`${id}:${event}`] = fn; },
            }]));
            const document = {
                getElementById: id => elements[id],
                addEventListener: (event, fn) => { handlers[event] = fn; },
                createElement: () => ({ style: {}, setAttribute() {}, remove() {} }),
                body: { appendChild() {} },
            };
            const chrome = { runtime: {}, storage: {
                sync: {
                    get: (defaults, callback) => { const snapshot = { ...defaults, ...store }; pendingReads.push(() => callback(snapshot)); },
                    set: (values, callback) => pendingWrites.push({ values, callback, chrome }),
                },
                onChanged: { addListener: fn => listeners.push(fn) },
            } };
            runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, Date, localizeMessage: (key, fallback) => fallback, setTimeout() {} });
            handlers.DOMContentLoaded();
            return { elements, change(id, value) { elements[id].checked = value; handlers[`${id}:change`]({ target: elements[id] }); } };
        }
        function broadcast(changes, area = 'sync') { listeners.forEach(fn => fn(changes, area)); }
        const first = makePage();
        const second = makePage();
        pendingReads.shift()();
        store.snowDisabled = true;
        broadcast({ snowDisabled: { newValue: true } });
        pendingReads.shift()();
        expect(first.elements.disableSnow.checked).toBe(true);
        expect(second.elements.disableSnow.checked).toBe(true);
        broadcast({ snowDisabled: { newValue: false } }, 'local');
        expect(second.elements.disableSnow.checked).toBe(true);
        second.change('disableSnow', false);
        broadcast({ snowDisabled: { newValue: false } });
        broadcast({ snowDisabled: { newValue: true } });
        const write = pendingWrites.shift();
        write.chrome.runtime.lastError = { message: 'Storage unavailable' };
        write.callback();
        expect(second.elements.disableSnow.checked).toBe(true);
        second.change('disableSnow', false);
        broadcast({ snowDisabled: { newValue: false } });
        const laterWrite = pendingWrites.shift();
        laterWrite.chrome.runtime.lastError = { message: 'Storage unavailable' };
        laterWrite.callback();
        expect(second.elements.disableSnow.checked).toBe(false);
    });
    it('reports a read error and keeps controls disabled', () => {
        const handlers = {};
        const messages = [];
        const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate', 'snowOptionContainer'].map(id => [id, {
            disabled: false, style: {}, addEventListener() {},
        }]));
        const document = {
            getElementById: id => elements[id],
            addEventListener: (event, fn) => { handlers[event] = fn; },
            createElement: () => ({ style: {}, setAttribute() {} }),
            body: { appendChild: status => messages.push(status.textContent) },
        };
        const chrome = { runtime: { lastError: { message: 'Storage unavailable' } }, storage: { sync: {
            get: (defaults, callback) => callback(undefined),
        } } };
        runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, Date });
        handlers.DOMContentLoaded();
        expect(elements.disableSnow.disabled).toBe(true);
        expect(messages).toContain('Storage unavailable');
    });
    it('prevents edits until all saved settings have been restored', () => {
        const handlers = {};
        const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate', 'snowOptionContainer'].map(id => [id, {
            checked: false, disabled: false, style: {}, addEventListener: (event, fn) => { handlers[`${id}:${event}`] = fn; },
        }]));
        let finishRead;
        const set = vi.fn();
        const document = {
            getElementById: id => elements[id],
            addEventListener: (event, fn) => { handlers[event] = fn; },
        };
        const chrome = { storage: { sync: { get: (defaults, callback) => { finishRead = () => callback({ ...defaults, snowDisabled: true, limitUpdateRate: true }); }, set } } };
        runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, Date });
        handlers.DOMContentLoaded();
        expect(elements.disableSnow.disabled).toBe(true);
        expect(elements.disableAllAnimations.disabled).toBe(true);
        expect(elements.limitUpdateRate.disabled).toBe(true);
        finishRead();
        expect(elements.disableSnow.checked).toBe(true);
        expect(elements.limitUpdateRate.checked).toBe(true);
        expect(elements.disableAllAnimations.disabled).toBe(false);
        expect(set).not.toHaveBeenCalled();
    });
});

describe('calendar age', () => {
    it('changes the whole age at local midnight on the birthday', () => {
        const page = createPage({ birthday: '2000-12-06', time: '2026-12-05T23:59:59' });
        page.load('app/app.js');
        page.emit('DOMContentLoaded');
        expect(page.elements.year.textContent).toBe('25');
        page.setTime('2026-12-06T00:00:00');
        [...page.intervals.values()][0].fn();
        expect(page.elements.year.textContent).toBe('26');
        expect(page.elements.milliseconds.textContent).toBe('000000000');
    });

    it('observes a February 29 birthday on February 28 in a non-leap year', () => {
        const page = createPage({ birthday: '2000-02-29', time: '2025-02-27T23:59:59' });
        page.load('app/app.js');
        page.emit('DOMContentLoaded');
        expect(page.elements.year.textContent).toBe('24');
        page.setTime('2025-02-28T00:00:00');
        [...page.intervals.values()][0].fn();
        expect(page.elements.year.textContent).toBe('25');
    });
});

describe('saving settings', () => {
    function settingsPage(store, error) {
        const handlers = {};
        const messages = [];
        const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate', 'snowOptionContainer'].map(id => [id, {
            id, checked: false, style: {}, addEventListener: (event, fn) => { handlers[`${id}:${event}`] = fn; },
        }]));
        const document = {
            getElementById: id => elements[id],
            addEventListener: (event, fn) => { handlers[event] = fn; },
            createElement: () => ({ style: {}, setAttribute() {}, remove() {} }),
            body: { appendChild: status => messages.push(status.textContent) },
        };
        const chrome = { runtime: {}, storage: { sync: {
            get: (defaults, callback) => callback({ ...defaults, ...store }),
            set: (values, callback) => {
                if (error) chrome.runtime.lastError = { message: error };
                else Object.assign(store, values);
                callback();
                delete chrome.runtime.lastError;
            },
        } } };
        runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, Date, localizeMessage: (key, fallback) => fallback, setTimeout() {} });
        handlers.DOMContentLoaded();
        return { elements, messages, change(id, value) { elements[id].checked = value; handlers[`${id}:change`]({ target: elements[id] }); } };
    }

    it('preserves newer changes from another settings page', () => {
        const store = { snowDisabled: false, allAnimationsDisabled: false, limitUpdateRate: false };
        const first = settingsPage(store);
        const second = settingsPage(store);
        first.change('disableSnow', true);
        second.change('limitUpdateRate', true);
        expect(store).toEqual({ snowDisabled: true, allAnimationsDisabled: false, limitUpdateRate: true });
        expect(second.messages).toContain('Settings saved.');
    });

    it('reports a failed write instead of claiming it was saved', () => {
        const store = { snowDisabled: false };
        const page = settingsPage(store, 'Storage unavailable');
        page.change('disableSnow', true);
        expect(store.snowDisabled).toBe(false);
        expect(page.elements.disableSnow.checked).toBe(false);
        expect(page.messages).toContain('Storage unavailable');
        expect(page.messages).not.toContain('Settings saved.');
    });

    it('saves each setting and allows it to be turned back off', () => {
        const store = {};
        const page = settingsPage(store);
        for (const [id, key] of [['disableSnow', 'snowDisabled'], ['disableAllAnimations', 'allAnimationsDisabled'], ['limitUpdateRate', 'limitUpdateRate']]) {
            page.change(id, true);
            expect(store[key]).toBe(true);
            page.change(id, false);
            expect(store[key]).toBe(false);
        }
    });
});
