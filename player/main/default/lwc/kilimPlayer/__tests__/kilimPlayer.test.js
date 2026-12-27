import { createElement } from 'lwc';
import KilimPlayer from 'c/kilimPlayer';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const video = { documentId: 'D1', versionId: 'V1', title: 'Demo', extension: 'mp4' };

function mount(file) {
    const element = createElement('c-kilim-player', { is: KilimPlayer });
    element.file = file;
    document.body.appendChild(element);
    return element;
}

describe('c-kilim-player', () => {
    beforeEach(() => {
        URL.createObjectURL = jest.fn(() => 'blob:demo');
        URL.revokeObjectURL = jest.fn();
    });
    afterEach(() => {
        document.body.innerHTML = '';
        delete global.fetch;
    });

    it('plays a video from the download URL', () => {
        const element = mount(video);
        const player = element.shadowRoot.querySelector('video');
        expect(player.getAttribute('src') || player.src).toContain('/version/download/V1');
    });

    it('falls back to a blob, then to a message', async () => {
        global.fetch = jest.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve({}) }));
        const element = mount(video);
        element.shadowRoot.querySelector('video').dispatchEvent(new CustomEvent('error'));
        await flush();
        const player = element.shadowRoot.querySelector('video');
        expect(player.src).toContain('blob:demo');

        player.dispatchEvent(new CustomEvent('error'));
        await flush();
        expect(element.shadowRoot.querySelector('video')).toBeNull();
        expect(element.shadowRoot.querySelector('.kilim-note').textContent).toContain('c.Kilim_NotShown');
    });

    it('keeps no blob when the player is removed while it loads', async () => {
        let answer;
        global.fetch = jest.fn(() => new Promise((resolve) => (answer = resolve)));
        const element = mount(video);
        element.shadowRoot.querySelector('video').dispatchEvent(new CustomEvent('error'));
        element.remove();
        answer({ ok: true, blob: () => Promise.resolve({}) });
        await flush();
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('offers only the preview for other types', () => {
        const element = mount({ ...video, extension: 'docx' });
        expect(element.shadowRoot.querySelector('.kilim-note').textContent).toContain('c.Kilim_OpensInPreview');
        expect(element.shadowRoot.querySelector('lightning-button')).not.toBeNull();
    });
});
