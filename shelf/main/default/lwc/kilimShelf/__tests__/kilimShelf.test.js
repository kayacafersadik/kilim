import { createElement } from 'lwc';
import KilimShelf from 'c/kilimShelf';
import getShelf from '@salesforce/apex/KilimShelfController.getShelf';
import moveFiles from '@salesforce/apex/KilimShelfController.moveFiles';
import createFolder from '@salesforce/apex/KilimShelfController.createFolder';
import setDetails from '@salesforce/apex/KilimShelfController.setDetails';

jest.mock(
    '@salesforce/apex/KilimShelfController.getShelf',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/apex/KilimShelfController.createFolder', () => ({ default: jest.fn() }), {
    virtual: true
});
jest.mock('@salesforce/apex/KilimShelfController.renameFolder', () => ({ default: jest.fn() }), {
    virtual: true
});
jest.mock('@salesforce/apex/KilimShelfController.deleteFolder', () => ({ default: jest.fn() }), {
    virtual: true
});
jest.mock('@salesforce/apex/KilimShelfController.moveFiles', () => ({ default: jest.fn() }), {
    virtual: true
});
jest.mock('@salesforce/apex/KilimShelfController.setDetails', () => ({ default: jest.fn() }), {
    virtual: true
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const shelf = (canEdit = true) => ({
    canEdit,
    folders: [{ id: 'f1', name: 'Legal', parentId: null }],
    files: [
        { documentId: 'D1', versionId: 'V1', title: 'Contract', extension: 'pdf', size: 2048, owner: 'Ada' },
        { documentId: 'D2', versionId: 'V2', title: 'Scan', extension: 'png', size: 1, owner: 'Ada', folderId: 'f1' }
    ]
});

function mount() {
    const element = createElement('c-kilim-shelf', { is: KilimShelf });
    element.recordId = '001000000000001';
    document.body.appendChild(element);
    return element;
}
const all = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const titles = (element) => all(element, 'button.kilim-title .kilim-name').map((n) => n.textContent);
// Selects render their options from data, and jsdom needs the value set before the change event.
function type(element, selector, value) {
    const control = element.shadowRoot.querySelector(selector);
    Object.defineProperty(control, 'value', { configurable: true, writable: true, value });
    control.dispatchEvent(new CustomEvent(selector.startsWith('select') ? 'change' : 'input'));
}

describe('c-kilim-shelf', () => {
    afterEach(() => {
        jest.useRealTimers();
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });

    it('lists every file under All files and only its own under a folder', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        expect(titles(element)).toEqual(['Contract', 'Scan']);
        expect(all(element, 'button.kilim-folder .kilim-count').map((c) => c.textContent)).toEqual(['2', '1']);

        all(element, 'button.kilim-folder')[1].click();
        await flush();
        expect(titles(element)).toEqual(['Scan']);
    });

    it('keeps one listed file large, and none when the list is empty', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const heading = () => element.shadowRoot.querySelector('.kilim-detail h3')?.textContent;
        expect(heading()).toBe('Contract');

        all(element, 'button.kilim-title')[1].click();
        await flush();
        expect(heading()).toBe('Scan');

        type(element, 'input[type="search"]', 'contract');
        await flush();
        expect(heading()).toBe('Contract');

        type(element, 'input[type="search"]', 'nothing like this');
        await flush();
        expect(heading()).toBeUndefined();
    });

    it('shows the rendition of a PDF large and on its tile, lazily', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const tile = element.shadowRoot.querySelector('button.kilim-title img');
        expect(tile.getAttribute('loading')).toBe('lazy');
        expect(tile.getAttribute('src')).toContain('versionId=V1');
        expect(element.shadowRoot.querySelector('img.kilim-large').getAttribute('src')).toContain('versionId=V1');
        expect(element.shadowRoot.querySelector('c-kilim-player')).toBeNull();
    });

    it('falls back to a placeholder and the player when a rendition fails', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        element.shadowRoot.querySelector('button.kilim-title img').dispatchEvent(new CustomEvent('error'));
        element.shadowRoot.querySelector('img.kilim-large').dispatchEvent(new CustomEvent('error'));
        await flush();
        const first = element.shadowRoot.querySelector('button.kilim-title');
        expect(first.querySelector('img')).toBeNull();
        expect(first.querySelector('.kilim-placeholder').textContent).toBe('PDF');
        expect(element.shadowRoot.querySelector('c-kilim-player')).not.toBeNull();
    });

    it('shows the extension large for a file that has no preview, but not over sound', async () => {
        const element = mount();
        const data = shelf();
        data.files = [
            { documentId: 'D3', versionId: 'V3', title: 'Note', extension: 'txt', size: 1, owner: 'Ada' },
            { documentId: 'D4', versionId: 'V4', title: 'Call', extension: 'm4a', size: 1, owner: 'Ada' }
        ];
        getShelf.emit(data);
        await flush();
        const badge = () => element.shadowRoot.querySelector('.kilim-detail .kilim-placeholder');
        expect(badge().textContent).toBe('TXT');

        all(element, 'button.kilim-title')[1].click();
        await flush();
        expect(badge()).toBeNull();
    });

    it('moves and downloads the selected file from its panel', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        expect(element.shadowRoot.querySelector('a.kilim-download').getAttribute('href')).toBe(
            '/sfc/servlet.shepherd/document/download/D1'
        );
        type(element, 'select.kilim-move-one', 'f1');
        await flush();
        // Arrow keys fire change on a closed select: choosing alone must not move.
        expect(moveFiles).not.toHaveBeenCalled();
        element.shadowRoot.querySelector('button[data-action="move-one"]').click();
        await flush();
        expect(moveFiles).toHaveBeenCalledWith({
            recordId: '001000000000001',
            documentIds: ['D1'],
            folderId: 'f1'
        });
    });

    it('names a nested folder with its parent', async () => {
        const element = mount();
        const data = shelf();
        data.folders.push({ id: 'f2', name: 'Signed', parentId: 'f1' });
        getShelf.emit(data);
        await flush();
        expect(all(element, 'button.kilim-folder .kilim-folder-name').map((n) => n.textContent)).toContain('Legal / Signed');
    });

    it('takes its colours from the theme and accent properties', async () => {
        const element = mount();
        element.theme = 'dark';
        element.accentColor = '#0a7';
        getShelf.emit(shelf());
        await flush();
        const style = element.shadowRoot.querySelector('.kilim-shelf').getAttribute('style');
        expect(style).toContain('--ks-surface:#141a2a');
        expect(style).toContain('--ks-accent:#00aa77');
    });

    it('moves checked files with the combobox', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const box = element.shadowRoot.querySelector('input[type="checkbox"]');
        box.checked = true;
        box.dispatchEvent(new CustomEvent('change'));
        await flush();

        type(element, 'select.kilim-move', 'f1');
        await flush();
        expect(moveFiles).not.toHaveBeenCalled();
        element.shadowRoot.querySelector('button[data-action="move"]').click();
        await flush();

        expect(moveFiles).toHaveBeenCalledWith({
            recordId: '001000000000001',
            documentIds: ['D1'],
            folderId: 'f1'
        });
    });

    it('moves a dragged file onto a folder', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        element.shadowRoot.querySelector('li.kilim-tile').dispatchEvent(new CustomEvent('dragstart'));
        all(element, 'button.kilim-folder')[1].dispatchEvent(new CustomEvent('drop', { cancelable: true }));
        await flush();

        expect(moveFiles).toHaveBeenCalledWith({
            recordId: '001000000000001',
            documentIds: ['D1'],
            folderId: 'f1'
        });
    });

    it('does not repeat an action while the first is still saving', async () => {
        let done;
        createFolder.mockReturnValue(new Promise((resolve) => (done = resolve)));
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const create = element.shadowRoot.querySelector('button[data-action="create"]');
        create.click();
        create.click();
        await flush();
        expect(createFolder).toHaveBeenCalledTimes(1);
        expect(create.disabled).toBe(true);
        done();
        await flush();
    });

    it('words one file as one, and uses one column when nothing is selected', async () => {
        const element = mount();
        const data = shelf();
        data.files = data.files.slice(0, 1);
        getShelf.emit(data);
        await flush();
        const root = () => element.shadowRoot;
        expect(root().querySelector('.kilim-total').textContent).toBe('c.Kilim_ShelfOneFile');
        expect(root().querySelector('.kilim-main').classList).toContain('kilim-with-detail');

        type(element, 'input[type="search"]', 'nothing like this');
        await flush();
        expect(root().querySelector('.kilim-main').classList).not.toContain('kilim-with-detail');
    });

    it('shows a toast when saving fails', async () => {
        createFolder.mockRejectedValue({ body: { message: 'Enter a folder name.' } });
        const element = mount();
        const toast = jest.fn();
        element.addEventListener('lightning__showtoast', toast);
        getShelf.emit(shelf());
        await flush();

        element.shadowRoot.querySelector('button[data-action="create"]').click();
        await flush();

        expect(toast.mock.calls[0][0].detail.message).toBe('Enter a folder name.');
    });

    it('hides editing from a read-only user', async () => {
        const element = mount();
        getShelf.emit(shelf(false));
        await flush();
        expect(element.shadowRoot.querySelector('input[type="checkbox"]')).toBeNull();
        expect(element.shadowRoot.querySelector('lightning-file-upload')).toBeNull();
        expect(element.shadowRoot.querySelector('select')).not.toBeNull(); // the type filter stays
        expect(element.shadowRoot.querySelector('select.kilim-move-one')).toBeNull();
        expect(element.shadowRoot.querySelector('input[data-field="tags"]')).toBeNull();
        expect(element.shadowRoot.querySelector('a.kilim-download')).not.toBeNull();
    });

    it('shows the error from the server', async () => {
        const element = mount();
        getShelf.error({ message: 'You do not have access to this record.' });
        await flush();
        expect(element.shadowRoot.querySelector('.kilim-error').textContent).toContain('access');
    });

    it('does not carry unsaved details over to another file', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const tags = () => element.shadowRoot.querySelector('input[data-field="tags"]');
        tags().value = 'typed';
        tags().dispatchEvent(new CustomEvent('input'));

        all(element, 'button.kilim-folder')[1].click();
        await flush();
        element.shadowRoot.querySelector('button.kilim-title').click();
        await flush();
        element.shadowRoot.querySelector('button[data-action="details"]').click();
        await flush();

        expect(setDetails).toHaveBeenCalledWith({
            recordId: '001000000000001',
            documentId: 'D2',
            category: '',
            tags: ''
        });
    });

    // A rendition is made after the upload, so the first request for it can fail.
    async function uploaded(documentIds) {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        element.shadowRoot
            .querySelector('lightning-file-upload')
            .dispatchEvent(new CustomEvent('uploadfinished', { detail: { files: documentIds.map((documentId) => ({ documentId })) } }));
        await flush();
        jest.useFakeTimers();
        return element;
    }
    const tileImage = (element) => element.shadowRoot.querySelector('li[data-id="D1"] img');
    const placeholder = (element) => element.shadowRoot.querySelector('li[data-id="D1"] .kilim-placeholder')?.textContent;
    const fail = async (element) => {
        tileImage(element).dispatchEvent(new CustomEvent('error'));
        await Promise.resolve();
    };
    const wait = async (ms) => {
        jest.advanceTimersByTime(ms);
        await Promise.resolve();
    };

    it('asks again for the preview of a just uploaded file, then keeps the placeholder', async () => {
        const element = await uploaded(['D1']);
        for (const [attempt, delay] of [[1, 2000], [2, 4000], [3, 8000]]) {
            await fail(element);
            expect(tileImage(element)).toBeNull();
            await wait(delay);
            expect(tileImage(element).getAttribute('src')).toContain(`versionId=V1&retry=${attempt}`);
        }
        await fail(element);
        await wait(60000);
        expect(placeholder(element)).toBe('PDF');
    });

    it('does not ask again for a file that was not just uploaded', async () => {
        const element = await uploaded(['D2']);
        await fail(element);
        await wait(60000);
        expect(placeholder(element)).toBe('PDF');
    });
});
