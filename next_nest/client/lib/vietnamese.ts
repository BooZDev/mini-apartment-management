/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng không dấu, chữ thường để khớp tìm kiếm
 * đồng bộ với hàm `unaccent()` trên backend (`next_nest/apis/src/common/utils/text.util.ts`).
 */
export function normalizeVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
}

/** Kiểm tra `haystack` có chứa `needle` theo kiểu tiếng Việt không dấu hay không. */
export function matchesVietnamese(haystack: string, needle: string): boolean {
  const normalizedNeedle = normalizeVietnamese(needle)
  if (!normalizedNeedle) return true
  return normalizeVietnamese(haystack).includes(normalizedNeedle)
}
