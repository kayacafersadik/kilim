// The preview size a user drags to. It is a preference of this browser, not of the record.
const KEY = 'kilim-shelf-preview';
const MIN = { width: 240, height: 96 };
const MAX = { width: 1600, height: 900 };

const within = (value, side, max = MAX[side]) => Math.round(Math.max(MIN[side], Math.min(value, max)));

export function clampSize({ width, height }, widest) {
    return { width: within(width, 'width', Math.max(MIN.width, widest || MAX.width)), height: within(height, 'height') };
}

export function loadSize() {
    try {
        const { width, height } = JSON.parse(window.localStorage.getItem(KEY)) || {};
        return Number.isFinite(width) && Number.isFinite(height) && width >= MIN.width && height >= MIN.height ? { width, height } : undefined;
    } catch {
        return undefined;
    }
}

export function saveSize(size) {
    try {
        if (size) {
            window.localStorage.setItem(KEY, JSON.stringify(size));
        } else {
            window.localStorage.removeItem(KEY);
        }
    } catch {
        // Storage can be refused; the size then lasts as long as the page.
    }
}
