// Pure helpers of the shelf: no platform calls, so they are easy to test and reuse.
import labelAllTypes from '@salesforce/label/c.Kilim_AllTypes';
import labelVideo from '@salesforce/label/c.Kilim_Video';
import labelAudio from '@salesforce/label/c.Kilim_Audio';
import labelImage from '@salesforce/label/c.Kilim_Image';
import labelDocument from '@salesforce/label/c.Kilim_Document';
import labelOther from '@salesforce/label/c.Kilim_Other';

const KINDS = {
    video: ['mp4', 'mov', 'm4v', 'webm'],
    audio: ['mp3', 'm4a', 'wav'],
    image: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
    pdf: ['pdf'],
    document: ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt']
};

export const KIND_OPTIONS = [
    { label: labelAllTypes, value: '' },
    { label: labelVideo, value: 'video' },
    { label: labelAudio, value: 'audio' },
    { label: labelImage, value: 'image' },
    { label: 'PDF', value: 'pdf' },
    { label: labelDocument, value: 'document' },
    { label: labelOther, value: 'other' }
];

/** Fills the {0} of a label. */
/** The height in pixels of a component's file area, for its `size` record page property. */
export function areaHeight(size) {
    if (size === 'short') {
        return 360;
    }
    return size === 'tall' ? 640 : 480;
}

export function format(text, value) {
    return text.replace('{0}', () => String(value));
}

export function kindOf(extension) {
    const ext = (extension || '').toLowerCase();
    return Object.keys(KINDS).find((kind) => KINDS[kind].includes(ext)) || 'other';
}

export function formatSize(bytes) {
    if (!bytes) {
        return '0 KB';
    }
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function splitTags(tags) {
    return (tags || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);
}

/** Folders in tree order, each with its depth (0 = top level). */
export function folderTree(folders, parentId = null, depth = 0) {
    return folders
        .filter((folder) => (folder.parentId || null) === parentId)
        .flatMap((folder) => [
            { ...folder, depth },
            ...folderTree(folders, folder.id, depth + 1)
        ]);
}

/**
 * Without an open folder, and in a search, the whole record is listed; an open folder lists its own files.
 */
export function visibleFiles(files, { folderId = null, search = '', kind = '' }) {
    const term = search.trim().toLowerCase();
    return files.filter((file) => {
        if (kind && kindOf(file.extension) !== kind) {
            return false;
        }
        if (!term) {
            return folderId === null || file.folderId === folderId;
        }
        return [file.title, file.extension, file.category, file.tags, file.owner].some((value) =>
            (value || '').toLowerCase().includes(term)
        );
    });
}
