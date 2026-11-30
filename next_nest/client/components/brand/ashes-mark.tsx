import { useId } from "react"
import { cn } from "@/lib/utils"

/** Logo ASHES: chữ A dạng mái nhà, ngọn lửa trong lòng chữ. Cùng hình với app/icon.svg. */
export function AshesMark({ className }: { className?: string }) {
  // Mã gradient riêng cho mỗi logo để không trùng khi trang có nhiều logo
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")

  return (
    <svg viewBox="0 0 64 64" className={cn("shrink-0", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d6b52" />
          <stop offset="1" stopColor="#0c3628" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} gradientUnits="userSpaceOnUse" x1="0" y1="29.8" x2="0" y2="39.5">
          <stop offset="0" stopColor="#ffa63d" />
          <stop offset="1" stopColor="#ff541f" />
        </linearGradient>
        <linearGradient id={`${id}-core`} gradientUnits="userSpaceOnUse" x1="0" y1="32.4" x2="0" y2="38.7">
          <stop offset="0" stopColor="#fff4c4" />
          <stop offset="1" stopColor="#ffcd5c" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${id}-bg)`} />
      <path d="M32 10.5 53.5 52h-9L32 27.2 19.5 52h-9Z" fill="#fff" />
      <rect x="22" y="40" width="20" height="5" rx="1.6" fill="#fff" />
      <path
        d="M32.45 29.8C33.6 31.5 35.4 33.7 35.1 36.4A3.1 3.1 0 0 1 28.9 36.4C28.9 33.9 30.3 32.7 31.1 31.6C31 31.1 31.8 30.4 32.45 29.8Z"
        fill={`url(#${id}-flame)`}
      />
      <path
        d="M32.3 32.4C32.9 33.6 33.7 35.4 33.6 37.1A1.6 1.6 0 0 1 30.4 37.1C30.4 35.6 31 34.6 31.6 33.9C31.7 33.3 32 32.8 32.3 32.4Z"
        fill={`url(#${id}-core)`}
      />
    </svg>
  )
}
