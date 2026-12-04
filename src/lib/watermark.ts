import type { EvidencePhoto, LineProfile, PhotoCategory } from "../db/sanad";
import { PHOTO_CATEGORY_LABELS, createId, formatDateTime } from "./constants";

export async function watermarkPhoto(
  file: File,
  profile: LineProfile,
  issueLabel: string,
  category: PhotoCategory
): Promise<EvidencePhoto> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();

    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, 1));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("تعذر تهيئة Canvas لمعالجة الصورة.");
    }

    ctx.drawImage(image, 0, 0, width, height);

    const capturedAt = Date.now();
    const bandHeight = Math.max(58, Math.round(width * 0.068));

    ctx.fillStyle = "rgba(8, 15, 24, 0.80)";
    ctx.fillRect(0, height - bandHeight, width, bandHeight);

    ctx.fillStyle = "#eff5f8";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";

    const titleSize = Math.max(14, Math.round(width * 0.022));
    ctx.font = `600 ${titleSize}px Tahoma, Arial, sans-serif`;
    ctx.fillText(
      `${profile.provider} · ${profile.lineNumber} · ${issueLabel}`,
      width - 16,
      height - bandHeight * 0.66,
      width - 32
    );

    const timeSize = Math.max(12, Math.round(width * 0.017));
    ctx.fillStyle = "rgba(239, 245, 248, 0.82)";
    ctx.font = `${timeSize}px Tahoma, Arial, sans-serif`;
    ctx.fillText(
      `${PHOTO_CATEGORY_LABELS[category]} — ${formatDateTime(capturedAt)}`,
      width - 16,
      height - bandHeight * 0.28,
      width - 32
    );

    return {
      id: createId(),
      caption: PHOTO_CATEGORY_LABELS[category],
      category,
      watermarkedDataUrl: canvas.toDataURL("image/jpeg", 0.75),
      capturedAt,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
