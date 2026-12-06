import type {
  EvidencePhoto,
  LineProfile,
  PhotoCategory,
} from "../db/sanad";
import {
  PHOTO_CATEGORY_LABELS,
  createId,
  formatDateTime,
} from "./constants";

const MAX_IMAGE_WIDTH = 1200;
const JPEG_QUALITY = 0.75;
const MIN_BAND_HEIGHT = 58;
const BAND_HEIGHT_RATIO = 0.068;
const MIN_TITLE_SIZE = 14;
const TITLE_SIZE_RATIO = 0.022;
const MIN_TIME_SIZE = 12;
const TIME_SIZE_RATIO = 0.017;
const TEXT_RIGHT_PADDING = 16;
const MAX_TEXT_WIDTH_PADDING = 32;

function isFinitePositive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function computeDimension(natural: number): number {
  if (!isFinitePositive(natural)) return 1;
  const scale = Math.min(1, MAX_IMAGE_WIDTH / natural);
  return Math.max(1, Math.round(natural * scale));
}

export async function watermarkPhoto(
  file: File,
  profile: LineProfile,
  issueLabel: string,
  category: PhotoCategory
): Promise<EvidencePhoto> {
  if (!file || file.size === 0) {
    throw new Error("لم يتم اختيار ملف صورة صالح.");
  }

  if (!file.type.startsWith("image/")) {
    throw new Error("الملف المختار ليس صورة.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;

    try {
      await image.decode();
    } catch {
      throw new Error("تعذر قراءة الصورة. قد تكون تالفة أو بصيغة غير مدعومة.");
    }

    const width = computeDimension(image.naturalWidth);
    const height = computeDimension(image.naturalHeight);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("تعذر تهيئة Canvas لمعالجة الصورة.");
    }

    ctx.drawImage(image, 0, 0, width, height);

    const capturedAt = Date.now();
    const bandHeight = Math.max(
      MIN_BAND_HEIGHT,
      Math.round(width * BAND_HEIGHT_RATIO)
    );

    ctx.fillStyle = "rgba(8, 15, 24, 0.80)";
    ctx.fillRect(0, height - bandHeight, width, bandHeight);

    ctx.fillStyle = "#eff5f8";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";

    const titleSize = Math.max(
      MIN_TITLE_SIZE,
      Math.round(width * TITLE_SIZE_RATIO)
    );
    ctx.font = `600 ${titleSize}px Tahoma, Arial, sans-serif`;
    ctx.fillText(
      `${profile.provider} · ${profile.lineNumber} · ${issueLabel}`,
      width - TEXT_RIGHT_PADDING,
      height - bandHeight * 0.66,
      width - MAX_TEXT_WIDTH_PADDING
    );

    const timeSize = Math.max(
      MIN_TIME_SIZE,
      Math.round(width * TIME_SIZE_RATIO)
    );
    ctx.fillStyle = "rgba(239, 245, 248, 0.82)";
    ctx.font = `${timeSize}px Tahoma, Arial, sans-serif`;
    ctx.fillText(
      `${PHOTO_CATEGORY_LABELS[category] ?? "صورة"} — ${formatDateTime(capturedAt)}`,
      width - TEXT_RIGHT_PADDING,
      height - bandHeight * 0.28,
      width - MAX_TEXT_WIDTH_PADDING
    );

    let watermarkedDataUrl: string;
    try {
      watermarkedDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    } catch {
      throw new Error("تعذر توليد الصورة النهائية. قد تكون الصورة كبيرة جدًا.");
    }

    if (!watermarkedDataUrl || watermarkedDataUrl === "data:,") {
      throw new Error("تعذر توليد الصورة النهائية.");
    }

    return {
      id: createId(),
      caption: PHOTO_CATEGORY_LABELS[category] ?? "صورة",
      category,
      watermarkedDataUrl,
      capturedAt,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}