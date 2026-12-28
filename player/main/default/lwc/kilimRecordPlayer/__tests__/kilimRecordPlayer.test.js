import { createElement } from 'lwc';
import KilimRecordPlayer from 'c/kilimRecordPlayer';
import { refreshApex } from '@salesforce/apex';
import getFiles from '@salesforce/apex/KilimPlayerController.getFiles';

jest.mock('@salesforce/apex', () => ({ refreshApex: jest.fn() }), { virtual: true });
jest.mock(
    '@salesforce/apex/KilimPlayerController.getFiles',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const playlist = (files, truncated = false) => ({ files, truncated });
const TWO = [
    { documentId: 'D1', versionId: 'V1', title: 'Intro', extension: 'mp4', size: 2048 },
    { documentId: 'D2', versionId: 'V2', title: 'Chart', extension: 'png', size: 1 }
];

function mount() {
    const element = createElement('c-kilim-record-player', { is: KilimRecordPlayer });
    element.recordId = '001000000000001';
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const titles = (element) =>
    [...element.shadowRoot.querySelectorAll('button.kilim-title')].map((b) => b.textContent);

describe('c-kilim-record-player', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('lists the files and plays the chosen one', async () => {
        const element = mount();
        getFiles.emit(playlist(TWO));
        await flush();
        expect(titles(element)).toEqual(['Intro', 'Chart']);
        expect(find(element, 'c-kilim-player')).toBeNull();

        element.shadowRoot.querySelectorAll('button.kilim-title')[1].click();
        await flush();
        expect(find(element, 'c-kilim-player').file.versionId).toBe('V2');
    });

    it('says when the record has no files', async () => {
        const element = mount();
        getFiles.emit(playlist([]));
        await flush();
        expect(element.shadowRoot.textContent).toContain('c.Kilim_NoFilesYet');
        expect(find(element, 'lightning-spinner')).toBeNull();
    });

    it('forgets the chosen file when the record changes', async () => {
        const element = mount();
        getFiles.emit(playlist(TWO));
        await flush();
        find(element, 'button.kilim-title').click();
        await flush();

        element.recordId = '001000000000002';
        await flush();
        expect(getFiles.getLastConfig()).toEqual({ recordId: '001000000000002' });
        expect(titles(element)).toEqual([]);
        expect(find(element, 'c-kilim-player')).toBeNull();

        getFiles.emit(playlist(TWO));
        await flush();
        expect(find(element, 'c-kilim-player')).toBeNull();
    });

    it('shows the server error instead of a spinner', async () => {
        const element = mount();
        getFiles.error({ message: 'You do not have access to this record.' });
        await flush();
        expect(find(element, '.kilim-error').textContent).toContain('access');
        expect(find(element, 'lightning-spinner')).toBeNull();
        expect(titles(element)).toEqual([]);
    });

    it('reads the list again on Refresh', async () => {
        const element = mount();
        getFiles.emit(playlist([]));
        await flush();
        find(element, 'lightning-button-icon').click();
        await flush();
        expect(refreshApex).toHaveBeenCalled();
    });

    it('says when only the newest files are shown', async () => {
        const element = mount();
        getFiles.emit(playlist(TWO, true));
        await flush();
        expect(element.shadowRoot.textContent).toContain(
            'c.Kilim_PlayerTruncated'
        );
    });

    it.each([
        [undefined, 480],
        ['short', 360],
        ['tall', 640]
    ])('caps the file list at the height chosen with size %s', async (size, height) => {
        const element = mount();
        element.size = size;
        getFiles.emit(playlist(TWO));
        await flush();
        const area = find(element, '.kilim-scroll');
        expect(area.getAttribute('style')).toContain(`--kilim-files-height:${height}px`);
        expect(area.querySelector('ul.kilim-files')).not.toBeNull();
    });
});
