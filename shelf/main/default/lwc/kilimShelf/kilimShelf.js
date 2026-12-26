import { LightningElement, api, wire } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import getShelf from '@salesforce/apex/KilimShelfController.getShelf';
import createFolder from '@salesforce/apex/KilimShelfController.createFolder';
import renameFolder from '@salesforce/apex/KilimShelfController.renameFolder';
import deleteFolder from '@salesforce/apex/KilimShelfController.deleteFolder';
import moveFiles from '@salesforce/apex/KilimShelfController.moveFiles';
import setDetails from '@salesforce/apex/KilimShelfController.setDetails';
import { KIND_OPTIONS, folderTree, formatSize, splitTags, visibleFiles } from 'c/kilimFiles';

const ROOT = '';

export default class KilimShelf extends LightningElement {
    _recordId;
    shelf;
    errorMessage;
    wiredShelf;
    folderId = null;
    search = '';
    kind = '';
    selectedId;
    category = '';
    tags = '';
    checked = new Set();
    folderName = '';
    busy = false;

    kindOptions = KIND_OPTIONS;

    @api
    get recordId() {
        return this._recordId;
    }
    set recordId(value) {
        if (value === this._recordId) {
            return;
        }
        // Nothing chosen or typed on one record may reach another.
        this._recordId = value;
        this.shelf = undefined;
        this.errorMessage = undefined;
        this.folderId = null;
        this.selectedId = undefined;
        this.checked = new Set();
        this.folderName = '';
        this.category = '';
        this.tags = '';
    }

    @wire(getShelf, { recordId: '$recordId' })
    wired(result) {
        this.wiredShelf = result;
        const { data, error } = result;
        if (data) {
            this.shelf = data;
            this.errorMessage = undefined;
            if (this.folderId && !data.folders.some((folder) => folder.id === this.folderId)) {
                this.folderId = null;
            }
            this.dropHiddenSelection();
        } else if (error) {
            this.shelf = undefined;
            this.errorMessage = error.body?.message || 'The files could not be loaded.';
        }
    }

    get loading() {
        return !this.shelf && !this.errorMessage;
    }
    get canEdit() {
        return this.shelf?.canEdit === true;
    }
    get folders() {
        const count = (id) => visibleFiles(this.shelf.files, { folderId: id }).length;
        const rows = [{ id: null, name: 'All files', depth: -1 }, ...folderTree(this.shelf.folders)];
        return rows.map((folder) => ({
            key: folder.id || ROOT,
            value: folder.id || ROOT,
            name: folder.name,
            count: count(folder.id),
            current: folder.id === this.folderId ? 'true' : 'false',
            css: `folder depth-${folder.depth + 1}`
        }));
    }
    get moveOptions() {
        return [
            { label: 'Top level', value: ROOT },
            ...folderTree(this.shelf?.folders || []).map((folder) => ({
                label: `${'– '.repeat(folder.depth)}${folder.name}`,
                value: folder.id
            }))
        ];
    }
    get files() {
        return visibleFiles(this.shelf.files, this).map((file) => ({
            ...file,
            sizeLabel: formatSize(file.size),
            extensionLabel: (file.extension || '?').toUpperCase(),
            tagList: splitTags(file.tags),
            checked: this.checked.has(file.documentId),
            selectLabel: `Select ${file.title}`,
            css: file.documentId === this.selectedId ? 'row selected' : 'row'
        }));
    }
    get isEmpty() {
        return this.files.length === 0;
    }
    get emptyText() {
        return this.search || this.kind ? 'No files match.' : 'No files here yet.';
    }
    get selected() {
        return this.shelf?.files.find((file) => file.documentId === this.selectedId);
    }
    get hasChecked() {
        return this.checked.size > 0;
    }
    get checkedLabel() {
        return `Move ${this.checked.size} selected to`;
    }
    get inFolder() {
        return this.folderId !== null;
    }

    // The panel belongs to a listed file: one that left the list is no longer chosen.
    dropHiddenSelection() {
        if (this.selectedId && !visibleFiles(this.shelf.files, this).some((file) => file.documentId === this.selectedId)) {
            this.selectedId = undefined;
        }
    }

    openFolder(event) {
        this.folderId = event.currentTarget.dataset.id || null;
        this.checked = new Set();
        this.dropHiddenSelection();
    }
    handleSearch(event) {
        this.search = event.target.value;
        this.checked = new Set();
        this.dropHiddenSelection();
    }
    handleKind(event) {
        this.kind = event.detail.value;
        this.checked = new Set();
        this.dropHiddenSelection();
    }
    handleSelect(event) {
        this.selectedId = event.currentTarget.dataset.id;
        this.category = this.selected?.category || '';
        this.tags = this.selected?.tags || '';
    }
    handleDraft(event) {
        this[event.target.dataset.field] = event.target.value;
    }
    handleCheck(event) {
        const checked = new Set(this.checked);
        const { id } = event.target.dataset;
        if (event.target.checked) {
            checked.add(id);
        } else {
            checked.delete(id);
        }
        this.checked = checked;
    }

    handleDragStart(event) {
        const { id } = event.currentTarget.dataset;
        this.dragged = this.checked.has(id) ? [...this.checked] : [id];
        event.dataTransfer?.setData('text/plain', id);
    }
    handleDragEnd() {
        this.dragged = undefined;
    }
    handleDragOver(event) {
        if (this.dragged && this.canEdit) {
            event.preventDefault();
        }
    }
    handleDrop(event) {
        event.preventDefault();
        if (this.dragged && this.canEdit) {
            this.move(this.dragged, event.currentTarget.dataset.id || null);
            this.dragged = undefined;
        }
    }
    handleMove(event) {
        const folderId = event.detail.value || null;
        // Cleared so that the same folder can be chosen again after a failure.
        event.target.value = null;
        this.move([...this.checked], folderId);
    }
    move(documentIds, folderId) {
        return this.save(async () => {
            await moveFiles({ recordId: this.recordId, documentIds, folderId });
            this.checked = new Set();
        });
    }

    handleFolderName(event) {
        this.folderName = event.target.value;
    }
    handleCreate() {
        return this.save(async () => {
            await createFolder({ recordId: this.recordId, name: this.folderName, parentId: this.folderId });
            this.folderName = '';
        });
    }
    handleRename() {
        return this.save(async () => {
            await renameFolder({ recordId: this.recordId, folderId: this.folderId, name: this.folderName });
            this.folderName = '';
        });
    }
    async handleDeleteFolder() {
        const confirmed = await LightningConfirm.open({
            message: 'Its files and subfolders move one level up. No file is deleted.',
            label: 'Delete this folder?',
            theme: 'warning'
        });
        if (confirmed) {
            await this.save(() => deleteFolder({ recordId: this.recordId, folderId: this.folderId }));
        }
    }
    handleDetails() {
        return this.save(() =>
            setDetails({
                recordId: this.recordId,
                documentId: this.selectedId,
                category: this.category,
                tags: this.tags
            })
        );
    }
    handleUploadFinished(event) {
        const documentIds = event.detail.files.map((file) => file.documentId);
        const folderId = this.folderId;
        // A new upload lands in the folder that is open.
        return this.save(async () => {
            if (folderId) {
                await moveFiles({ recordId: this.recordId, documentIds, folderId });
            }
        });
    }

    async save(action) {
        this.busy = true;
        try {
            await action();
        } catch (error) {
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Not saved',
                    message: error.body?.message || error.message,
                    variant: 'error'
                })
            );
        } finally {
            await refreshApex(this.wiredShelf);
            this.busy = false;
        }
    }
}
