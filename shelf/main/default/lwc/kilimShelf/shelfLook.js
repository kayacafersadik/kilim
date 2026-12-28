// How the shelf looks: preview addresses and the colours derived from the two record page properties.
import { kindOf } from 'c/kilimFiles';

const WITH_RENDITION = ['image', 'pdf', 'document'];
// Text files get a rendition too, but it is a nearly blank page.
const PLAIN_TEXT = ['txt', 'csv'];

/** Salesforce's own rendition of a file, or '' where a drawn placeholder is better. */
export function previewUrl(file, size = 'THUMB720BY480') {
    const extension = (file?.extension || '').toLowerCase();
    if (!WITH_RENDITION.includes(kindOf(extension)) || PLAIN_TEXT.includes(extension)) {
        return '';
    }
    return `/sfc/servlet.shepherd/version/renditionDownload?rendition=${size}&versionId=${file.versionId}`;
}

const DEFAULT_ACCENT = '#b04a33';
const THEMES = {
    light: { surface: '#ffffff', sunk: '#f3f4f6', text: '#1b2333', weak: '#566074', line: '#dde1e8' },
    dark: { surface: '#141a2a', sunk: '#1c2336', text: '#eef1f8', weak: '#a3abc0', line: '#2f384f' }
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (values) => `#${values.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function luminance(hex) {
    const [r, g, b] = channels(hex).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
}

function mix(from, to, amount) {
    const target = channels(to);
    return toHex(channels(from).map((v, i) => v + (target[i] - v) * amount));
}

function parseAccent(value) {
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((value || '').trim());
    if (!match) {
        return DEFAULT_ACCENT;
    }
    const hex = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1];
    return `#${hex.toLowerCase()}`;
}

/** The accent moved toward the text colour just far enough to be read on the surface. */
function readable(accent, { surface, text }) {
    for (let amount = 0; amount < 1; amount += 0.05) {
        const colour = mix(accent, text, amount);
        if (contrast(colour, surface) >= 4.5) {
            return colour;
        }
    }
    return text;
}

export function lookStyle(theme, accentColor) {
    const base = THEMES[theme] || THEMES.light;
    const accent = parseAccent(accentColor);
    const onAccent = contrast('#ffffff', accent) >= contrast('#000000', accent) ? '#ffffff' : '#000000';
    const values = {
        ...base,
        accent,
        'on-accent': onAccent,
        'accent-ink': readable(accent, base),
        'accent-soft': mix(base.surface, accent, 0.12)
    };
    return Object.entries(values)
        .map(([name, value]) => `--ks-${name}:${value};`)
        .join('');
}
