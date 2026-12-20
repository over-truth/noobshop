import { describe, expect, it } from "vitest";
import { validateUpload, MAX_UPLOAD_BYTES } from "@/lib/media";

describe("media upload validation", () => {
  it("accepts common image types", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/avif"]) {
      expect(validateUpload({ name: "a.png", type, size: 1024 })).toBeNull();
    }
  });
  it("rejects non-image types", () => {
    expect(validateUpload({ name: "a.pdf", type: "application/pdf", size: 1024 })).toMatch(/不支持/);
    expect(validateUpload({ name: "a.exe", type: "application/octet-stream", size: 1024 })).toMatch(/不支持/);
  });
  it("rejects files over the size limit", () => {
    expect(validateUpload({ name: "big.png", type: "image/png", size: MAX_UPLOAD_BYTES + 1 })).toMatch(/10MB/);
  });
});
