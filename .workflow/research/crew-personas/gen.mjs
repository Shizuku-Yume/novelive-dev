// 第三轮 I–L 头像生成脚本。
// 用法: set -a && source ../../../.env.local && set +a && node gen.mjs [I0 J3 ...]
// 无参数 = 全部 28 张。产物写入 <set>/role<r>.webp (256×256, sharp 降采样)。
// 1024 原图保存在 .gen-1024/ 便于复查。
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(new URL(import.meta.url).pathname);
const base = process.env.NL_IMAGE_BASE_URL;
const key = process.env.NL_IMAGE_API_KEY;
if (!base || !key) { console.error('NL_IMAGE_BASE_URL / NL_IMAGE_API_KEY missing'); process.exit(1); }

const ROLE_HEX = ['#4f5bd5', '#0e8c7f', '#2f6fdb', '#c2416b', '#7c4dcc', '#d2691e', '#3b8a3e'];
const ROLE_COLOR = ['indigo blue', 'teal', 'azure blue', 'rose crimson', 'violet purple', 'burnt orange', 'leaf green'];

const FRAMING = `Single character only, centered, facing slightly left in three-quarter view, full body visible, the character fills about 75% of the frame with a small margin. Calm friendly expression, small dark oval eyes, tiny mouth. No text, no watermark, no border, no extra characters, no props other than the one listed.`;

const SETS = {
  I: {
    style: `Refined flat vector illustration of a small origami creature, geometric construction from clean polygon shapes, crisp edges, limited palette, one subtle darker shade layer for inner shading, matte flat color, premium app mascot icon style, sticker-like clarity, isolated on transparent background`,
    species: `A small origami creature folded from paper: compact angular diamond-shaped body and pointed folded head like a paper fox-bird hybrid, body color {{COLOR}}`,
    members: [
      'wearing a folded paper boat hat, holding a tiny folded paper clipboard',
      'with dog-eared page flaps as ears on its head, holding a tiny paper book',
      'with a crane-wing quill crest on its head, holding a tiny fountain pen',
      'with a sharp zigzag folded crown on its head, holding a tiny red pencil',
      'with a small paper plane perched on its head, holding a tiny paper megaphone',
      'with an accordion fan-fold crest on its head, holding a tiny paintbrush',
      'with a triangular ruler-shaped fold on its head, holding a tiny magnifying glass',
    ],
  },
  J: {
    style: `Premium designer vinyl toy product render, soft matte resin material, gentle diffused studio lighting from upper left, soft shadow under the figure, subtle ambient occlusion, collectible art toy aesthetic, smooth surface with no gloss and no texture noise, isolated on transparent background`,
    species: `A plump capsule-shaped vinyl toy figure like a smooth acorn capsule, tiny stub arms, small feet, minimal face with two bead eyes and a tiny mouth, body color {{COLOR}}`,
    members: [
      'wearing a cream peaked service cap as its cap piece, holding a small clipboard',
      'wearing a soft cream hood cowl as its cap piece, hugging a small book to its chest',
      'wearing a cream beret with a tiny feather as its cap piece, holding a small pen',
      'wearing a pointed cream beanie as its cap piece, holding a small red pencil',
      'wearing a backwards cream baseball cap as its cap piece, holding a small whistle on a cord',
      'wearing a tilted painter beret as its cap piece, holding a small paintbrush',
      'wearing a small cream visor cap as its cap piece, holding a small magnifying glass',
    ],
  },
  K: {
    style: `Minimalist ink-and-wash illustration with light gouache color wash, sumi-e brushwork, restrained palette, painted on a circular disc of cream rice paper with visible subtle paper texture, generous negative space inside the disc, the paper disc centered on transparent background`,
    species: `A small ink spirit drawn in one fluid brushstroke: a soft ink-black blob body with tapered tail and wispy edges, its body filled with a translucent {{COLOR}} wash, two white bean-dot eyes with black pupils, two short ink strokes as arms`,
    members: [
      'with a broad banner-like horizontal ink stroke as a crest, holding a tiny folded roster scroll',
      'with its tail curled like a rolled scroll, hugging a tiny thread-bound book',
      'with a long flowing ribbon-like tail, holding a tiny writing brush',
      'with a spiky bristle crest like a dry-brush flick, holding a tiny vermilion brush',
      'with a pennant-shaped fluttering tail, holding a tiny command flag',
      'with a fine brush-tip tail, holding a tiny painting brush',
      'with a neat round enso ring accent beside its head, holding a tiny square seal stamp',
    ],
  },
  L: {
    style: `Polished modern mascot illustration, smooth semi-flat rendering with subtle soft gradients, matte finish, consistent soft light from upper left, soft contact shadow below, sophisticated muted palette with restrained saturation, clean smooth shapes, isolated on transparent background`,
    species: `A small elegant droplet creature: a slender teardrop-shaped body taller than wide with a gently tapered top, tiny stub arms, calm small face with two oval eyes and a tiny mouth, body color muted {{COLOR}}`,
    members: [
      'with a single rounded canopy leaf like a small umbrella on its head, holding a tiny clipboard',
      'with two flat oval leaves angled like open book pages on its head, holding a tiny book',
      'with a single elegantly curled tendril sprout on its head, holding a tiny pen',
      'with one serrated pointed leaf on its head, holding a tiny red pencil',
      'with a small bell-shaped flower blossom on its head, holding a tiny megaphone',
      'with a slender pointed leaf shaped like a brush tip on its head, holding a tiny paintbrush',
      'with a round coin-shaped leaf showing one clear vein on its head, holding a tiny magnifying glass',
    ],
  },
};

async function genOne(setId, role) {
  const set = SETS[setId];
  const prompt = `${set.style}. ${set.species.replace('{{COLOR}}', `${ROLE_COLOR[role]} (${ROLE_HEX[role]})`)}, ${set.members[role]}. ${FRAMING}`;
  const res = await fetch(`${base}/v1/images/generations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-image-2.6-sunburst',
      prompt, size: '1024x1024', n: 1,
      background: 'transparent', output_format: 'png', quality: 'high',
    }),
  });
  if (!res.ok) throw new Error(`${setId}${role}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) throw new Error(`${setId}${role}: no b64_json in response`);
  const raw = Buffer.from(b64, 'base64');
  const dir = path.join(here, setId);
  const rawDir = path.join(here, '.gen-1024', setId);
  await mkdir(dir, { recursive: true });
  await mkdir(rawDir, { recursive: true });
  await writeFile(path.join(rawDir, `role${role}.png`), raw);
  await sharp(raw).resize(256, 256).webp({ quality: 90 }).toFile(path.join(dir, `role${role}.webp`));
  console.log(`ok ${setId}${role}`);
}

const wanted = process.argv.slice(2).map(s => s.trim()).filter(Boolean);
const jobs = [];
for (const id of Object.keys(SETS))
  for (let r = 0; r < 7; r++)
    if (!wanted.length || wanted.includes(`${id}${r}`) || wanted.includes(id))
      jobs.push([id, r]);

const CONC = 4;
let failed = 0;
for (let i = 0; i < jobs.length; i += CONC) {
  await Promise.all(jobs.slice(i, i + CONC).map(async ([id, r]) => {
    try { await genOne(id, r); }
    catch (e) { failed++; console.error(`FAIL ${id}${r}: ${e.message}`); }
  }));
}
console.log(`done: ${jobs.length - failed}/${jobs.length} ok`);
process.exit(failed ? 1 : 0);
