import { LightningElement, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { kindOf } from 'c/kilimFiles';

const PLAYABLE = ['video', 'audio', 'image', 'pdf'];

/**
 * Shows one file. Tries the direct download URL, then a blob of the same file,
 * and finally offers the Salesforce preview.
 */
export default class KilimPlayer extends NavigationMixin(LightningElement) {
    src;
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

    disconnectedCallback() {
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
    get isPdf() {
        return this.playable && this.kind === 'pdf';
    }
    get message() {
        return this.failed
            ? 'This file could not be shown here.'
            : 'This type opens in the Salesforce preview.';
    }

    async handleError() {
        const version = this._file.versionId;
        if (this.src.startsWith('blob:')) {
            this.failed = true;
            return;
        }
        try {
            const response = await fetch(this.url);
            if (!response.ok) {
                throw new Error(response.statusText);
            }
            const blob = await response.blob();
            if (version === this._file?.versionId) {
                this.src = URL.createObjectURL(blob);
            }
        } catch (e) {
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
