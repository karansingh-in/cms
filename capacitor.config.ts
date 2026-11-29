import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.karansingh.synesis",
  appName: "Synesis",
  webDir: "out",
  server: { androidScheme: "https" },
  plugins: {
    SplashScreen: {
      launchShowDuration: 400,
      backgroundColor: "#101B2B",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#000000",
    },
  },
};

export default config;
