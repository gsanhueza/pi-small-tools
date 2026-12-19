import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SettingsStore } from "../../src/settings/store";
import { SettingsWriter } from "../../src/settings/writer";
import { SMALL_TOOLS_KEY } from "../../src/settings/interfaces/settings";

describe("SettingsWriter.deleteSetting", () => {
  let dir: string;
  let globalPath: string;
  let projectPath: string;
  let writer: SettingsWriter;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "pi-small-tools-writer-"));
    globalPath = join(dir, "global", "settings.json");
    projectPath = join(dir, "project", ".pi", "settings.json");
    await mkdir(join(dir, "global"), { recursive: true });
    const globalStore = new SettingsStore(globalPath);
    const projectStore = new SettingsStore(projectPath);
    // SettingsManager is only used for reload(); not exercised here.
    writer = new SettingsWriter(
      { reload: async () => {} } as never,
      globalStore,
      projectStore,
    );
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("deletes from both existing stores", async () => {
    await mkdir(join(dir, "project", ".pi"), { recursive: true });
    await writeFile(
      globalPath,
      JSON.stringify({ [SMALL_TOOLS_KEY]: { capitalize: true } }),
      "utf-8",
    );
    await writeFile(
      projectPath,
      JSON.stringify({ [SMALL_TOOLS_KEY]: { capitalize: false } }),
      "utf-8",
    );

    await writer.deleteSetting("capitalize");

    // last key removed → the smallTools block itself is dropped (store behavior)
    expect(
      JSON.parse(await readFile(globalPath, "utf-8"))[SMALL_TOOLS_KEY],
    ).toBeUndefined();
    expect(
      JSON.parse(await readFile(projectPath, "utf-8"))[SMALL_TOOLS_KEY],
    ).toBeUndefined();
  });

  it("skips a missing project store and still deletes from global", async () => {
    await writeFile(
      globalPath,
      JSON.stringify({ [SMALL_TOOLS_KEY]: { capitalize: true } }),
      "utf-8",
    );
    // no project/.pi directory at all

    await writer.deleteSetting("capitalize");

    expect(
      JSON.parse(await readFile(globalPath, "utf-8"))[SMALL_TOOLS_KEY],
    ).toBeUndefined();
    // nothing was created under the project path
    await expect(
      mkdir(join(dir, "project", ".pi"), { recursive: true }),
    ).resolves.toBeDefined();
  });

  it("does nothing when both files are missing", async () => {
    await expect(writer.deleteSetting("capitalize")).resolves.toBeUndefined();
  });
});
