import { NextResponse } from "next/server";
import { requireSession } from "@/lib/requireSession";
import { AttachmentError, createUploadSignature } from "@/lib/cloudinaryAttachments";

export async function POST(request) {
  const { session, error } = await requireSession();
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }

  try {
    const signature = createUploadSignature(session, body.scope, body.fileName, body.mimeType, body.size);
    return NextResponse.json(signature);
  } catch (signingError) {
    if (signingError instanceof AttachmentError) {
      return NextResponse.json({ error: signingError.message }, { status: signingError.status });
    }
    return NextResponse.json({ error: signingError instanceof Error ? signingError.message : "Unable to prepare the upload." }, { status: 500 });
  }
}
