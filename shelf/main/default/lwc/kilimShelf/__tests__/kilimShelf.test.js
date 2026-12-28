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

    it('moves and downloads the selected file from its panel', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        expect(element.shadowRoot.querySelector('a.kilim-download').getAttribute('href')).toBe(
            '/sfc/servlet.shepherd/document/download/D1'
        );
        type(element, 'select.kilim-move-one', 'f1');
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
});
