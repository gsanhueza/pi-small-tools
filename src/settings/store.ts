import { access, readFile, rename, writeFile } from "node:fs/promises";

/**
 * Read/write access to a settings.json file on behalf of this extension.
 * Owns serialization of writes and atomicity; knows nothing about pi's
 * SettingsManager.
 */
export class SettingsStore {
  constructor(private readonly path: string) {}

  /**
   * Whether the settings file exists on disk.
   * @returns True if the file is reachable via `access`.
   */
  async exists(): Promise<boolean> {
    try {
      await access(this.path);
      return true;
    } catch {
      return false;
    }
  }

  /** Serializes whole-file read-modify-write cycles (last write wins). */
  private writeQueue: Promise<void> = Promise.resolve();

  /**
   * Reads and parses the whole settings file.
   * Missing file → `{}`. Invalid JSON / other IO errors → throws
   * (never swallow: the caller must not overwrite a file it couldn't read).
   */
  async read(): Promise<Record<string, unknown>> {
    let raw: string;
    try {
      raw = await readFile(this.path, "utf-8");
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "ENOENT") return {};
      throw err;
    }
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch (err) {
      throw new Error(`Cannot parse ${this.path}: ${err}`);
    }
  }

  /** Serializes (2-space indent) and writes atomically via temp file + rename. */
  private async write(root: Record<string, unknown>): Promise<void> {
    const tmp = `${this.path}.tmp`;
    await writeFile(tmp, JSON.stringify(root, null, 2), "utf-8");
    await rename(tmp, this.path);
  }

  /**
   * Read-modify-write of one top-level key, queued so concurrent calls
   * apply in order (last write wins) instead of racing on the whole file.
   * The queue only serializes within this process — two pi sessions editing
   * the same file race on the whole file (last write wins).
   * Rejects if read or write fails; the queue itself never gets poisoned.
   *
   * If the update returns an empty object `{}`, the key is deleted
   * instead of being set to `{}` — this keeps settings.json clean when
   * all overrides are removed.
   */
  updateKey(key: string, update: (current: unknown) => unknown): Promise<void> {
    const run = async () => {
      const root = await this.read();
      const newValue = update(root[key]);
      if (
        typeof newValue === "object" &&
        newValue !== null &&
        !Array.isArray(newValue) &&
        Object.keys(newValue).length === 0
      ) {
        delete root[key];
      } else {
        root[key] = newValue;
      }
      await this.write(root);
    };
    const result = this.writeQueue.then(run, run);
    this.writeQueue = result.catch(() => {
      this.writeQueue = Promise.resolve();
    });
    return result;
  }
}
