import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { createAttachmentDownloadUrl } from "@/lib/cloudinaryAttachments";
import { requireSession } from "@/lib/requireSession";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Report from "@/models/Report";
import User from "@/models/User";
import { targetIsAllowed } from "@/lib/chatAccess";

export async function GET(_request, { params }) {
  const { session, error } = await requireSession();
  if (error) return error;

  const { scope, id, index: attachmentIndex } = await params;
  const index = Number(attachmentIndex);
  if (!mongoose.isValidObjectId(id) || !Number.isSafeInteger(index) || index < 0) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  await connectDB();
  let attachment;

  if (scope === "chat") {
    const message = await Message.findOne({
      _id: id,
      companyId: session.companyId,
      deletedFor: { $ne: session.userId },
      deletedForEveryone: { $ne: true },
    }).select("conversationId attachments").lean();
    if (!message?.conversationId || !message.attachments?.[index]) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversationId,
      companyId: session.companyId,
      participants: session.userId,
      hiddenFor: { $ne: session.userId },
    }).select("_id type name participants").lean();
    if (!conversation) return NextResponse.json({ error: "Attachment not found" }, { status: 404 });

    const currentUser = await User.findOne({
      _id: session.userId,
      companyId: session.companyId,
      role: session.role,
      isActive: { $ne: false },
    }).select("_id companyId role locationId").lean();
    if (!currentUser) return NextResponse.json({ error: "Attachment not found" }, { status: 404 });

    if (!(conversation.type === "group" && conversation.name === "All managers" && session.role === "manager")) {
      const otherIds = conversation.participants.map(String).filter((userId) => userId !== String(session.userId));
      const otherUsers = await User.find({
        _id: { $in: otherIds },
        companyId: session.companyId,
        isActive: { $ne: false },
        isSetupComplete: { $ne: false },
      }).select("_id companyId role locationId").lean();
      if (
        otherUsers.length !== otherIds.length
        || otherUsers.some((target) => !targetIsAllowed(session, currentUser, target))
      ) {
        return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
      }
    }
    attachment = message.attachments[index];
  } else if (scope === "report") {
    const access = session.role === "staff"
      ? { userId: session.userId }
      : {
          $or: [
            { userId: session.userId },
            {
              recipientRole: session.role,
              ...(session.role === "manager" ? { locationId: session.locationId || session.locationIds?.[0] } : {}),
            },
          ],
        };
    const report = await Report.findOne({
      _id: id,
      companyId: session.companyId,
      ...access,
    }).select("attachments").lean();
    if (!report?.attachments?.[index]) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }
    attachment = report.attachments[index];
  } else {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  let cloudinaryResponse;
  try {
    cloudinaryResponse = await fetch(createAttachmentDownloadUrl(attachment), { cache: "no-store" });
  } catch {
    return NextResponse.json({ error: "File storage is unavailable. Check the Cloudinary server configuration." }, { status: 502 });
  }
  if (!cloudinaryResponse.ok || !cloudinaryResponse.body) {
    return NextResponse.json({ error: "This attachment is temporarily unavailable." }, { status: 502 });
  }

  const fileName = String(attachment.originalName).replace(/[\r\n"]/g, "_");
  return new Response(cloudinaryResponse.body, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Content-Type": cloudinaryResponse.headers.get("content-type") || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
