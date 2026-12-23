/**
 * IRIS BOMBER — AVATAR STUDIO
 * Real 3D Universal Base Avatars (Male & Female from Quaternius Universal Base Characters)
 * Shared Skeleton Standard: IRIS_HUMANOID_RIG_V1 (mapped directly to Universal UE/Godot Humanoid Rig)
 */
import {
  SKELETON_STANDARD_VERSION,
  type AvatarGender,
  type BaseAvatarDefinition,
} from '../types/avatar';

export const BASE_AVATARS: BaseAvatarDefinition[] = [
  {
    avatarId: 'iris_chibi_male_v1',
    gender: 'male',
    nameTh: 'อวาตาร์ชาย (Universal Hero Male)',
    nameEn: 'Male Base Avatar',
    descriptionTh:
      'โมเดล 3D มนุษย์เพศชายเต็มตัว (Universal Base Character) พร้อม Texture ผิว/ดวงตาความละเอียดสูง และคลังท่าทาง UAL2',
    modelPath: '/assets/avatars/male/male_hero.gltf',
    thumbnailPath: '/assets/thumbnails/avatar_male.svg',
    skeletonVersion: SKELETON_STANDARD_VERSION,
    skinColor: '#f3c6a5',
    eyeColor: '#2563eb',
    accentColor: '#38bdf8',
    defaultEquipped: {
      hair: 'hair_spiky_azure',
      top: 'shirt_arcade_cyan',
      jacket: null,
      bottom: 'pants_navy_cargo',
      shoes: 'shoes_arcade_runners',
      hat: null,
      glasses: null,
      faceAccessory: null,
      backAccessory: null,
      specialEffect: null,
    },
  },
  {
    avatarId: 'iris_chibi_female_v1',
    gender: 'female',
    nameTh: 'อวาตาร์หญิง (Universal Hero Female)',
    nameEn: 'Female Base Avatar',
    descriptionTh:
      'โมเดล 3D มนุษย์เพศหญิงเต็มตัว (Universal Base Character) ใช้โครงกระดูกเดียวกับตัวชาย 100% สลับทรงผมและชุดได้ทุกชิ้น',
    modelPath: '/assets/avatars/female/female_hero.gltf',
    thumbnailPath: '/assets/thumbnails/avatar_female.svg',
    skeletonVersion: SKELETON_STANDARD_VERSION,
    skinColor: '#f6cbb0',
    eyeColor: '#db2777',
    accentColor: '#f472b6',
    defaultEquipped: {
      hair: 'hair_ponytail_rose',
      top: 'shirt_starlight_pink',
      jacket: null,
      bottom: 'skirt_pleated_sky',
      shoes: 'shoes_arcade_runners',
      hat: null,
      glasses: null,
      faceAccessory: null,
      backAccessory: null,
      specialEffect: null,
    },
  },
];

export function getBaseAvatarById(avatarId: string): BaseAvatarDefinition {
  return BASE_AVATARS.find((a) => a.avatarId === avatarId) ?? BASE_AVATARS[0];
}

export function getBaseAvatarByGender(gender: AvatarGender): BaseAvatarDefinition {
  return BASE_AVATARS.find((a) => a.gender === gender) ?? BASE_AVATARS[0];
}
