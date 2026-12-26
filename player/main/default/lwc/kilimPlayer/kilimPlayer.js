import { LightningElement, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { kindOf } from 'c/kilimFiles';
import labelOpenPreview from '@salesforce/label/c.Kilim_OpenPreview';
import labelOpensInPreview from '@salesforce/label/c.Kilim_OpensInPreview';
import labelNotShown from '@salesforce/label/c.Kilim_NotShown';

// PDF is left out: the download URL is served as an attachment, so a frame would download it.
const PLAYABLE = ['video', 'audio', 'image'];
// The blob fallback holds the whole file in memory.
const MAX_BLOB_BYTES = 50 * 1024 * 1024;

/**
 * Shows one file. Tries the direct download URL, then a blob of the same file,
 * and finally offers the Salesforce preview.
 */
export default class KilimPlayer extends NavigationMixin(LightningElement) {
    src;
    label = { openPreview: labelOpenPreview };
    failed = false;
    _file;

    @api
    get file() {
        return this._file;
    }
    set file(value) {
        if (value?.versionId === this._file?.versionId) {
            this._file = value;
            return;
        }
        this.revoke();
        this._file = value;
        this.failed = false;
        this.src = value ? this.url : undefined;
    }

    connectedCallback() {
        this.removed = false;
    }

    disconnectedCallback() {
        this.removed = true;
        this.revoke();
    }

    get url() {
        return `/sfc/servlet.shepherd/version/download/${this._file.versionId}`;
    }
    get kind() {
        return kindOf(this._file?.extension);
    }
    get playable() {
        return PLAYABLE.includes(this.kind) && !this.failed;
    }
    get unplayable() {
        return !this.playable;
    }
    get isVideo() {
        return this.playable && this.kind === 'video';
    }
    get isAudio() {
        return this.playable && this.kind === 'audio';
    }
    get isImage() {
        return this.playable && this.kind === 'image';
    }
    get message() {
        return this.failed ? labelNotShown : labelOpensInPreview;
    }

    async handleError() {
        const version = this._file.versionId;
        if (this.src.startsWith('blob:') || this._file.size > MAX_BLOB_BYTES) {
            this.failed = true;
            return;
        }
        try {
            const response = await fetch(this.url);
            if (!response.ok) {
                throw new Error(response.statusText);
            }
            const blob = await response.blob();
            // A removed player would never release the blob.
            if (!this.removed && version === this._file?.versionId) {
                this.src = URL.createObjectURL(blob);
            }
        } catch {
            if (version === this._file?.versionId) {
                this.failed = true;
            }
        }
    }

    handlePreview() {
        this[NavigationMixin.Navigate]({
            type: 'standard__namedPage',
            attributes: { pageName: 'filePreview' },
            state: { selectedRecordId: this._file.documentId }
        });
    }

    revoke() {
        if (this.src?.startsWith('blob:')) {
            URL.revokeObjectURL(this.src);
        }
    }
}
