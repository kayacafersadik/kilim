import { previewUrl, lookStyle, contrast } from '../shelfLook';

const vars = (style) => Object.fromEntries(style.split(';').filter(Boolean).map((p) => p.split(':')));

describe('previewUrl', () => {
    it('gives a rendition for images, PDFs and office documents', () => {
        ['png', 'PDF', 'docx'].forEach((extension) =>
            expect(previewUrl({ extension, versionId: 'V1' })).toBe(
                '/sfc/servlet.shepherd/version/renditionDownload?rendition=THUMB720BY480&versionId=V1'
            )
        );
    });
    it('gives nothing for audio, video, text and unknown files', () => {
        ['mp4', 'm4a', 'txt', 'csv', 'zip', undefined].forEach((extension) =>
            expect(previewUrl({ extension, versionId: 'V1' })).toBe('')
        );
    });
});

describe('lookStyle', () => {
    it('keeps accent text readable for very light and very dark accents in both themes', () => {
        ['light', 'dark'].forEach((theme) =>
            ['#ffffff', '#fffbe0', '#000000', '#010208', '#b04a33'].forEach((accent) => {
                const v = vars(lookStyle(theme, accent));
                expect(contrast(v['--ks-accent-ink'], v['--ks-surface'])).toBeGreaterThanOrEqual(4.5);
                expect(contrast(v['--ks-on-accent'], v['--ks-accent'])).toBeGreaterThanOrEqual(4.5);
            })
        );
    });
    it('accepts short hex and falls back on bad or empty values', () => {
        expect(vars(lookStyle('light', '#FA0'))['--ks-accent']).toBe('#ffaa00');
        ['', undefined, 'red', 'url(x)', '#12'].forEach((accent) =>
            expect(lookStyle('light', accent)).toBe(lookStyle('light', '#b04a33'))
        );
        expect(lookStyle('neon', '')).toBe(lookStyle('light', ''));
    });
});
