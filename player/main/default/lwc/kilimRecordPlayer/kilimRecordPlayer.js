import { LightningElement, api, wire } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getFiles from '@salesforce/apex/KilimPlayerController.getFiles';
import { areaHeight, formatSize } from 'c/kilimFiles';
import labelPlayer from '@salesforce/label/c.Kilim_Player';
import labelRefresh from '@salesforce/label/c.Kilim_Refresh';
import labelLoadingFiles from '@salesforce/label/c.Kilim_LoadingFiles';
import labelNoFilesYet from '@salesforce/label/c.Kilim_NoFilesYet';
import labelPlayerTruncated from '@salesforce/label/c.Kilim_PlayerTruncated';
import labelLoadFailed from '@salesforce/label/c.Kilim_LoadFailed';

/** Lists the files of a record and plays the chosen one. */
export default class KilimRecordPlayer extends LightningElement {
    /** How high the file list is at most: 'short', 'standard' (default) or 'tall'. */
    @api size;
    _recordId;
    playlist;
    errorMessage;
    selectedId;
    label = { player: labelPlayer, refresh: labelRefresh, loadingFiles: labelLoadingFiles, noFilesYet: labelNoFilesYet, playerTruncated: labelPlayerTruncated };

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
            this.errorMessage = error.body?.message || labelLoadFailed;
        }
    }

    get loading() {
        return !this.playlist && !this.errorMessage;
    }
    get listStyle() {
        return `--kilim-files-height:${areaHeight(this.size)}px`;
    }
    get files() {
        return this.playlist.files.map((file) => ({
            ...file,
            sizeLabel: formatSize(file.size),
            extensionLabel: (file.extension || '?').toUpperCase(),
            css: file.documentId === this.selectedId ? 'kilim-row kilim-selected' : 'kilim-row',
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
