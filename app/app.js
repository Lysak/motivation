document.addEventListener('DOMContentLoaded', function () {
    let localStorageData;
    let updateInterval = 100;
    let ageInterval;
    let ageUpdater;
    let changedDuringLoad = {};

    function initApp() {
        localStorageData = localStorage.getItem('birthdayDate');
        if (localStorageData) {
            renderAgeLoop();
        } else {
            document.getElementById('dob-template').style.display = 'block';
        }
    }

    function startAgeLoop() {
        clearInterval(ageInterval);
        ageInterval = null;

        if (document.hidden || !ageUpdater) {
            return;
        }

        ageUpdater();
        ageInterval = setInterval(ageUpdater, updateInterval);
    }

    function handleVisibilityChange() {
        document.body.classList.toggle('page-hidden', document.hidden);

        if (document.hidden) {
            clearInterval(ageInterval);
            ageInterval = null;
        } else {
            startAgeLoop();
        }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    handleVisibilityChange();

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get({ allAnimationsDisabled: false, limitUpdateRate: false }, function (items) {
            if (chrome.runtime && chrome.runtime.lastError) {
                if (!changedDuringLoad.allAnimationsDisabled) document.body.classList.add('no-animations');
                initApp();
                return;
            }
            if (!changedDuringLoad.allAnimationsDisabled && items.allAnimationsDisabled) {
                document.body.classList.add('no-animations');
            }
            if (!changedDuringLoad.limitUpdateRate && items.limitUpdateRate) {
                updateInterval = 500;
            }
            initApp();
        });
    } else {
        initApp();
    }

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(function (changes, area) {
            if (area !== 'sync') return;
            if (changes.allAnimationsDisabled) {
                changedDuringLoad.allAnimationsDisabled = true;
                document.body.classList.toggle('no-animations', Boolean(changes.allAnimationsDisabled.newValue));
            }
            if (changes.limitUpdateRate) {
                changedDuringLoad.limitUpdateRate = true;
                updateInterval = changes.limitUpdateRate.newValue ? 500 : 100;
                startAgeLoop();
            }
        });
    }

    document.getElementById('date').addEventListener('input', function (e) {
        e.target.setCustomValidity('');
    });

    document.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault();

        let birthdayDateInput = document.getElementById('date');
        let birthdayDate = birthdayDateInput.valueAsDate;
        let now = new Date();
        let today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

        if (birthdayDate && birthdayDate.getTime() <= today) {
            localStorage.setItem('birthdayDate', birthdayDate.getTime());
            document.getElementById('dob-template').style.display = 'none';
            renderAgeLoop();
        } else {
            birthdayDateInput.setCustomValidity(localizeMessage('invalidDate', "Enter a valid date that isn't in the future."));
            birthdayDateInput.reportValidity();
            return 'incorrect date';
        }
    });

    // Age is calculated on the local calendar of the current timezone: the
    // birthday happens at 00:00:00 local time, so the whole number of years
    // changes exactly at local midnight. The fraction ticks continuously in
    // milliseconds, so the display stays live between birthdays.
    function renderAgeLoop() {
        const birthMs = parseInt(localStorage.getItem('birthdayDate'), 10);
        if (isNaN(birthMs)) {
            ageUpdater = null;
            clearInterval(ageInterval);
            ageInterval = null;
            localStorage.removeItem('birthdayDate');
            document.getElementById('dob-template').style.display = 'block';
            return;
        }

        const yearEl = document.getElementById('year');
        const msEl = document.getElementById('milliseconds');
        // The stored timestamp is the UTC midnight of the date that was typed,
        // so read it back with UTC getters to get that exact calendar date.
        const birthDate = new Date(birthMs);
        const birthYear = birthDate.getUTCFullYear();
        const birthMonth = birthDate.getUTCMonth();
        const birthDay = birthDate.getUTCDate();

        // 29 Feb birthdays fall back to the last day of a shorter month.
        function getBirthday(year) {
            const lastDay = new Date(year, birthMonth + 1, 0).getDate();
            return new Date(year, birthMonth, Math.min(birthDay, lastDay));
        }

        let lastAgeText = null;

        ageUpdater = function () {
            const now = new Date(Date.now());
            const thisYearBirthday = getBirthday(now.getFullYear());
            let age = now.getFullYear() - birthYear;

            if (now < thisYearBirthday) {
                age--;
            }

            const lastBirthday = getBirthday(birthYear + age);
            const nextBirthday = getBirthday(birthYear + age + 1);
            const duration = now - lastBirthday;
            const yearDuration = nextBirthday - lastBirthday;
            age += duration / yearDuration;

            const ageText = (Math.floor(age * 1e9) / 1e9).toFixed(9);
            if (ageText === lastAgeText) {
                return;
            }
            lastAgeText = ageText;

            let majorMinor = ageText.split('.');
            yearEl.textContent = majorMinor[0];
            msEl.textContent = majorMinor[1];
        };

        startAgeLoop();
        document.getElementById('age-template').style.display = 'block';
    }
});
