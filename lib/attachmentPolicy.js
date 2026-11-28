export const MAX_ATTACHMENT_COUNT = 5;
export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv";

const FILE_TYPES = {
  jpg: { resourceType: "image", format: "jpg", mimeTypes: ["image/jpeg"] },
  jpeg: { resourceType: "image", format: "jpg", mimeTypes: ["image/jpeg"] },
  png: { resourceType: "image", format: "png", mimeTypes: ["image/png"] },
  webp: { resourceType: "image", format: "webp", mimeTypes: ["image/webp"] },
  pdf: { resourceType: "raw", format: "pdf", mimeTypes: ["application/pdf"] },
  doc: { resourceType: "raw", format: "doc", mimeTypes: ["application/msword"] },
  docx: {
    resourceType: "raw",
    format: "docx",
    mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  },
  xls: { resourceType: "raw", format: "xls", mimeTypes: ["application/vnd.ms-excel"] },
  xlsx: {
    resourceType: "raw",
    format: "xlsx",
    mimeTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
  csv: { resourceType: "raw", format: "csv", mimeTypes: ["text/csv", "application/vnd.ms-excel"] },
};

export function getAttachmentFileInfo(fileName, mimeType = "") {
  if (typeof fileName !== "string" || fileName.length > 255) return null;
  const extension = fileName.split(".").pop()?.toLowerCase();
  const fileType = FILE_TYPES[extension];
  if (!fileType) return null;
  if (mimeType && mimeType !== "application/octet-stream" && !fileType.mimeTypes.includes(mimeType)) return null;
  return { ...fileType, extension };
}
