import type { UndoAction } from '../../core/types';

type Listener = (action: UndoAction | null) => void;

const MAX_HISTORY = 30;

/** A stack of reversible operations. The toast shows the latest for a few seconds. */
export class UndoManager {
  private static history: UndoAction[] = [];
  private static visible: UndoAction | null = null;
  private static timer: ReturnType<typeof setTimeout> | undefined;
  private static listeners = new Set<Listener>();

  static subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.visible);
    return () => {
      this.listeners.delete(listener);
    };
  }

  static push(description: string, executeUndo: () => Promise<void>, durationMs = 7000): void {
    const action: UndoAction = {
      id: 'undo_' + Math.random().toString(36).slice(2, 9),
      description,
      executeUndo,
      timestamp: Date.now()
    };
    this.history = [...this.history.slice(1 - MAX_HISTORY), action];
    this.show(action, durationMs);
  }

  /** Reverses the most recent operation. Returns what was undone. */
  static async undo(): Promise<string | undefined> {
    const action = this.history.pop();
    this.show(null);
    if (!action) return undefined;
    await action.executeUndo();
    return action.description;
  }

  /** Hides the toast. The operation can still be undone with the keyboard. */
  static dismiss(): void {
    this.show(null);
  }

  /** Forgets everything, for when the whole library was replaced. */
  static clear(): void {
    this.history = [];
    this.show(null);
  }

  private static show(action: UndoAction | null, durationMs = 0): void {
    clearTimeout(this.timer);
    this.visible = action;
    this.listeners.forEach(l => l(action));
    if (action) this.timer = setTimeout(() => this.show(null), durationMs);
  }
}
