import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Trình duyệt gọi thẳng API (lib/api.ts) nên phải cho phép kết nối tới địa chỉ của API
function apiOrigin(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1").origin;
  } catch {
    // Đường dẫn tương đối: API cùng địa chỉ với trang, 'self' đã đủ
    return null;
  }
}

const api = apiOrigin();

// Script và style viết thẳng trong trang vẫn được chạy vì Next.js tự chèn (dữ liệu trang, chuyển giao diện
// sáng tối). Muốn chặn cả loại này thì phải dùng nonce, khi đó mọi trang render lại trên server ở mỗi lượt tải.
// Môi trường phát triển cần 'unsafe-eval' để React dựng lại vị trí lỗi phía server.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // blob: cho file Excel tải về, data: cho ảnh nhúng sẵn
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${api ? ` ${api}` : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Không cho trang khác nhúng ứng dụng vào khung (chống clickjacking)
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // Cho trình duyệt cũ chưa hiểu frame-ancestors
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // Bản chạy độc lập cho ảnh Docker; Vercel tự xử lý nên không ảnh hưởng bản triển khai
  output: "standalone",
  // Biểu tượng dev của Next ở góc trái che nút Đăng xuất của thanh bên
  devIndicators: { position: "bottom-right" },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
