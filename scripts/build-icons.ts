import sharp from 'sharp'

// Draws the home-screen icons: a dumbbell. Run again only if the design changes.
// node scripts/build-icons.ts

/** `scale` leaves room at the edges, as Android may crop the icon to a circle. */
const icon = (radius: number, scale: number) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${radius}" fill="#c2410c"/>
  <g transform="translate(256 256) rotate(-35) scale(${scale}) translate(-256 -256)" fill="#fff">
    <rect x="156" y="236" width="200" height="40"/>
    <rect x="116" y="146" width="56" height="220" rx="20"/>
    <rect x="340" y="146" width="56" height="220" rx="20"/>
    <rect x="66" y="186" width="42" height="140" rx="18"/>
    <rect x="404" y="186" width="42" height="140" rx="18"/>
  </g>
</svg>`

const save = (svg: string, size: number, file: string) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/icons/${file}`)

await Promise.all([
  save(icon(96, 0.95), 192, 'icon-192.png'),
  save(icon(96, 0.95), 512, 'icon-512.png'),
  save(icon(0, 0.72), 512, 'icon-maskable-512.png'),
  save(icon(0, 0.85), 180, 'apple-touch-icon.png'),
])
