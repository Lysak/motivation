import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const english = readJson('_locales/en/messages.json');
const ukrainian = readJson('_locales/uk/messages.json');

describe('extension localization', () => {
    it('provides Ukrainian translations for every English message', () => {
        expect(Object.keys(ukrainian).sort()).toEqual(Object.keys(english).sort());
        for (const item of Object.values(ukrainian)) expect(item.message).toBeTruthy();
    });

    it.each([['uk', ukrainian], ['en', english], ['fr', english]])('renders the %s locale with a language and accessible label', (locale, messages) => {
        const text = { dataset: { i18n: 'showAge' }, textContent: 'Show my age' };
        const label = {
            dataset: { i18nAria: 'birthDate' },
            getAttribute: () => 'Date of birth',
            setAttribute(name, value) { this[name] = value; },
        };
        const document = {
            documentElement: {},
            querySelectorAll: selector => selector === '[data-i18n]' ? [text] : [label],
        };
        const chrome = { i18n: { getMessage: key => messages[key]?.message || '' } };
        runInNewContext(readFileSync('app/i18n.js', 'utf8'), { document, chrome });
        expect(text.textContent).toBe(messages.showAge.message);
        expect(label['aria-label']).toBe(messages.birthDate.message);
        expect(document.documentElement.lang).toBe(messages.languageCode.message);
    });

    it('keeps English text when the extension API is unavailable', () => {
        const document = { documentElement: { lang: 'en' } };
        runInNewContext(readFileSync('app/i18n.js', 'utf8'), { document });
        expect(document.documentElement.lang).toBe('en');
    });

    it('uses the English default locale and valid manifest message keys', () => {
        const manifest = readJson('manifest.json');
        expect(manifest.default_locale).toBe('en');
        for (const value of [manifest.name, manifest.description]) {
            const match = /^__MSG_(\w+)__$/.exec(value);
            expect(match).not.toBeNull();
            expect(english[match[1]].message).toBeTruthy();
        }
    });
});
