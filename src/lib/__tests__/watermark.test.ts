import { describe, expect, it } from "vitest";
import { PHOTO_LIMITS, validatePhotoFiles } from "../watermark";

function imageFile(size: number, type = "image/jpeg") {
  return new File([new Uint8Array(size)], "router.jpg", { type });
}

describe("photo evidence validation", () => {
  it("accepts images within the file and total size limits", () => {
    expect(validatePhotoFiles([imageFile(1024), imageFile(2048)])).toBeNull();
  });

  it("rejects non-image and empty files", () => {
    expect(validatePhotoFiles([imageFile(1024, "application/pdf")])).toContain("صور صالحة");
    expect(validatePhotoFiles([imageFile(0)])).toContain("صور صالحة");
  });

  it("enforces the maximum number of attached images", () => {
    const files = Array.from({ length: PHOTO_LIMITS.maxFiles + 1 }, () => imageFile(1));
    expect(validatePhotoFiles(files)).toContain("5 صور");
  });

  it("enforces individual and combined file size limits", () => {
    expect(validatePhotoFiles([imageFile(PHOTO_LIMITS.maxFileBytes + 1)])).toContain(
      "10 ميجابايت"
    );
    expect(
      validatePhotoFiles([
        imageFile(PHOTO_LIMITS.maxFileBytes),
        imageFile(PHOTO_LIMITS.maxFileBytes),
        imageFile(1),
      ])
    ).toContain("20 ميجابايت");
  });
});
