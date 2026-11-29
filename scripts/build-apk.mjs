import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";

const run = (command) => execSync(command, { stdio: "inherit", shell: true });

run("npx next build");
run("npx cap sync android");
run("cd android && gradlew.bat assembleRelease");

const from = "android/app/build/outputs/apk/release/app-release.apk";
mkdirSync("release", { recursive: true });
copyFileSync(from, "release/Synesis-1.0.0.apk");
console.log(`APK ready: release/Synesis-1.0.0.apk (${(statSync(from).size / 1048576).toFixed(1)} MB)`);
