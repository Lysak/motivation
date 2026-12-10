const optionInputs = ['disableSnow', 'disableAllAnimations', 'limitUpdateRate'].map(function (id) {
    return document.getElementById(id);
});
optionInputs.forEach(function (input) { input.disabled = true; });
const optionKeys = { snowDisabled: 'disableSnow', allAnimationsDisabled: 'disableAllAnimations', limitUpdateRate: 'limitUpdateRate' };
const optionUpdates = {};
let lastStatus;

if (chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'sync') return;
        Object.keys(optionKeys).forEach(function (key) {
            if (!changes[key]) return;
            optionUpdates[key] = { checked: Boolean(changes[key].newValue) };
            document.getElementById(optionKeys[key]).checked = optionUpdates[key].checked;
        });
    });
}

// Saves options to chrome.storage
function save_options(event) {
    const previousValue = !event.target.checked;
    event.target.disabled = true;
    const keys = { disableSnow: 'snowDisabled', disableAllAnimations: 'allAnimationsDisabled', limitUpdateRate: 'limitUpdateRate' };
    const lastUpdate = optionUpdates[keys[event.target.id]];
    chrome.storage.sync.set({ [keys[event.target.id]]: event.target.checked }, function () {
        // Update status to let user know options were saved.
        const status = document.createElement('div');
        const error = chrome.runtime.lastError;
        if (error) event.target.checked = previousValue;
        if (error && optionUpdates[keys[event.target.id]] !== lastUpdate) {
            event.target.checked = optionUpdates[keys[event.target.id]].checked;
        }
        event.target.disabled = false;
        status.textContent = error ? error.message : localizeMessage('settingsSaved', 'Settings saved.');
        status.style.marginTop = '10px';
        status.style.color = error ? '#ffb4a9' : 'green';
        if (!error) status.style.color = '#a6e3a1';
        status.setAttribute('role', error ? 'alert' : 'status');
        if (lastStatus) lastStatus.remove();
        lastStatus = status;
        document.body.appendChild(status);
        if (!error) {
            setTimeout(function () {
                status.remove();
            }, 750);
        }
    });
}

// Restores select box and checkbox state using the preferences
// stored in chrome.storage.
function restore_options() {
    chrome.storage.sync.get({
        snowDisabled: false,
        allAnimationsDisabled: false,
        limitUpdateRate: false
    }, function (items) {
        if (chrome.runtime && chrome.runtime.lastError) {
            const status = document.createElement('div');
            status.textContent = chrome.runtime.lastError.message;
            status.style.marginTop = '10px';
            status.style.color = '#ffb4a9';
            status.setAttribute('role', 'alert');
            document.body.appendChild(status);
            return;
        }
        document.getElementById('disableSnow').checked = items.snowDisabled;
        document.getElementById('disableAllAnimations').checked = items.allAnimationsDisabled;
        document.getElementById('limitUpdateRate').checked = items.limitUpdateRate;
        Object.keys(optionUpdates).forEach(function (key) {
            document.getElementById(optionKeys[key]).checked = optionUpdates[key].checked;
        });
        optionInputs.forEach(function (input) { input.disabled = false; });

        const now = new Date();
        const month = now.getMonth(); // 0 = Jan, 11 = Dec
        const snowOptionContainer = document.getElementById('snowOptionContainer');

        // Show snow option only in December (11), January (0), and February (1)
        if (month === 11 || month === 0 || month === 1) {
            snowOptionContainer.style.display = 'block';
        } else {
            snowOptionContainer.style.display = 'none';
        }
    });
}

document.addEventListener('DOMContentLoaded', restore_options);
document.getElementById('disableSnow').addEventListener('change', save_options);
document.getElementById('disableAllAnimations').addEventListener('change', save_options);
document.getElementById('limitUpdateRate').addEventListener('change', save_options);
document.addEventListener('change', function (event) {
    if (event.target.id === 'resetBirthday' && event.target.checked) {
        localStorage.removeItem('birthdayDate');
        event.target.checked = false;
    }
});
