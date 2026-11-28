"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Paperclip, X,Plus } from "lucide-react";
import {
  ATTACHMENT_ACCEPT,
  getAttachmentFileInfo,
  MAX_ATTACHMENT_COUNT,
  MAX_ATTACHMENT_SIZE,
} from "@/lib/attachmentPolicy";

type PreviewItem = { id: string; file: File; previewUrl: string };

type AttachmentPickerProps = {
  onFilesChange: (files: File[]) => void;
  onError: (message: string) => void;
  disabled?: boolean;
};

export default function AttachmentPicker({ onFilesChange, onError, disabled = false }: AttachmentPickerProps) {
  const [items, setItems] = useState<PreviewItem[]>([]);
  const itemsRef = useRef<PreviewItem[]>([]);
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => () => {
    itemsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
  }, []);

  function updateItems(nextItems: PreviewItem[]) {
    itemsRef.current = nextItems;
    setItems(nextItems);
    onFilesChange(nextItems.map((item) => item.file));
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const nextItems = [...items];
    let validationError = "";
    for (const file of Array.from(fileList)) {
      if (!getAttachmentFileInfo(file.name, file.type)) {
        validationError = `${file.name} is not a supported image, PDF, Word, Excel, or CSV file.`;
        continue;
      }
      if (file.size < 1 || file.size > MAX_ATTACHMENT_SIZE) {
        validationError = `${file.name} must be no larger than 10 MB.`;
        continue;
      }
      if (nextItems.length >= MAX_ATTACHMENT_COUNT) {
        validationError = `You can attach up to ${MAX_ATTACHMENT_COUNT} files.`;
        break;
      }
      nextItems.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file) });
    }
    if (validationError) onError(validationError);
    else onError("");
    updateItems(nextItems);
  }

  function removeFile(id: string) {
    const removed = items.find((item) => item.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    updateItems(items.filter((item) => item.id !== id));
  }


  return (
    <div className=" flex items-center gap-2">
     
      {/* <p className="text-[11px] text-slate-400">Images, PDF, Word, Excel, or CSV · up to 5 files · 10 MB each</p> */}
      {items.length > 0 && (
        <ul onClick={()=> setShowPreview(!showPreview)} className="flex items-center">
          {items.map(({ id, file, previewUrl },index) => (
            <li key={id} className={`${index >= 1 && "-ml-14.5"} flex min-w-0 items-center`}>
              {file.type.startsWith("image/") ? (
                <div className="bg-white p-1 rounded-lg">
                  <img src={previewUrl} alt={`Preview of ${file.name}`} className="h-12 w-12 shrink-0 rounded-md object-cover" />
                </div>
              ) : (
                <li aria-label={`Preview ${file.name}`} className="flex overflow-hidden shrink-0 items-start text-slate-400 justify-center rounded-md">
                  <FileText className="h-5 w-5 text-indigo-600" />
                </li>
              )}
            </li>
          ))}
          {items.length > 1 && <p className="p-1 text-slate-400 flex items-center">
                    <Plus className="h-3 w-3" /> {items.length - 1}
                  </p>}
        </ul>
      )}
       <label title="Add file" className={`inline-flex cursor-pointer items-center gap-2 bg-white text-xs font-semibold text-slate-600 hover:text-slate-400 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
        { items.length >= 1 ?<Plus className="h-5 w-5"/> :<Paperclip className="h-5 w-5" />}
        <input
          type="file"
          accept={ATTACHMENT_ACCEPT}
          multiple
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            addFiles(event.target.files);
            event.currentTarget.value = "";
          }}
        />
      </label>

      {
        showPreview && 
        <ul className="flex flex-wrap w-fit max-w-full absolute top-[-80%] bg-white p-3 justify-center shadow-xl right-0 rounded-md h-fit max-h-50 overflow-y-scroll">
          {items.map(({ id, file, previewUrl },index) => (
            <li key={id} className={`flex min-w-0 gap-1 items-center`}>
              {file.type.startsWith("image/") ? (
                <div className="bg-white p-1 rounded-lg">
                  <img src={previewUrl} alt={`Preview of ${file.name}`} className="h-15 w-12 shrink-0 rounded-md object-cover" />
                </div>
              ) : (
                <a href={previewUrl} target="_blank" rel="noreferrer" aria-label={`Preview ${file.name}`} className="flex overflow-hidden shrink-0 items-start text-slate-400 justify-center rounded-md">
                  <FileText className="h-5 w-5 text-indigo-600" /> {file.name}
                </a>
              )}
              <button type="button" disabled={disabled} onClick={() => removeFile(id)} className="rounded-md p-1.5 cursor-pointer text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${file.name}`}>
                <X className="h-4 w-4" />
              </button> 
            </li>
          ))} 
        </ul>
      }
    </div>
  );
}
