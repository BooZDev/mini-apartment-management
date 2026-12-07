"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface DecisionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  label: string
  placeholder: string
  confirmLabel: string
  confirmVariant?: "default" | "destructive"
  minLength?: number
  maxLength?: number
  isPending?: boolean
  onConfirm: (text: string) => Promise<void> | void
}

export function DecisionDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  confirmLabel,
  confirmVariant = "default",
  minLength = 0,
  maxLength = 500,
  isPending = false,
  onConfirm,
}: DecisionDialogProps) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setText("")
      setError(null)
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (minLength > 0 && trimmed.length < minLength) {
      setError(
        minLength === 1
          ? "Cần ghi lý do từ chối"
          : `Lý do cần từ ${minLength} đến ${maxLength} ký tự`,
      )
      return
    }
    if (trimmed.length > maxLength) {
      setError(`Tối đa ${maxLength} ký tự`)
      return
    }
    setError(null)
    await onConfirm(trimmed)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="decision-text">
              {label} {minLength > 0 && <span className="text-destructive">*</span>}
            </Label>
            <Textarea
              id="decision-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={placeholder}
              aria-invalid={Boolean(error)}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Hủy
            </Button>
            <Button type="submit" variant={confirmVariant} disabled={isPending}>
              {isPending ? "Đang xử lý..." : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
