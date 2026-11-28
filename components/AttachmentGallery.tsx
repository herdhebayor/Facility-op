"use client";

import { FileText,X } from "lucide-react";
import { useState } from "react";

export type AttachmentView = {
  publicId?: string;
  resourceType: "image" | "raw";
  format: string;
  originalName: string;
  size: number;
  previewUrl: string;
};

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AttachmentGallery({ attachments }: { attachments?: AttachmentView[] }) {
  const [showPreview, setShowPreview] = useState(false)
  if (!attachments?.length) return null;

  return (
    <div className={`mt-2 ${attachments.length > 1 && "grid gap-1 grid-cols-2 bg-white"} p-1 rounded-lg w-fit`}>
      {attachments.map((attachment, index) => (
        <>
        <div
          key={`${attachment.publicId || attachment.originalName}-${index}`}
          className="flex min-w-0 items-center rounded-lg  text-slate-700"
          title={`Open ${attachment.originalName}`}
          onClick={()=>{setShowPreview(!showPreview)}}
        >
          {attachment.resourceType === "image" ? (
            <img src={attachment.previewUrl} alt={attachment.originalName} className={`${attachments.length > 1 ? "h-30 w-25" : "h-45 w-40"} shrink-0 rounded-lg object-cover`} />
          ) : (
            <a href={attachment.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="flex gap-1 shrink-0 items-center justify-center ">
              <FileText className="h-5 w-5" />
              <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{attachment.originalName}</span>
            <span className="block text-[10px] text-slate-400">{formatSize(attachment.size)} · Open preview</span>
          </span>
            </a>
          )}
          {/*  */}
        </div>
        {attachment.resourceType === "image" && showPreview && (
          <div className="w-screen h-screen flex items-center justify-center bg-black/70 z-1000 fixed top-0 left-0 md:p-4">
            <button onClick={()=> setShowPreview(false)} className="absolute text-inidgo-600 font-bold text-3xl bg-transparent outline-0 cursor-pointer hover:text-indig0-400 top-[10%] right-[10%]">
              <X/>
            </button>
            <div className="w-full h-full md:w-fit md:h-fit md:rounded-md md:max-w-3xl flex overflow-scroll gap-4 p-4">
              <img src={attachment.previewUrl} alt={attachment.originalName} className={`md:h-150 md:w-120 h-full w-full shrink-0 rounded-lg object-cover`} />
            </div>
          </div>
        )}
        </>
      ))}
    </div>
  );
}
