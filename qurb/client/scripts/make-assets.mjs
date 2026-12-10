// Renders the SVG brand assets into the PNG sources @capacitor/assets needs.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const dir = new URL('../assets/', import.meta.url);

const render = async (svgName, pngName, size) => {
  const svg = await readFile(new URL(svgName, dir));
  await sharp(svg, { density: 96, limitInputPixels: false }).resize(size, size).png().toFile(new URL(pngName, dir).pathname);
  console.log(`${svgName} -> ${pngName} (${size}px)`);
};

await render('icon.svg', 'icon.png', 1024);
await render('icon-foreground.svg', 'icon-foreground.png', 1024);
await render('icon-background.svg', 'icon-background.png', 1024);
await render('splash.svg', 'splash.png', 2732);
await render('splash.svg', 'splash-dark.png', 2732);
