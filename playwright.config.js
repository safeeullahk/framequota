export default {
  testMatch: "**/*.spec.mjs",
  use: {
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  timeout: 15000,
};
