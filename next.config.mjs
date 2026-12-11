/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  images: {
    qualities: [75, 100],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "d1kwz9lny18c3r.cloudfront.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "d2jbnrzqqvmej7.cloudfront.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "thefoschini.vtexassets.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "timberland.co.za",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
