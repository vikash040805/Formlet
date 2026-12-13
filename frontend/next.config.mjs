const backend = process.env.API_ORIGIN || "http://127.0.0.1:8037";
export default {
  output: process.env.FORMLET_STANDALONE === "1" ? "standalone" : undefined,
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: backend + "/api/:path*" }];
  },
};
