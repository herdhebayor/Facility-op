import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import {
  getAttachmentFileInfo,
  MAX_ATTACHMENT_COUNT,
  MAX_ATTACHMENT_SIZE,
} from "@/lib/attachmentPolicy";

const PREVIEW_URL_LIFETIME_SECONDS = 5 * 60;

export class AttachmentError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "AttachmentError";
    this.status = status;
  }
}

function getCloudinaryCredentials() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return { cloudName, apiKey, apiSecret };
}

export function createUploadSignature(session, scope, fileName, mimeType, size) {
  if (scope !== "chat" && scope !== "report") {
    throw new AttachmentError("Unsupported attachment destination.");
  }
  const fileInfo = getAttachmentFileInfo(fileName, mimeType);
  if (!fileInfo) {
    throw new AttachmentError("Choose a supported image, PDF, Word, Excel, or CSV file.");
  }
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_ATTACHMENT_SIZE) {
    throw new AttachmentError("Each attachment must be no larger than 10 MB.");
  }

  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  const publicId = `facility/${session.companyId}/${session.userId}/${scope}/${randomUUID()}${fileInfo.resourceType === "raw" ? `.${fileInfo.extension}` : ""}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { public_id: publicId, timestamp, type: "authenticated", overwrite: "false" };

  return {
    cloudName,
    apiKey,
    timestamp,
    publicId,
    resourceType: fileInfo.resourceType,
    type: "authenticated",
    signature: cloudinary.utils.api_sign_request(params, apiSecret),
  };
}

function ownerFolder(session, scope) {
  return `facility/${session.companyId}/${session.userId}/${scope}/`;
}

function formatMatches(expected, actual) {
  if (expected === "jpg") return actual === "jpg" || actual === "jpeg";
  return expected === actual;
}

export async function verifyAttachments(attachments, session, scope) {
  if (!Array.isArray(attachments) || attachments.length > MAX_ATTACHMENT_COUNT) {
    throw new AttachmentError(`Choose no more than ${MAX_ATTACHMENT_COUNT} attachments.`);
  }
  if (!attachments.length) return [];

  const ownerPrefix = ownerFolder(session, scope);
  getCloudinaryCredentials();
  const verified = await Promise.all(attachments.map(async (attachment) => {
    if (!attachment || typeof attachment.publicId !== "string" || !attachment.publicId.startsWith(ownerPrefix)) {
      throw new AttachmentError("One or more attachments are invalid or were not uploaded by your account.");
    }

    const fileInfo = getAttachmentFileInfo(attachment.originalName);
    if (!fileInfo || attachment.resourceType !== fileInfo.resourceType) {
      throw new AttachmentError("One or more attachments have an unsupported file type.");
    }
    const expectedAssetName = fileInfo.resourceType === "raw"
      ? new RegExp(`^[0-9a-f-]{36}\\.${fileInfo.extension}$`, "i")
      : /^[0-9a-f-]{36}$/i;
    if (!expectedAssetName.test(attachment.publicId.slice(ownerPrefix.length))) {
      throw new AttachmentError("One or more attachments are invalid or were not uploaded by your account.");
    }

    let resource;
    try {
      resource = await cloudinary.api.resource(attachment.publicId, {
        resource_type: fileInfo.resourceType,
        type: "authenticated",
      });
    } catch (error) {
      if (error?.http_code === 404) {
        throw new AttachmentError("An uploaded attachment could not be found. Please select it again.");
      }
      throw new Error("Cloudinary could not verify an uploaded attachment.");
    }

    const resourceFormat = String(
      resource.format || (fileInfo.resourceType === "raw" ? fileInfo.format : ""),
    ).toLowerCase();
    const metadataMatches = (
      resource.type === "authenticated"
      && resource.resource_type === fileInfo.resourceType
      && formatMatches(fileInfo.format, resourceFormat)
      && Number.isSafeInteger(resource.bytes)
      && resource.bytes >= 1
      && resource.bytes <= MAX_ATTACHMENT_SIZE
    );
    if (!metadataMatches) {
      console.warn("Cloudinary attachment metadata mismatch", {
        expected: {
          type: "authenticated",
          resourceType: fileInfo.resourceType,
          format: fileInfo.format,
          maxBytes: MAX_ATTACHMENT_SIZE,
        },
        actual: {
          type: resource.type,
          resourceType: resource.resource_type,
          format: resource.format,
          bytes: resource.bytes,
        },
      });
      throw new AttachmentError("An uploaded attachment does not match the selected file.");
    }

    const originalName = String(attachment.originalName).replace(/[\\/]/g, "").slice(0, 200);
    return {
      publicId: resource.public_id,
      resourceType: resource.resource_type,
      format: resourceFormat,
      originalName: originalName || `attachment.${fileInfo.extension}`,
      size: resource.bytes,
    };
  }));

  return verified;
}

export function addAttachmentPreviewUrls(attachments = [], scope, documentId) {
  if (!attachments.length) return [];
  return attachments.map((attachment, index) => ({
    ...attachment,
    previewUrl: `/api/attachments/${encodeURIComponent(scope)}/${encodeURIComponent(documentId)}/${index}`,
  }));
}

export function createAttachmentDownloadUrl(attachment) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  return cloudinary.utils.private_download_url(
    attachment.publicId,
    attachment.format,
    {
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
      resource_type: attachment.resourceType,
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + PREVIEW_URL_LIFETIME_SECONDS,
      attachment: false,
    },
  );
}
