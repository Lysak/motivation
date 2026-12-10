import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

it('clears only the birth date when the reset checkbox is selected', () => {
    const handlers = {};
    const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate'].map(id => [id, { addEventListener() {} }]));
    const document = {
        getElementById: id => elements[id],
        addEventListener: (type, fn) => { handlers[type] = fn; },
    };
    const values = { birthdayDate: '123', other: 'keep' };
    const localStorage = { removeItem: key => { delete values[key]; } };
    const chrome = { storage: {} };
    runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, localStorage });
    const target = { id: 'resetBirthday', checked: true };
    expect(handlers.change).toBeTypeOf('function');
    handlers.change({ target });
    expect(values).toEqual({ other: 'keep' });
    expect(target.checked).toBe(false);
});

it('shows one current status after rapid changes and restarts its timeout', () => {
    vi.useFakeTimers();
    try {
        const handlers = {};
        const statuses = [];
        const elements = Object.fromEntries(['disableSnow', 'disableAllAnimations', 'limitUpdateRate', 'snowOptionContainer'].map(id => [id, {
            id, checked: false, style: {}, addEventListener: (type, fn) => { handlers[`${id}:${type}`] = fn; },
        }]));
        const document = {
            getElementById: id => elements[id],
            addEventListener: (type, fn) => { handlers[type] = fn; },
            createElement: () => ({ style: {}, setAttribute() {}, remove() { const index = statuses.indexOf(this); if (index !== -1) statuses.splice(index, 1); } }),
            body: { appendChild: node => { if (!statuses.includes(node)) statuses.push(node); } },
        };
        const chrome = { runtime: {}, storage: { sync: {
            get: (defaults, callback) => callback(defaults),
            set: (values, callback) => callback(),
        } } };
        runInNewContext(readFileSync('options.js', 'utf8'), { document, chrome, Date, localizeMessage: (key, fallback) => fallback, setTimeout, clearTimeout });
        handlers.DOMContentLoaded();
        const input = elements.disableAllAnimations;
        input.checked = true;
        handlers['disableAllAnimations:change']({ target: input });
        vi.advanceTimersByTime(500);
        input.checked = false;
        handlers['disableAllAnimations:change']({ target: input });
        expect(statuses).toHaveLength(1);
        vi.advanceTimersByTime(300);
        expect(statuses).toHaveLength(1);
        vi.advanceTimersByTime(450);
        expect(statuses).toHaveLength(0);
    } finally {
        vi.useRealTimers();
    }
});
