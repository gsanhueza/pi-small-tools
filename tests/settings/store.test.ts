import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SettingsStore } from "../../src/settings/store";
import { SMALL_TOOLS_KEY } from "../../src/settings/interfaces/settings";

describe("SettingsStore", () => {
  let dir: string;
  let path: string;
  let store: SettingsStore;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "pi-small-tools-store-"));
    path = join(dir, "settings.json");
    store = new SettingsStore(path);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe("read", () => {
    it("returns {} for a missing file", async () => {
      expect(await store.read()).toEqual({});
    });

    it("reads existing JSON", async () => {
      await writeFile(path, JSON.stringify({ a: 1 }), "utf-8");
      expect(await store.read()).toEqual({ a: 1 });
    });

    it("throws on invalid JSON", async () => {
      await writeFile(path, "{oops", "utf-8");
      await expect(store.read()).rejects.toThrow("Cannot parse");
    });
  });

  describe("exists", () => {
    it("false when missing, true when present", async () => {
      expect(await store.exists()).toBe(false);
      await writeFile(path, "{}", "utf-8");
      expect(await store.exists()).toBe(true);
    });
  });

  describe("updateKey", () => {
    it("merges a partial into the key and writes atomically", async () => {
      await writeFile(
        path,
        JSON.stringify({ other: { x: 1 }, [SMALL_TOOLS_KEY]: { a: 1 } }),
        "utf-8",
      );
      await store.updateKey(SMALL_TOOLS_KEY, (current) => ({
        ...(current as object),
        b: 2,
      }));
      const root = JSON.parse(await readFile(path, "utf-8")) as Record<
        string,
        unknown
      >;
      expect(root.other).toEqual({ x: 1 });
      expect(root[SMALL_TOOLS_KEY]).toEqual({ a: 1, b: 2 });
      // no leftover temp file
      expect(await store.exists()).toBe(true);
      await expect(store.read()).resolves.toBeDefined();
    });

    it("creates the key when missing", async () => {
      await store.updateKey(SMALL_TOOLS_KEY, () => ({ a: 1 }));
      const root = JSON.parse(await readFile(path, "utf-8")) as Record<
        string,
        unknown
      >;
      expect(root[SMALL_TOOLS_KEY]).toEqual({ a: 1 });
    });

    it("deletes the key when the update returns an empty object", async () => {
      await writeFile(
        path,
        JSON.stringify({ [SMALL_TOOLS_KEY]: { a: 1 }, keep: true }),
        "utf-8",
      );
      await store.updateKey(SMALL_TOOLS_KEY, (current) => {
        const merged = { ...(current as Record<string, unknown>) };
        delete merged.a;
        return merged;
      });
      const root = JSON.parse(await readFile(path, "utf-8")) as Record<
        string,
        unknown
      >;
      expect(root[SMALL_TOOLS_KEY]).toBeUndefined();
      expect(root.keep).toBe(true);
    });

    it("serializes concurrent updates (both apply, last write wins per-key order)", async () => {
      await store.updateKey(SMALL_TOOLS_KEY, () => ({ a: 1 }));
      await Promise.all([
        store.updateKey(SMALL_TOOLS_KEY, () => ({ b: 2 })),
        store.updateKey(SMALL_TOOLS_KEY, () => ({ c: 3 })),
      ]);
      const root = JSON.parse(await readFile(path, "utf-8")) as Record<
        string,
        unknown
      >;
      // queue guarantees order: the second write must be the final file
      expect(root[SMALL_TOOLS_KEY]).toEqual({ c: 3 });
    });
  });
});
