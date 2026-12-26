import { kindOf, formatSize, splitTags, folderTree, visibleFiles } from 'c/kilimFiles';

const files = [
    { documentId: '1', title: 'Contract', extension: 'PDF', folderId: null, tags: 'signed' },
    { documentId: '2', title: 'Demo', extension: 'mp4', folderId: 'f1', category: 'Sales' }
];

describe('c-kilim-files', () => {
    it('knows the kind of a file', () => {
        expect(kindOf('PDF')).toBe('pdf');
        expect(kindOf('zip')).toBe('other');
        expect(kindOf(undefined)).toBe('other');
    });

    it('formats sizes and tags', () => {
        expect(formatSize(0)).toBe('0 KB');
        expect(formatSize(10)).toBe('1 KB');
        expect(formatSize(2 * 1024 * 1024)).toBe('2.0 MB');
        expect(splitTags(' a, ,b ')).toEqual(['a', 'b']);
    });

    it('orders folders as a tree', () => {
        const tree = folderTree([
            { id: 'b', parentId: 'a' },
            { id: 'c' },
            { id: 'a' }
        ]);
        expect(tree.map((f) => [f.id, f.depth])).toEqual([
            ['c', 0],
            ['a', 0],
            ['b', 1]
        ]);
    });

    it('lists the open folder, and searches every folder', () => {
        expect(visibleFiles(files, {}).map((f) => f.documentId)).toEqual(['1', '2']);
        expect(visibleFiles(files, { folderId: 'f1' }).map((f) => f.documentId)).toEqual(['2']);
        expect(visibleFiles(files, { search: 'sales' }).map((f) => f.documentId)).toEqual(['2']);
        expect(visibleFiles(files, { search: 'o', kind: 'pdf' }).map((f) => f.documentId)).toEqual(['1']);
    });
});
