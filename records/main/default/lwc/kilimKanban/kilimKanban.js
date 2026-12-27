import { LightningElement, api } from 'lwc';
import { toneOf } from 'c/kilimFormat';
import labelBoard from '@salesforce/label/c.Kilim_Board';
import labelNoCards from '@salesforce/label/c.Kilim_NoCards';
import labelMoveTo from '@salesforce/label/c.Kilim_MoveTo';
import labelMoveUp from '@salesforce/label/c.Kilim_MoveUp';
import labelMoveDown from '@salesforce/label/c.Kilim_MoveDown';
import labelMoved from '@salesforce/label/c.Kilim_Moved';
import labelNotMoved from '@salesforce/label/c.Kilim_NotMoved';

const fill = (text, ...values) => text.replace(/\{(\d)\}/g, (match, index) => values[index]);

/**
 * Columns of cards. A card moves by drag and drop, or with its arrow buttons.
 * Fires a cancelable "move" { cardId, fromColumn, toColumn, fromIndex, toIndex };
 * preventDefault() leaves the card where it was. The caller's data is never changed.
 */
export default class KilimKanban extends LightningElement {
    labels = { noCards: labelNoCards };

    /** The name of the board for screen readers. */
    @api label = labelBoard;

    board = [];
    announcement = '';
    draggedId;
    focusTarget;
    /** { column, card } that the dragged card is over */
    over;

    /** [{ id, label, summary, tone, cards: [{ id, title, subtitle, avatarName, owner, badgeLabel, badgeVariant }] }] */
    @api
    get columns() {
        return this.board;
    }
    set columns(value) {
        this.board = (value || []).map((column) => ({
            ...column,
            cards: (column.cards || []).map((card) => ({ ...card }))
        }));
    }

    get viewColumns() {
        return this.board.map((column, columnIndex) => ({
            id: column.id,
            columnClass: String(column.id) === this.over?.column ? 'kilim-column kilim-over' : 'kilim-column',
            label: column.label,
            count: column.cards.length,
            summary: column.summary,
            headClass: `kilim-head kilim-tone-${toneOf(column.tone || 'indigo')}`,
            isEmpty: column.cards.length === 0,
            cards: column.cards.map((card, index) => ({
                ...card,
                cardClass: String(card.id) === this.over?.card ? 'kilim-card kilim-over' : 'kilim-card',
                tone: column.tone || 'indigo',
                moves: this.movesFor(card, columnIndex, index)
            }))
        }));
    }

    movesFor(card, columnIndex, index) {
        const previous = this.board[columnIndex - 1];
        const next = this.board[columnIndex + 1];
        const last = this.board[columnIndex].cards.length - 1;
        return [
            { direction: 'left', mark: '←', off: !previous, name: fill(labelMoveTo, card.title, previous?.label ?? '') },
            { direction: 'up', mark: '↑', off: index === 0, name: fill(labelMoveUp, card.title) },
            { direction: 'down', mark: '↓', off: index === last, name: fill(labelMoveDown, card.title) },
            { direction: 'right', mark: '→', off: !next, name: fill(labelMoveTo, card.title, next?.label ?? '') }
        ].map((move) => ({
            ...move,
            // An unused arrow keeps its place and the focus, so it is not "disabled".
            disabled: move.off ? 'true' : 'false',
            name: move.off ? fill(labelNotMoved, card.title) : move.name
        }));
    }

    renderedCallback() {
        const target = this.focusTarget;
        if (!target) {
            return;
        }
        this.focusTarget = undefined;
        // A card that changed column is a new element: give it the focus back.
        const button = [...this.template.querySelectorAll('button')].find(
            (item) => item.dataset.card === target.card && item.dataset.direction === target.direction
        );
        button?.focus();
    }

    locate(cardId) {
        for (let column = 0; column < this.board.length; column++) {
            const index = this.board[column].cards.findIndex((card) => String(card.id) === cardId);
            if (index >= 0) {
                return { column, index };
            }
        }
        return undefined;
    }

    /** Returns true when the card moved. */
    move(cardId, toColumnIndex, toIndex) {
        const from = this.locate(cardId);
        const target = this.board[toColumnIndex];
        if (!from || !target) {
            return false;
        }
        const before = this.board;
        const source = before[from.column];
        const card = source.cards[from.index];
        const room = target.cards.length - (target === source ? 1 : 0);
        const index = Math.max(0, Math.min(toIndex, room));
        if (target === source && index === from.index) {
            return false;
        }
        const event = new CustomEvent('move', {
            cancelable: true,
            detail: {
                cardId: card.id,
                fromColumn: source.id,
                toColumn: target.id,
                fromIndex: from.index,
                toIndex: index
            }
        });
        if (!this.dispatchEvent(event)) {
            this.announce(fill(labelNotMoved, card.title));
            return false;
        }
        // A listener may have set new columns while it ran: then those are the truth.
        if (this.board === before) {
            const board = before.map((column) => ({ ...column, cards: column.cards.filter((item) => item !== card) }));
            board[toColumnIndex].cards.splice(index, 0, card);
            this.board = board;
        }
        const to = this.locate(String(card.id));
        const column = to && this.board[to.column];
        if (!column || column.id !== target.id) {
            this.announce(fill(labelNotMoved, card.title));
            return false;
        }
        this.announce(fill(labelMoved, card.title, column.label, to.index + 1, column.cards.length));
        return true;
    }

    // The same words twice are not read twice; a trailing space makes them new.
    announce(text) {
        this.announcement = this.announcement === text ? `${text}\u00a0` : text;
    }

    handleMove(event) {
        const { card, direction } = event.currentTarget.dataset;
        if (event.currentTarget.getAttribute('aria-disabled') === 'true') {
            return;
        }
        const { column, index } = this.locate(card);
        const columnStep = { left: -1, right: 1 }[direction] || 0;
        const indexStep = { up: -1, down: 1 }[direction] || 0;
        // A card that changes column keeps its height on the board where it can.
        if (this.move(card, column + columnStep, index + indexStep)) {
            this.focusTarget = { card, direction };
        }
    }

    handleDragStart(event) {
        this.draggedId = event.currentTarget.dataset.card;
        // Firefox starts a drag only with data.
        event.dataTransfer?.setData('text/plain', this.draggedId);
    }
    handleDragEnd() {
        this.draggedId = undefined;
        this.over = undefined;
    }
    handleDragOver(event) {
        // Only cards of this board can be dropped here.
        if (this.draggedId !== undefined) {
            event.preventDefault();
            const { column } = event.currentTarget.dataset;
            const card = event.target.closest('li')?.dataset.card;
            if (column !== this.over?.column || card !== this.over?.card) {
                this.over = { column, card };
            }
        }
    }
    handleDragLeave(event) {
        // Moving between the cards of a column is not leaving it.
        if (!event.currentTarget.contains(event.relatedTarget)) {
            this.over = undefined;
        }
    }
    handleDrop(event) {
        if (this.draggedId === undefined) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const { column, card } = event.currentTarget.dataset;
        const toColumn = card === undefined ? this.board.findIndex((item) => String(item.id) === column) : this.locate(card).column;
        // On a card: take its place. On a column: go to the end.
        const toIndex = card === undefined ? this.board[toColumn].cards.length : this.locate(card).index;
        const dragged = this.draggedId;
        this.draggedId = undefined;
        this.over = undefined;
        this.move(dragged, toColumn, toIndex);
    }
}
