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
import { KIND_OPTIONS, folderTree, format, formatSize, splitTags, visibleFiles } from 'c/kilimFiles';
import labelFiles from '@salesforce/label/c.Kilim_Files';
import labelLoadingFiles from '@salesforce/label/c.Kilim_LoadingFiles';
import labelSaving from '@salesforce/label/c.Kilim_Saving';
import labelSearch from '@salesforce/label/c.Kilim_Search';
import labelSearchHint from '@salesforce/label/c.Kilim_SearchHint';
import labelType from '@salesforce/label/c.Kilim_Type';
import labelFolders from '@salesforce/label/c.Kilim_Folders';
import labelFolderName from '@salesforce/label/c.Kilim_FolderName';
import labelNewFolder from '@salesforce/label/c.Kilim_NewFolder';
import labelRename from '@salesforce/label/c.Kilim_Rename';
import labelDeleteFolder from '@salesforce/label/c.Kilim_DeleteFolder';
import labelShelfTruncated from '@salesforce/label/c.Kilim_ShelfTruncated';
import labelSelectedFile from '@salesforce/label/c.Kilim_SelectedFile';
import labelCategory from '@salesforce/label/c.Kilim_Category';
import labelTags from '@salesforce/label/c.Kilim_Tags';
import labelSaveDetails from '@salesforce/label/c.Kilim_SaveDetails';
import labelUploadFiles from '@salesforce/label/c.Kilim_UploadFiles';
import labelAllFiles from '@salesforce/label/c.Kilim_AllFiles';
import labelTopLevel from '@salesforce/label/c.Kilim_TopLevel';
import labelSelectFile from '@salesforce/label/c.Kilim_SelectFile';
import labelMoveSelected from '@salesforce/label/c.Kilim_MoveSelected';
import labelNoMatch from '@salesforce/label/c.Kilim_NoMatch';
import labelNoFilesYet from '@salesforce/label/c.Kilim_NoFilesYet';
import labelLoadFailed from '@salesforce/label/c.Kilim_LoadFailed';
import labelNotSaved from '@salesforce/label/c.Kilim_NotSaved';
import labelDeleteFolderTitle from '@salesforce/label/c.Kilim_DeleteFolderTitle';
import labelDeleteFolderBody from '@salesforce/label/c.Kilim_DeleteFolderBody';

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
    label = {
        files: labelFiles,
        loadingFiles: labelLoadingFiles,
        saving: labelSaving,
        search: labelSearch,
        searchHint: labelSearchHint,
        type: labelType,
        folders: labelFolders,
        folderName: labelFolderName,
        newFolder: labelNewFolder,
        rename: labelRename,
        deleteFolder: labelDeleteFolder,
        shelfTruncated: labelShelfTruncated,
        selectedFile: labelSelectedFile,
        category: labelCategory,
        tags: labelTags,
        saveDetails: labelSaveDetails,
        uploadFiles: labelUploadFiles
    };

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
            this.errorMessage = error.body?.message || labelLoadFailed;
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
        const rows = [{ id: null, name: labelAllFiles, depth: -1 }, ...folderTree(this.shelf.folders)];
        return rows.map((folder) => ({
            key: folder.id || ROOT,
            value: folder.id || ROOT,
            name: folder.name,
            count: count(folder.id),
            current: folder.id === this.folderId ? 'true' : 'false',
            css: `kilim-folder kilim-depth-${folder.depth + 1}`
        }));
    }
    get moveOptions() {
        return [
            { label: labelTopLevel, value: ROOT },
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
            selectLabel: format(labelSelectFile, file.title),
            css: file.documentId === this.selectedId ? 'kilim-row kilim-selected' : 'kilim-row'
        }));
    }
    get isEmpty() {
        return this.files.length === 0;
    }
    get emptyText() {
        return this.search || this.kind ? labelNoMatch : labelNoFilesYet;
    }
    get selected() {
        return this.shelf?.files.find((file) => file.documentId === this.selectedId);
    }
    get showMove() {
        return this.canEdit && this.hasChecked;
    }

    get hasChecked() {
        return this.checked.size > 0;
    }
    get checkedLabel() {
        return format(labelMoveSelected, this.checked.size);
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
            message: labelDeleteFolderBody,
            label: labelDeleteFolderTitle,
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
                    title: labelNotSaved,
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
