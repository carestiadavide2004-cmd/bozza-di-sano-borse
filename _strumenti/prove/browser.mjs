// Chromium gia' presente sul computer (cosi' non serve scaricarne un altro)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
const pronto = `${homedir()}/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
export const apriBrowser = (o = {}) => chromium.launch({ ...(existsSync(pronto) ? { executablePath: pronto } : {}), ...o });
