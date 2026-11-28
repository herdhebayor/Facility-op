export type UploadedAttachment = {
  publicId: string;
  resourceType: "image" | "raw";
  originalName: string;
};

export async function uploadAttachments(files: File[], scope: "chat" | "report") {
  return Promise.all(files.map(async (file): Promise<UploadedAttachment> => {
    const signatureResponse = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, fileName: file.name, mimeType: file.type, size: file.size }),
    });
    const signature = await signatureResponse.json();
    if (!signatureResponse.ok) {
      throw new Error(signature.error || `Unable to prepare ${file.name} for upload.`);
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", signature.apiKey);
    formData.append("timestamp", String(signature.timestamp));
    formData.append("public_id", signature.publicId);
    formData.append("type", signature.type);
    formData.append("overwrite", "false");
    formData.append("signature", signature.signature);

    const uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/${signature.resourceType}/upload`,
      { method: "POST", body: formData },
    );
    const uploaded = await uploadResponse.json();
    if (!uploadResponse.ok || uploaded.public_id !== signature.publicId) {
      throw new Error(uploaded.error?.message || `Unable to upload ${file.name}.`);
    }

    return {
      publicId: uploaded.public_id,
      resourceType: signature.resourceType,
      originalName: file.name,
    };
  }));
}
