'use strict';
// Undo and redo over whole-state snapshots.

var GA = GA || {};

GA.history = (() => {
  class History {
    undoStack = [];
    redoStack = [];
    lastKey = '';
    lastTime = 0;

    constructor(take, apply, limit = 100) {
      this.take = take;
      this.apply = apply;
      this.limit = limit;
    }

    get canUndo() {
      return this.undoStack.length > 0;
    }
    get canRedo() {
      return this.redoStack.length > 0;
    }

    /**
     * Call right before a change. Calls that share a key and follow each other
     * within a second (dragging a slider or a color) fold into one step.
     */
    checkpoint(key = '') {
      const now = performance.now();
      if (key && key === this.lastKey && now - this.lastTime < 1000) {
        this.lastTime = now;
        return;
      }
      this.undoStack.push(this.take());
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      this.lastKey = key;
      this.lastTime = now;
    }

    undo() {
      const state = this.undoStack.pop();
      if (!state) return false;
      this.redoStack.push(this.take());
      this.lastKey = '';
      this.apply(state);
      return true;
    }

    redo() {
      const state = this.redoStack.pop();
      if (!state) return false;
      this.undoStack.push(this.take());
      this.lastKey = '';
      this.apply(state);
      return true;
    }

    clear() {
      this.undoStack.length = 0;
      this.redoStack.length = 0;
      this.lastKey = '';
    }
  }

  return {
    History,
  };
})();
