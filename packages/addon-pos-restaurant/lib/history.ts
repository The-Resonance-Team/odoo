// Port of the floor-plan undo/redo stack
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/utils/history.js).
// It keeps at most MAX_ITEMS entries and drops the redo branch on a new add.

const MAX_ITEMS = 50;

export class History<T> {
  items: T[] = [];
  index = -1;

  reset(): void {
    this.items = [];
    this.index = -1;
  }

  add(item: T): void {
    // If we are not at the end of the history, remove all forward items
    if (this.index < this.items.length - 1) {
      this.items = this.items.slice(0, this.index + 1);
    }
    this.items.push(item);
    if (this.items.length > MAX_ITEMS) {
      this.items.shift(); // Remove oldest item
    } else {
      this.index++;
    }
  }

  undo(): T | null {
    if (this.canUndo()) {
      const item = this.items[this.index];
      this.index--;
      return item;
    }
    return null;
  }

  redo(): T | null {
    if (this.canRedo()) {
      this.index++;
      return this.items[this.index];
    }
    return null;
  }

  canUndo(): boolean {
    return this.index >= 0;
  }

  canRedo(): boolean {
    return this.index < this.items.length - 1;
  }
}
