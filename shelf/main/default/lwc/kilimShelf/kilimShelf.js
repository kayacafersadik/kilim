import { LightningElement, api, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import getShelf from '@salesforce/apex/KilimShelfController.getShelf';
import createFolder from '@salesforce/apex/KilimShelfController.createFolder';
import renameFolder from '@salesforce/apex/KilimShelfController.renameFolder';
import deleteFolder from '@salesforce/apex/KilimShelfController.deleteFolder';
import moveFiles from '@salesforce/apex/KilimShelfController.moveFiles';
import setDetails from '@salesforce/apex/KilimShelfController.setDetails';
import { KIND_OPTIONS, areaHeight, folderTree, format, formatSize, kindOf, splitTags, visibleFiles } from 'c/kilimFiles';
import { lookStyle, previewUrl } from './shelfLook';
import { clampSize, loadSize, saveSize } from './previewSize';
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

import labelDownload from '@salesforce/label/c.Kilim_Download';
import labelMoveTo from '@salesforce/label/c.Kilim_ShelfMoveTo';
import labelFileCount from '@salesforce/label/c.Kilim_FileCount';
import labelOneFile from '@salesforce/label/c.Kilim_ShelfOneFile';
import labelMove from '@salesforce/label/c.Kilim_ShelfMove';
import labelOpenPreview from '@salesforce/label/c.Kilim_OpenPreview';
import labelEditDetails from '@salesforce/label/c.Kilim_ShelfEditDetails';
import labelResize from '@salesforce/label/c.Kilim_ShelfResize';

const ROOT = '';
// A rendition is made after the upload; these are the waits before asking for it again.
const RETRY_DELAYS = [2000, 4000, 8000];
// One arrow key press on the resize grip, in pixels.
const STEP = 24;
// What the detail column holds besides the preview: title, facts and buttons, and the fields when open.
const UNDER_PREVIEW = 192;
const UNDER_PREVIEW_EDITING = 304;
// Kilim dyes, one per top-level folder, repeating.
const DYES = ['#3c6390', '#1d7a6c', '#8b5283', '#b06a2c', '#b98a1b'];

export default class KilimShelf extends NavigationMixin(LightningElement) {
    /** Record page properties: 'light' (default) or 'dark', and a hex colour. */
    @api theme;
    @api accentColor;
    /** How high the file area is: 'short', 'standard' (default) or 'tall'. */
    @api size;

    _recordId;
    // Versions whose rendition did not load: drawn placeholders instead.
    failed = new Set();
    // Files uploaded here, how often each preview was asked again, and the waits still running.
    uploaded = new Set();
    retries = new Map();
    timers = new Map();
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
    // Move, category and tags are shown only when asked for.
    editing = false;
    // Set once the user drags or keys the grip.
    viewSize = loadSize();
    drag;
    // A chosen folder waits for the Move button.
    target;
    targetOne;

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
        uploadFiles: labelUploadFiles,
        download: labelDownload,
        moveTo: labelMoveTo,
        openPreview: labelOpenPreview,
        move: labelMove,
        editDetails: labelEditDetails,
        resize: labelResize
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
        this.forgetPreviews();
        this.target = undefined;
        this.targetOne = undefined;
        this.editing = false;
    }

    disconnectedCallback() {
        this.forgetPreviews();
    }

    forgetPreviews() {
        this.timers.forEach(clearTimeout);
        this.timers = new Map();
        this.retries = new Map();
        this.uploaded = new Set();
        this.failed = new Set();
    }

    preview(file, size) {
        const url = this.failed.has(file.versionId) ? '' : previewUrl(file, size);
        const retry = this.retries.get(file.versionId);
        return url && retry ? `${url}&retry=${retry}` : url;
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
            this.keepSelection();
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
    get lookStyle() {
        let height = areaHeight(this.size);
        let view = '';
        if (this.viewSize) {
            height = Math.max(height, this.viewSize.height + (this.showEdit ? UNDER_PREVIEW_EDITING : UNDER_PREVIEW));
            view = `--ks-view-w:${this.viewSize.width}px;--ks-view-h:${this.viewSize.height}px;`;
        }
        return `${lookStyle(this.theme, this.accentColor)}${view}--ks-height:${height}px;`;
    }
    get countLabel() {
        const { length } = this.shelf.files;
        return length === 1 ? labelOneFile : format(labelFileCount, length);
    }
    get mainClass() {
        const sized = this.viewSize ? ' kilim-sized' : '';
        return this.selected ? `kilim-main kilim-with-detail${sized}` : 'kilim-main';
    }
    get showEdit() {
        return this.canEdit && this.editing;
    }
    get detailClass() {
        return this.showEdit ? 'kilim-detail kilim-editing' : 'kilim-detail';
    }
    get editExpanded() {
        return this.editing ? 'true' : 'false';
    }
    get moveDisabled() {
        return this.busy || this.target === undefined;
    }
    get moveOneDisabled() {
        return this.busy || this.targetOne === undefined;
    }
    get kindOptions() {
        return KIND_OPTIONS.map((option) => ({ ...option, selected: option.value === this.kind }));
    }
    get folders() {
        const count = (id) => visibleFiles(this.shelf.files, { folderId: id }).length;
        const path = [];
        let top = -1;
        const rows = folderTree(this.shelf.folders).map((folder) => {
            path.length = folder.depth;
            path.push(folder.name);
            top += folder.depth === 0 ? 1 : 0;
            return { id: folder.id, name: path.join(' / '), dye: DYES[top % DYES.length] };
        });
        return [{ id: null, name: labelAllFiles }, ...rows].map((folder) => ({
            key: folder.id || ROOT,
            value: folder.id || ROOT,
            name: folder.name,
            count: count(folder.id),
            current: folder.id === this.folderId ? 'true' : 'false',
            dotStyle: folder.dye ? `background:${folder.dye}` : ''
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
            extensionLabel: (file.extension || '?').toUpperCase(),
            preview: this.preview(file, 'THUMB240BY180'),
            checked: this.checked.has(file.documentId),
            selectLabel: format(labelSelectFile, file.title),
            current: file.documentId === this.selectedId ? 'true' : 'false',
            // One tab stop for the whole grid; the arrow keys move inside it.
            tabIndex: file.documentId === this.selectedId ? 0 : -1,
            css: file.documentId === this.selectedId ? 'kilim-tile kilim-selected' : 'kilim-tile'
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
    get details() {
        const file = this.selected;
        return {
            meta: [formatSize(file.size), file.owner].filter(Boolean).join(' · '),
            tagList: splitTags(file.tags),
            download: `/sfc/servlet.shepherd/document/download/${file.documentId}`
        };
    }
    // Images, video and sound belong to the player; documents are shown by their rendition.
    get largePreview() {
        const file = this.selected;
        if (!file || kindOf(file.extension) === 'image') {
            return '';
        }
        return this.preview(file);
    }
    // A document with nothing to show large says what it is, like its tile does.
    get largeExtension() {
        const file = this.selected;
        if (!file || this.largePreview || ['image', 'video', 'audio'].includes(kindOf(file.extension))) {
            return '';
        }
        return (file.extension || '?').toUpperCase();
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

    // One listed file is always shown large; drafts belong to it alone.
    keepSelection() {
        const listed = visibleFiles(this.shelf.files, this);
        if (!listed.some((file) => file.documentId === this.selectedId)) {
            this.select(listed[0]?.documentId);
        }
    }
    select(documentId) {
        this.selectedId = documentId;
        this.targetOne = undefined;
        this.category = this.selected?.category || '';
        this.tags = this.selected?.tags || '';
    }

    openFolder(event) {
        this.folderId = event.currentTarget.dataset.id || null;
        this.checked = new Set();
        this.keepSelection();
    }
    handleSearch(event) {
        this.search = event.target.value;
        this.checked = new Set();
        this.keepSelection();
    }
    handleKind(event) {
        this.kind = event.target.value;
        this.checked = new Set();
        this.keepSelection();
    }
    handleSelect(event) {
        this.select(event.currentTarget.dataset.id);
    }
    // Where a drag or a key press starts from: the size on screen, or a usual one before layout.
    currentSize() {
        if (this.viewSize) {
            return this.viewSize;
        }
        const width = this.template.querySelector('.kilim-detail')?.getBoundingClientRect().width;
        const height = this.template.querySelector('.kilim-view')?.getBoundingClientRect().height;
        return { width: width || 480, height: height || 288 };
    }
    resizeTo(width, height) {
        const main = this.template.querySelector('.kilim-main')?.clientWidth;
        // The files keep room beside the preview.
        this.viewSize = clampSize({ width, height }, main ? main - 272 : undefined);
    }
    resetSize() {
        this.viewSize = undefined;
        saveSize();
    }
    handleGripDown(event) {
        if (event.button) {
            return;
        }
        event.preventDefault();
        event.target.setPointerCapture?.(event.pointerId);
        this.drag = { x: event.clientX, y: event.clientY, ...this.currentSize() };
    }
    handleGripMove(event) {
        if (this.drag) {
            const { x, y, width, height } = this.drag;
            this.resizeTo(width + event.clientX - x, height + event.clientY - y);
        }
    }
    handleGripUp() {
        if (this.drag) {
            this.drag = undefined;
            saveSize(this.viewSize);
        }
    }
    handleGripKey(event) {
        const change = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key];
        if (event.key === 'Home') {
            event.preventDefault();
            this.resetSize();
        } else if (change) {
            event.preventDefault();
            const { width, height } = this.currentSize();
            this.resizeTo(width + change[0], height + change[1]);
            saveSize(this.viewSize);
        }
    }
    handleEditToggle() {
        this.editing = !this.editing;
        // A folder chosen before is not shown again, so it is not kept.
        this.targetOne = undefined;
    }
    handleGridKey(event) {
        const tile = event.currentTarget.closest('li');
        const tiles = [...tile.parentElement.children];
        const from = tiles.indexOf(tile);
        const perRow = tiles.filter((other) => other.offsetTop === tiles[0].offsetTop).length;
        const to = {
            ArrowLeft: from - 1,
            ArrowRight: from + 1,
            ArrowUp: from - perRow < 0 ? from : from - perRow,
            ArrowDown: Math.min(from + perRow, tiles.length - 1),
            Home: 0,
            End: tiles.length - 1
        }[event.key];
        if (to === undefined) {
            return;
        }
        event.preventDefault();
        const next = tiles[Math.max(0, Math.min(to, tiles.length - 1))].querySelector('button.kilim-title');
        this.select(next.dataset.id);
        next.focus();
    }
    handlePreviewError(event) {
        const { version } = event.target.dataset;
        this.failed = new Set(this.failed).add(version);
        this.retryLater(version);
    }
    retryLater(version) {
        const file = this.shelf.files.find((row) => row.versionId === version);
        const attempt = this.retries.get(version) || 0;
        if (!this.uploaded.has(file?.documentId) || this.timers.has(version) || attempt >= RETRY_DELAYS.length) {
            return;
        }
        this.timers.set(
            version,
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => {
                this.timers.delete(version);
                this.retries.set(version, attempt + 1);
                const failed = new Set(this.failed);
                failed.delete(version);
                this.failed = failed;
            }, RETRY_DELAYS[attempt])
        );
    }
    handleOpenPreview() {
        this[NavigationMixin.Navigate]({
            type: 'standard__namedPage',
            attributes: { pageName: 'filePreview' },
            state: { selectedRecordId: this.selectedId }
        });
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
    // A closed select fires change on every arrow key in some browsers, so choosing does not move.
    handleTarget(event) {
        const { value } = event.target;
        this[event.target.dataset.target] = value === 'choose' ? undefined : value;
    }
    handleMove() {
        const folderId = this.target || null;
        this.target = undefined;
        return this.move([...this.checked], folderId);
    }
    handleMoveOne() {
        const folderId = this.targetOne || null;
        this.targetOne = undefined;
        const select = this.template.querySelector('select.kilim-move-one');
        select.value = 'choose';
        return this.move([this.selectedId], folderId);
    }
    move(documentIds, folderId) {
        return this.run(async () => {
            await moveFiles({ recordId: this.recordId, documentIds, folderId });
            this.checked = new Set();
        });
    }

    handleFolderName(event) {
        this.folderName = event.target.value;
    }
    handleCreate() {
        return this.run(async () => {
            await createFolder({ recordId: this.recordId, name: this.folderName, parentId: this.folderId });
            this.folderName = '';
        });
    }
    handleRename() {
        return this.run(async () => {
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
            await this.run(() => deleteFolder({ recordId: this.recordId, folderId: this.folderId }));
        }
    }
    handleDetails() {
        return this.run(() =>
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
        this.uploaded = new Set([...this.uploaded, ...documentIds]);
        this.failed = new Set();
        // A new upload lands in the folder that is open.
        return this.save(async () => {
            if (folderId) {
                await moveFiles({ recordId: this.recordId, documentIds, folderId });
            }
        });
    }

    // The user's own actions wait for each other; an upload that just finished is always filed.
    run(action) {
        return this.busy ? undefined : this.save(action);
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
