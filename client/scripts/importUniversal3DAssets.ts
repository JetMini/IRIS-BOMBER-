/**
 * Imports the real Quaternius Universal Base Characters (Male & Female glTF + Textures),
 * Rigged 3D Hairstyles & Beard (glTF + Textures), and Universal Animation Library 2 (`UAL2_Standard.glb`)
 * from `H:\PROJECT IRIS BOMBER\รูปต่าง\3D` directly into `client/public/assets/`.
 *
 * Also fixes broken image URI typos in the original Quaternius glTF files
 * (e.g. `T_Hair_1_Normal_png.png` -> `T_Hair_1_Normal.png`) and creates Light-skin variants!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_ASSETS = path.resolve(__dirname, '../public/assets');

const SRC_ROOT = 'H:/PROJECT IRIS BOMBER/รูปต่าง/3D';
const SRC_UBC = path.join(
  SRC_ROOT,
  'Universal Base Characters[Standard]/Universal Base Characters[Standard]'
);
const SRC_UAL = path.join(
  SRC_ROOT,
  'Universal Animation Library 2[Standard]/Universal Animation Library 2[Standard]'
);

function copyIfExists(src: string, dest: string): void {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing expected source asset: ${src}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function writePatchedGltf(
  srcGltfPath: string,
  destGltfPath: string,
  uriReplacements: Record<string, string>
): void {
  const raw = fs.readFileSync(srcGltfPath, 'utf8');
  const json = JSON.parse(raw) as {
    buffers?: Array<{ uri: string }>;
    images?: Array<{ uri: string; name?: string }>;
  };

  if (json.images) {
    for (const img of json.images) {
      if (img.uri in uriReplacements) {
        img.uri = uriReplacements[img.uri];
      }
    }
  }
  if (json.buffers) {
    for (const buf of json.buffers) {
      if (buf.uri in uriReplacements) {
        buf.uri = uriReplacements[buf.uri];
      }
    }
  }

  fs.mkdirSync(path.dirname(destGltfPath), { recursive: true });
  fs.writeFileSync(destGltfPath, JSON.stringify(json, null, 2), 'utf8');
}

function main() {
  const baseGodotDir = path.join(SRC_UBC, 'Base Characters/Godot - UE');
  const baseTexDir = path.join(SRC_UBC, 'Base Characters/Textures');
  const hairRiggedDir = path.join(SRC_UBC, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)');

  // 1. Import Male Base Avatar (Light skin default + Dark skin textures alongside)
  const maleOutDir = path.join(PUBLIC_ASSETS, 'avatars/male');
  fs.mkdirSync(maleOutDir, { recursive: true });
  copyIfExists(
    path.join(baseGodotDir, 'Superhero_Male_FullBody.bin'),
    path.join(maleOutDir, 'Superhero_Male_FullBody.bin')
  );
  copyIfExists(path.join(baseTexDir, 'T_Eye_Brown.png'), path.join(maleOutDir, 'T_Eye_Brown.png'));
  copyIfExists(path.join(baseTexDir, 'T_Eye_Normal.png'), path.join(maleOutDir, 'T_Eye_Normal.png'));
  copyIfExists(path.join(baseTexDir, 'T_Hair_1_BaseColor.png'), path.join(maleOutDir, 'T_Hair_1_BaseColor.png'));
  copyIfExists(path.join(baseGodotDir, 'T_Hair_1_Normal.png'), path.join(maleOutDir, 'T_Hair_1_Normal.png'));
  copyIfExists(path.join(baseTexDir, 'T_Superhero_Male_Ligh.png'), path.join(maleOutDir, 'T_Superhero_Male_Light.png'));
  copyIfExists(path.join(baseTexDir, 'T_Superhero_Male_Dark.png'), path.join(maleOutDir, 'T_Superhero_Male_Dark.png'));
  copyIfExists(path.join(baseGodotDir, 'T_Superhero_Male_Normal.png'), path.join(maleOutDir, 'T_Superhero_Male_Normal.png'));
  copyIfExists(path.join(baseTexDir, 'T_Superhero_Male_Roughness.png'), path.join(maleOutDir, 'T_Superhero_Male_Roughness.png'));

  // Write Light-skin Male glTF (`male_hero.gltf`) and Tan/Dark-skin Male glTF (`male_hero_tan.gltf`)
  writePatchedGltf(
    path.join(baseGodotDir, 'Superhero_Male_FullBody.gltf'),
    path.join(maleOutDir, 'male_hero.gltf'),
    {
      'T_Hair_1_Normal_png.png': 'T_Hair_1_Normal.png',
      'T_Eye_Normal_png.png': 'T_Eye_Normal.png',
      'T_Superhero_Male_Dark.png': 'T_Superhero_Male_Light.png',
    }
  );
  writePatchedGltf(
    path.join(baseGodotDir, 'Superhero_Male_FullBody.gltf'),
    path.join(maleOutDir, 'male_hero_tan.gltf'),
    {
      'T_Hair_1_Normal_png.png': 'T_Hair_1_Normal.png',
      'T_Eye_Normal_png.png': 'T_Eye_Normal.png',
    }
  );
  console.log('[OK] Imported Male Universal Character -> public/assets/avatars/male/');

  // 2. Import Female Base Avatar (Light skin default + Dark skin textures alongside)
  const femaleOutDir = path.join(PUBLIC_ASSETS, 'avatars/female');
  fs.mkdirSync(femaleOutDir, { recursive: true });
  copyIfExists(
    path.join(baseGodotDir, 'Superhero_Female_FullBody.bin'),
    path.join(femaleOutDir, 'Superhero_Female_FullBody.bin')
  );
  copyIfExists(path.join(baseTexDir, 'T_Eye_Brown.png'), path.join(femaleOutDir, 'T_Eye_Brown.png'));
  copyIfExists(path.join(baseTexDir, 'T_Eye_Normal.png'), path.join(femaleOutDir, 'T_Eye_Normal.png'));
  copyIfExists(path.join(baseTexDir, 'T_Hair_2_BaseColor.png'), path.join(femaleOutDir, 'T_Hair_2_BaseColor.png'));
  copyIfExists(path.join(baseGodotDir, 'T_Hair_2_Normal.png'), path.join(femaleOutDir, 'T_Hair_2_Normal.png'));
  copyIfExists(
    path.join(baseTexDir, 'T_Superhero_Female_Light_BaseColor.png'),
    path.join(femaleOutDir, 'T_Superhero_Female_Light_BaseColor.png')
  );
  copyIfExists(
    path.join(baseTexDir, 'T_Superhero_Female_Dark_BaseColor.png'),
    path.join(femaleOutDir, 'T_Superhero_Female_Dark_BaseColor.png')
  );
  copyIfExists(
    path.join(baseGodotDir, 'T_Superhero_Female_Normal.png'),
    path.join(femaleOutDir, 'T_Superhero_Female_Normal.png')
  );
  copyIfExists(
    path.join(baseTexDir, 'T_Superhero_Female_Roughness.png'),
    path.join(femaleOutDir, 'T_Superhero_Female_Roughness.png')
  );

  writePatchedGltf(
    path.join(baseGodotDir, 'Superhero_Female_FullBody.gltf'),
    path.join(femaleOutDir, 'female_hero.gltf'),
    {
      'T_Eye_Normal_png.png': 'T_Eye_Normal.png',
      'T_Superhero_Female_Dark_BaseColor.png': 'T_Superhero_Female_Light_BaseColor.png',
    }
  );
  writePatchedGltf(
    path.join(baseGodotDir, 'Superhero_Female_FullBody.gltf'),
    path.join(femaleOutDir, 'female_hero_tan.gltf'),
    {
      'T_Eye_Normal_png.png': 'T_Eye_Normal.png',
    }
  );
  console.log('[OK] Imported Female Universal Character -> public/assets/avatars/female/');

  // 3. Import All Rigged 3D Hairstyles & Beard into `public/assets/clothing/hair/`
  const hairOutDir = path.join(PUBLIC_ASSETS, 'clothing/hair');
  fs.mkdirSync(hairOutDir, { recursive: true });
  for (const tex of [
    'T_Hair_1_BaseColor.png',
    'T_Hair_1_Normal.png',
    'T_Hair_2_BaseColor.png',
    'T_Hair_2_Normal.png',
  ]) {
    copyIfExists(path.join(hairRiggedDir, tex), path.join(hairOutDir, tex));
  }

  const hairAssets = [
    'Hair_SimpleParted',
    'Hair_Long',
    'Hair_Buns',
    'Hair_Buzzed',
    'Hair_BuzzedFemale',
    'Hair_Beard',
  ];
  for (const hName of hairAssets) {
    copyIfExists(path.join(hairRiggedDir, `${hName}.bin`), path.join(hairOutDir, `${hName}.bin`));
    writePatchedGltf(
      path.join(hairRiggedDir, `${hName}.gltf`),
      path.join(hairOutDir, `${hName}.gltf`),
      {
        'T_Hair_1_Normal_png.png': 'T_Hair_1_Normal.png',
        'T_Hair_2_Normal_png.png': 'T_Hair_2_Normal.png',
      }
    );
  }
  console.log(`[OK] Imported ${hairAssets.length} real rigged 3D hairstyles & beard -> public/assets/clothing/hair/`);

  // 4. Import Universal Animation Library 2 (`UAL2_Standard.glb` — 43 real MoCap/Keyframe clips!)
  const animOutDir = path.join(PUBLIC_ASSETS, 'avatars/animations');
  fs.mkdirSync(animOutDir, { recursive: true });
  copyIfExists(
    path.join(SRC_UAL, 'Unreal-Godot/UAL2_Standard.glb'),
    path.join(animOutDir, 'UAL2_Standard.glb')
  );
  console.log('[OK] Imported UAL2_Standard.glb (43 animations) -> public/assets/avatars/animations/');
}

main();
