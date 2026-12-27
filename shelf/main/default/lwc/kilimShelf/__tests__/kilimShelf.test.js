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
const titles = (element) => all(element, 'button.kilim-title').map((b) => b.textContent);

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

    it('closes the file panel when the list no longer holds the file', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        element.shadowRoot.querySelector('button.kilim-title').click();
        await flush();
        const panel = () => element.shadowRoot.querySelector('c-kilim-player');
        expect(panel()).not.toBeNull();

        all(element, 'button.kilim-folder')[1].click();
        await flush();
        expect(panel()).toBeNull();
        all(element, 'button.kilim-folder')[0].click();
        await flush();
        expect(panel()).toBeNull();

        element.shadowRoot.querySelector('button.kilim-title').click();
        await flush();
        const search = element.shadowRoot.querySelector('lightning-input'); // the search box comes first
        search.value = 'scan';
        search.dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(panel()).toBeNull();
    });

    it('moves checked files with the combobox', async () => {
        const element = mount();
        getShelf.emit(shelf());
        await flush();
        const box = element.shadowRoot.querySelector('input[type="checkbox"]');
        box.checked = true;
        box.dispatchEvent(new CustomEvent('change'));
        await flush();

        element.shadowRoot
            .querySelector('lightning-combobox.kilim-move')
            .dispatchEvent(new CustomEvent('change', { detail: { value: 'f1' } }));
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
        element.shadowRoot.querySelector('li.kilim-row').dispatchEvent(new CustomEvent('dragstart'));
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

        element.shadowRoot.querySelector('lightning-button[data-action="create"]').click();
        await flush();

        expect(toast.mock.calls[0][0].detail.message).toBe('Enter a folder name.');
    });

    it('hides editing from a read-only user', async () => {
        const element = mount();
        getShelf.emit(shelf(false));
        await flush();
        expect(element.shadowRoot.querySelector('input[type="checkbox"]')).toBeNull();
        expect(element.shadowRoot.querySelector('lightning-file-upload')).toBeNull();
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
        element.shadowRoot.querySelector('button.kilim-title').click();
        await flush();
        const tags = () => element.shadowRoot.querySelector('lightning-input[data-field="tags"]');
        tags().value = 'typed';
        tags().dispatchEvent(new CustomEvent('change'));

        all(element, 'button.kilim-folder')[1].click();
        await flush();
        element.shadowRoot.querySelector('button.kilim-title').click();
        await flush();
        element.shadowRoot.querySelector('lightning-button[data-action="details"]').click();
        await flush();

        expect(setDetails).toHaveBeenCalledWith({
            recordId: '001000000000001',
            documentId: 'D2',
            category: '',
            tags: ''
        });
    });
});
