import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3036",
    channel: process.env.CHROME_CHANNEL,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3036",
    url: "http://127.0.0.1:3036",
    reuseExistingServer: false,
    env: { RESEND_API_KEY: "", CONTACT_FROM: "" },
  },
});
