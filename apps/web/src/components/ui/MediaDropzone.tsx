'use client';

import { useCallback, useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MediaDropzoneProps {
  onFiles: (files: FileList) => void | Promise<void>;
  disabled?: boolean;
  multiple?: boolean;
  accept?: string;
  label?: string;
  hint?: string;
}

export default function MediaDropzone({
  onFiles,
  disabled = false,
  multiple = true,
  accept = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime',
  label = 'Arrastra fotos o videos aquí',
  hint = 'JPG, PNG, WebP, GIF, MP4 o WebM — máx. 100 MB en videos',
}: MediaDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  const procesar = useCallback(
    async (files: FileList | null) => {
      if (!files?.length || disabled) return;
      setSubiendo(true);
      try {
        await onFiles(files);
      } finally {
        setSubiendo(false);
      }
    },
    [disabled, onFiles],
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void procesar(e.dataTransfer.files);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all',
        dragging
          ? 'border-brand-copper bg-brand-copper/10'
          : 'border-border-subtle bg-white/5 hover:border-brand-copper/40 hover:bg-brand-copper/5',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        onChange={(e) => void procesar(e.target.files)}
      />
      {subiendo ? (
        <Loader2 className="h-8 w-8 animate-spin text-brand-copper" />
      ) : (
        <Upload className="h-8 w-8 text-brand-copper" />
      )}
      <div>
        <p className="text-sm font-semibold text-text-primary">{label}</p>
        <p className="mt-1 text-xs text-text-secondary">{hint}</p>
      </div>
    </div>
  );
}
