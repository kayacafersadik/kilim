import { LightningElement, api, wire } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getFiles from '@salesforce/apex/KilimPlayerController.getFiles';
import { formatSize } from 'c/kilimFiles';

/** Lists the files of a record and plays the chosen one. */
export default class KilimRecordPlayer extends LightningElement {
    _recordId;
    playlist;
    errorMessage;
    selectedId;

    @api
    get recordId() {
        return this._recordId;
    }
    set recordId(value) {
        if (value === this._recordId) {
            return;
        }
        // Nothing chosen on one record may reach another.
        this._recordId = value;
        this.playlist = undefined;
        this.errorMessage = undefined;
        this.selectedId = undefined;
    }

    @wire(getFiles, { recordId: '$recordId' })
    wired(result) {
        this.wiredFiles = result;
        const { data, error } = result;
        if (data) {
            this.playlist = data;
            this.errorMessage = undefined;
        } else if (error) {
            this.playlist = undefined;
            this.errorMessage = error.body?.message || 'The files could not be loaded.';
        }
    }

    get loading() {
        return !this.playlist && !this.errorMessage;
    }
    get files() {
        return this.playlist.files.map((file) => ({
            ...file,
            sizeLabel: formatSize(file.size),
            extensionLabel: (file.extension || '?').toUpperCase(),
            css: file.documentId === this.selectedId ? 'row selected' : 'row',
            current: file.documentId === this.selectedId ? 'true' : 'false'
        }));
    }
    get isEmpty() {
        return this.playlist.files.length === 0;
    }
    get selected() {
        return this.playlist?.files.find((file) => file.documentId === this.selectedId);
    }

    // The list is cached, so a file added elsewhere on the page needs asking for.
    handleRefresh() {
        return refreshApex(this.wiredFiles);
    }

    handleSelect(event) {
        this.selectedId = event.currentTarget.dataset.id;
    }
}
