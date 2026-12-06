function localizeMessage(key, fallback) {
    if (typeof chrome !== 'undefined' && chrome.i18n) {
        return chrome.i18n.getMessage(key) || fallback;
    }
    return fallback;
}

if (typeof chrome !== 'undefined' && chrome.i18n) {
    document.documentElement.lang = localizeMessage('languageCode', 'en');
    document.querySelectorAll('[data-i18n]').forEach(function (element) {
        element.textContent = localizeMessage(element.dataset.i18n, element.textContent);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (element) {
        element.setAttribute('aria-label', localizeMessage(element.dataset.i18nAria, element.getAttribute('aria-label')));
    });
}
