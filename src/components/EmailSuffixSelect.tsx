import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { EMAIL_SUFFIXES } from '@client/src/lib/email-suffix';

interface Props {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** 邮箱后缀选择器：不用原生 select，避免 Android WebView 弹出全屏系统列表 */
export default function EmailSuffixSelect({ value, onChange, className }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`relative ${className || ''}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-full w-full items-center justify-between gap-1 rounded-xl border border-gray-200 bg-white px-2.5 text-sm text-gray-900"
      >
        <span className="truncate">{value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-[61] mt-1 max-h-64 w-44 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-1 shadow-xl">
            {EMAIL_SUFFIXES.map((suffix) => (
              <button
                key={suffix}
                type="button"
                onClick={() => {
                  onChange(suffix);
                  setOpen(false);
                }}
                className={`flex w-full items-center rounded-xl px-3 py-2 text-left text-sm ${
                  suffix === value ? 'bg-red-50 font-medium text-red-600' : 'text-gray-700'
                }`}
              >
                {suffix}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
