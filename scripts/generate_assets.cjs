const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function main() {
  const publicDir = path.join(process.cwd(), 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const svgLogo = `<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" fill="#090d16" />
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0a0f1d" />
        <stop offset="50%" stop-color="#050811" />
        <stop offset="100%" stop-color="#0d081a" />
      </linearGradient>
      <linearGradient id="metalFrame" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#00f3ff" />
        <stop offset="30%" stop-color="#006699" />
        <stop offset="70%" stop-color="#9900cc" />
        <stop offset="100%" stop-color="#ff00ea" />
      </linearGradient>
      <linearGradient id="lockBody" x1="180" y1="200" x2="332" y2="400" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#3b0764" />
        <stop offset="50%" stop-color="#701a75" />
        <stop offset="100%" stop-color="#1e1035" />
      </linearGradient>
      <filter id="cyanGlow">
        <feGaussianBlur stdDeviation="6" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
      <filter id="pinkGlow">
        <feGaussianBlur stdDeviation="10" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    <rect x="16" y="16" width="480" height="480" rx="72" fill="url(#bgGrad)" stroke="url(#metalFrame)" stroke-width="8" />
    <rect x="24" y="24" width="464" height="464" rx="64" fill="none" stroke="#00f3ff" stroke-width="2" filter="url(#cyanGlow)" />
    <g stroke="#00f3ff" stroke-width="3" fill="none" filter="url(#cyanGlow)">
      <polygon points="170,80 342,80 432,170 432,342 342,432 170,432 80,342 80,170" stroke="#00e5ff" stroke-width="2.5" stroke-dasharray="12, 6" />
      <line x1="40" y1="256" x2="170" y2="256" />
      <line x1="342" y1="256" x2="472" y2="256" />
      <line x1="256" y1="40" x2="256" y2="150" />
      <line x1="256" y1="362" x2="256" y2="472" />
    </g>
    <path d="M 196 210 V 150 C 196 110, 316 110, 316 150 V 210" fill="none" stroke="#f43f5e" stroke-width="28" stroke-linecap="round" filter="url(#pinkGlow)" />
    <path d="M 196 210 V 150 C 196 110, 316 110, 316 150 V 210" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" />
    <rect x="170" y="200" width="172" height="160" rx="28" fill="url(#lockBody)" stroke="#d946ef" stroke-width="6" filter="url(#pinkGlow)" />
    <circle cx="256" cy="270" r="38" fill="#1e0a2a" stroke="#ff00ea" stroke-width="4" filter="url(#pinkGlow)" />
    <path d="M 256 256 A 10 10 0 0 1 262 274 L 265 288 H 247 L 250 274 A 10 10 0 0 1 256 256 Z" fill="#ffffff" filter="url(#pinkGlow)" />
  </svg>`;

  fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgLogo);
  const logoBuf = Buffer.from(svgLogo);

  // 1. icon-512.png (512x512)
  await sharp(logoBuf).resize(512, 512).png().toFile(path.join(publicDir, 'icon-512.png'));
  // 2. icon-192.png (192x192)
  await sharp(logoBuf).resize(192, 192).png().toFile(path.join(publicDir, 'icon-192.png'));
  // 3. logo.png (512x512)
  await sharp(logoBuf).resize(512, 512).png().toFile(path.join(publicDir, 'logo.png'));

  // Mobile screenshot (1080x1920)
  const mobileSvg = `<svg width="1080" height="1920" viewBox="0 0 1080 1920" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1920" fill="#090d16" />
    <text x="540" y="960" font-family="sans-serif" font-size="72" font-weight="bold" fill="#00f3ff" text-anchor="middle">NEON GRID LOCK</text>
    <text x="540" y="1060" font-family="sans-serif" font-size="36" fill="#d946ef" text-anchor="middle">CYBERPUNK LASER PUZZLE</text>
  </svg>`;
  await sharp(Buffer.from(mobileSvg)).png().toFile(path.join(publicDir, 'screenshot-mobile.png'));

  // Desktop screenshot (1920x1080)
  const desktopSvg = `<svg width="1920" height="1080" viewBox="0 0 1920 1080" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="1920" height="1080" fill="#090d16" />
    <text x="960" y="540" font-family="sans-serif" font-size="84" font-weight="bold" fill="#00f3ff" text-anchor="middle">NEON GRID LOCK</text>
    <text x="960" y="640" font-family="sans-serif" font-size="42" fill="#d946ef" text-anchor="middle">500-LEVEL LASER NETWORK DECRYPTION CONSOLE</text>
  </svg>`;
  await sharp(Buffer.from(desktopSvg)).png().toFile(path.join(publicDir, 'screenshot-desktop.png'));

  console.log('Generated all icons and screenshots successfully!');
}

main().catch(console.error);
