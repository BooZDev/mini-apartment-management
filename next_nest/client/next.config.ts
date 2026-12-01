import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  agentRules: false,
  // Bản chạy độc lập cho ảnh Docker; Vercel tự xử lý nên không ảnh hưởng bản triển khai
  output: "standalone",
  // Biểu tượng dev của Next ở góc trái che nút Đăng xuất của thanh bên
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
