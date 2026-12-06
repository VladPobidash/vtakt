import { describe, expect, it } from "vitest";
import { backupBehind } from "./backup.ts";

describe("backupBehind", () => {
  it("is false with nothing stored", () => {
    expect(backupBehind(null, [])).toBe(false);
  });
  it("is true when there has never been a backup", () => {
    expect(backupBehind(null, [{ updatedAt: 1 }])).toBe(true);
  });
  it("is true only when a file changed after the backup", () => {
    expect(backupBehind(10, [{ updatedAt: 5 }, { updatedAt: 10 }])).toBe(false);
    expect(backupBehind(10, [{ updatedAt: 5 }, { updatedAt: 11 }])).toBe(true);
  });
});
