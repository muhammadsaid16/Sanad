import { describe, expect, it } from "vitest";
import { restoreSanadBackup } from "../sanad";

describe("backup validation", () => {
  it("rejects invalid backup payloads cleanly", async () => {
    await expect(restoreSanadBackup(null)).rejects.toThrow();
    await expect(restoreSanadBackup({ format: "wrong", version: 1 })).rejects.toThrow();
    await expect(
      restoreSanadBackup({ format: "sanad-backup", version: 2, profiles: [] })
    ).rejects.toThrow();
  });
});
