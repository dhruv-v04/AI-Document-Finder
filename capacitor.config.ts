/**
 * Capacitor Cross-Platform Mobile Configuration (iOS & Android)
 * Run `npm run cap:sync` after installing `@capacitor/cli`, `@capacitor/core`, `@capacitor/android`, `@capacitor/ios`.
 */
const config = {
  appId: "com.docfinder.app",
  appName: "Docfinder",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#3b5bdb",
    },
  },
};

export default config;
