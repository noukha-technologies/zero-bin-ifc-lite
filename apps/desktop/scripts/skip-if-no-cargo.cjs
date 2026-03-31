/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Skip Tauri build when cargo is not available (e.g. Rust not installed).
 * Allows turbo build to succeed so viewer and other packages can be built/run.
 */

const { execSync } = require('child_process');

if (process.env.VERCEL || process.env.CI) {
  console.log('Skipping Tauri build on CI/Vercel');
  process.exit(0);
}

function hasCargo() {
  try {
    execSync('cargo --version', { stdio: 'ignore', encoding: 'utf8' });
    return true;
  } catch {
    return false;
  }
}

if (!hasCargo()) {
  console.log('Skipping Tauri build (cargo not found). Install Rust from https://rustup.rs to build the desktop app.');
  process.exit(0);
}

execSync('tauri build', { stdio: 'inherit' });
