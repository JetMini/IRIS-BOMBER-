import React, { useMemo, useState } from 'react';
import {
  CHARACTERS,
  type CharacterCategory,
  type CharacterDef,
  type UserProfile,
} from '@iris-bomber/shared';
import {
  ArrowLeft,
  Calendar,
  Check,
  Coins,
  Crown,
  Frame,
  Lock,
  ShoppingCart,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { wardrobeService } from '../avatar-studio/services/wardrobeService';
import { HeroFramedPreview } from '../game/HeroFramedPreview';
import { notifyBakedAvatarsUpdated } from '../game/avatarSpriteRegistry';
import { useLanguage } from '../i18n/LanguageContext';
import {
  HERO_FRAME_OPTIONS,
  type HeroFrameId,
} from '../services/heroFrameSettings';
import { LanguageSwitcher } from './LanguageSwitcher';

interface CharacterSelectProps {
  profile: UserProfile;
  goldCoins: number;
  heroFrame: HeroFrameId;
  ownedOnly?: boolean;
  noticeMessage?: string | null;
  onChangeHeroFrame: (frame: HeroFrameId) => void;
  onSelectCharacter: (characterId: string) => void;
  onPurchaseCharacter: (
    characterId: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onOpenAvatarStudio?: () => void;
  onBack: () => void;
}

interface CategoryMeta {
  id: CharacterCategory;
  num: number;
  titleTh: string;
  titleEn: string;
  titleZh: string;
  priceTagTh: string;
  priceTagEn: string;
  priceTagZh: string;
  emptyDescTh: string;
  emptyDescEn: string;
  emptyDescZh: string;
  accent: string;
  gradient: string;
  icon: React.ReactNode;
}

const CATEGORIES: CategoryMeta[] = [
  {
    id: 'basic',
    num: 1,
    titleTh: '1. ตัวละครพื้นฐาน',
    titleEn: '1. Basic Characters',
    titleZh: '1. 基础角色',
    priceTagTh: '50 เหรียญทอง',
    priceTagEn: '50 Gold Coins',
    priceTagZh: '50 金币',
    emptyDescTh: 'ยังไม่มีตัวละครในหมวดนี้',
    emptyDescEn: 'No characters in this category yet.',
    emptyDescZh: '该分类暂无角色',
    accent: '#38bdf8',
    gradient: 'linear-gradient(135deg, rgba(14, 165, 233, 0.26), rgba(30, 58, 138, 0.55))',
    icon: <Users size={20} color="#38bdf8" />,
  },
  {
    id: '3d',
    num: 2,
    titleTh: '2. ตัวละคร 3D',
    titleEn: '2. 3D Characters',
    titleZh: '2. 3D 角色',
    priceTagTh: '100 เหรียญทอง',
    priceTagEn: '100 Gold Coins',
    priceTagZh: '100 金币',
    emptyDescTh: 'ยังไม่มีตัวละคร 3D ในหมวดนี้',
    emptyDescEn: 'No 3D characters in this category yet.',
    emptyDescZh: '该分类暂无 3D 角色',
    accent: '#facc15',
    gradient: 'linear-gradient(135deg, rgba(250, 204, 21, 0.26), rgba(126, 34, 206, 0.5))',
    icon: <Sparkles size={20} color="#facc15" />,
  },
  {
    id: 'special',
    num: 3,
    titleTh: '3. ตัวละครพิเศษ',
    titleEn: '3. Special Characters',
    titleZh: '3. 特殊角色',
    priceTagTh: 'ตัวละครระดับพิเศษ',
    priceTagEn: 'Special Tier',
    priceTagZh: '特殊限定',
    emptyDescTh: 'กำลังเตรียมเปิดตัวละครพิเศษเร็วๆ นี้ — ติดตามอัปเดตได้ในแพตช์ถัดไป!',
    emptyDescEn: 'Special Heroes are arriving soon in an upcoming update!',
    emptyDescZh: '特殊英雄即将登场，敬请期待！',
    accent: '#f472b6',
    gradient: 'linear-gradient(135deg, rgba(236, 72, 153, 0.26), rgba(131, 24, 67, 0.55))',
    icon: <Crown size={20} color="#f472b6" />,
  },
  {
    id: 'event',
    num: 4,
    titleTh: '4. ตัวละครกิจกรรม',
    titleEn: '4. Event Characters',
    titleZh: '4. 活动角色',
    priceTagTh: 'รางวัลกิจกรรมพิเศษ',
    priceTagEn: 'Seasonal Event',
    priceTagZh: '活动限定',
    emptyDescTh: 'ตัวละครประจำเทศกาลและกิจกรรมพิเศษจะเปิดให้สะสมเร็วๆ นี้!',
    emptyDescEn: 'Limited-time Event Heroes will open during seasonal events!',
    emptyDescZh: '节日与限时活动角色即将开启！',
    accent: '#34d399',
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.26), rgba(6, 78, 59, 0.55))',
    icon: <Calendar size={20} color="#34d399" />,
  },
];

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  profile,
  goldCoins,
  heroFrame,
  ownedOnly = false,
  noticeMessage,
  onChangeHeroFrame,
  onSelectCharacter,
  onPurchaseCharacter,
  onOpenAvatarStudio,
  onBack,
}) => {
  const { language, t } = useLanguage();
  const ownedSet = useMemo(
    () => new Set(profile.purchasedCharacters ?? []),
    [profile.purchasedCharacters]
  );

  const equippedOwnedChar = CHARACTERS.find(
    (c) => c.id === profile.selectedCharacterId && ownedSet.has(c.id)
  );
  const defaultCategory: CharacterCategory = equippedOwnedChar?.category ?? 'basic';
  const defaultChar =
    equippedOwnedChar ??
    CHARACTERS.find((c) => c.category === defaultCategory) ??
    CHARACTERS[0];

  const [activeCategory, setActiveCategory] = useState<CharacterCategory>(defaultCategory);
  const [inspectedCharId, setInspectedCharId] = useState<string>(defaultChar.id);
  const [hoveredCharId, setHoveredCharId] = useState<string | null>(null);
  const [hoveredSpotlight, setHoveredSpotlight] = useState(false);
  const [showFramePicker, setShowFramePicker] = useState(false);
  const [previewFrame, setPreviewFrame] = useState<HeroFrameId | null>(null);
  const [purchaseTarget, setPurchaseTarget] = useState<CharacterDef | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const showFeedback = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setFeedback({ text, kind });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const categoryCharacters = useMemo(
    () => CHARACTERS.filter((c) => c.category === activeCategory),
    [activeCategory]
  );

  const activeChar =
    categoryCharacters.find((c) => c.id === inspectedCharId) ??
    categoryCharacters[0] ??
    defaultChar;

  const isActiveCharOwned = ownedSet.has(activeChar.id);
  const isActiveCharEquipped =
    isActiveCharOwned && profile.selectedCharacterId === activeChar.id;

  const currentFrameOpt =
    HERO_FRAME_OPTIONS.find((o) => o.id === heroFrame) ?? HERO_FRAME_OPTIONS[0];
  const previewOption = previewFrame
    ? HERO_FRAME_OPTIONS.find((o) => o.id === previewFrame)
    : null;
  const activeCatMeta =
    CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0];

  const getCatTitle = (cat: CategoryMeta) =>
    language === 'th' ? cat.titleTh : language === 'zh' ? cat.titleZh : cat.titleEn;
  const getCatPriceTag = (cat: CategoryMeta) =>
    language === 'th' ? cat.priceTagTh : language === 'zh' ? cat.priceTagZh : cat.priceTagEn;
  const formatGoldText = (price: number) =>
    language === 'th'
      ? `${price.toLocaleString()} เหรียญทอง`
      : language === 'zh'
      ? `${price.toLocaleString()} 金币`
      : `${price.toLocaleString()} Gold`;

  const handleSwitchCategory = (catId: CharacterCategory) => {
    soundManager.playMenuClick();
    setActiveCategory(catId);
    const list = CHARACTERS.filter((c) => c.category === catId);
    if (list.length > 0) {
      const equippedInCat = list.find((c) => c.id === profile.selectedCharacterId);
      setInspectedCharId((equippedInCat ?? list[0]).id);
    }
  };

  const handleCardClick = (char: CharacterDef) => {
    setInspectedCharId(char.id);
    if (ownedSet.has(char.id)) {
      soundManager.playPowerUp();
      onSelectCharacter(char.id);
    } else {
      soundManager.playMenuClick();
      setPurchaseTarget(char);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!purchaseTarget || purchasing) return;
    setPurchasing(true);
    const target = purchaseTarget;
    const res = await onPurchaseCharacter(target.id);
    setPurchasing(false);
    if (res.ok) {
      soundManager.playVictory();
      setPurchaseTarget(null);
      setInspectedCharId(target.id);
      showFeedback(
        language === 'th'
          ? `ซื้อและเลือกใช้ "${target.name}" สำเร็จ! (-${target.priceGold} เหรียญทอง)`
          : language === 'zh'
          ? `已成功购买并装备 "${target.name}"！(-${target.priceGold} 金币)`
          : `Purchased & equipped "${target.name}"! (-${target.priceGold} Gold)`,
        'ok'
      );
    } else {
      showFeedback(res.error, 'err');
    }
  };

  return (
    <div className="page-shell">
      {/* Top Header Bar with Live Gold Coins Wallet */}
      <div className="top-bar" style={{ flexWrap: 'wrap', gap: 12 }}>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            soundManager.playMenuClick();
            onBack();
          }}
        >
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>

        <h2 style={{ fontSize: '1.75rem', color: '#fde047', margin: 0 }}>{t.chooseFighter}</h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 15px',
              borderRadius: 999,
              background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.22), rgba(234, 88, 12, 0.25))',
              border: '1.5px solid rgba(250, 204, 21, 0.7)',
              boxShadow: '0 0 16px rgba(250, 204, 21, 0.28)',
              fontWeight: 900,
              color: '#fde047',
              fontSize: '0.95rem',
            }}
          >
            <Coins size={18} color="#facc15" />
            <span>{formatGoldText(goldCoins)}</span>
          </div>
          <LanguageSwitcher />
        </div>
      </div>

      {/* Prompt banner if redirected from Play before buying first character, or purchase feedback */}
      {(feedback || noticeMessage) && (
        <div
          className="panel"
          style={{
            padding: '11px 18px',
            marginBottom: 14,
            border:
              feedback?.kind === 'err'
                ? '1.5px solid #ef4444'
                : '1.5px solid rgba(250, 204, 21, 0.75)',
            background:
              feedback?.kind === 'err'
                ? 'rgba(127, 29, 29, 0.65)'
                : 'linear-gradient(90deg, rgba(22, 101, 52, 0.65), rgba(30, 58, 138, 0.65))',
            color: '#fef08a',
            fontWeight: 800,
            textAlign: 'center',
          }}
        >
          {feedback ? feedback.text : noticeMessage}
        </div>
      )}

      {/* 4 Selectable Character Category Cards */}
      <div className="grid-4" style={{ marginBottom: 18 }}>
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          const allInCat = CHARACTERS.filter((c) => c.category === cat.id);
          const ownedInCat = allInCat.filter((c) => ownedSet.has(c.id)).length;
          return (
            <button
              key={cat.id}
              type="button"
              className={`card ${isActive ? 'selected' : ''}`}
              onClick={() => handleSwitchCategory(cat.id)}
              style={{
                padding: '14px 16px',
                textAlign: 'left',
                color: '#fff',
                background: isActive ? cat.gradient : 'rgba(15, 23, 42, 0.78)',
                border: isActive
                  ? `2px solid ${cat.accent}`
                  : '1.5px solid rgba(148, 163, 184, 0.24)',
                boxShadow: isActive ? `0 0 22px ${cat.accent}55` : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                transition: 'all 0.18s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {cat.icon}
                  <span style={{ fontWeight: 900, fontSize: '1.05rem', color: isActive ? '#fff' : '#e2e8f0' }}>
                    {getCatTitle(cat)}
                  </span>
                </div>
                <span
                  className="badge"
                  style={{
                    background: 'rgba(15, 23, 42, 0.72)',
                    color: cat.accent,
                    border: `1px solid ${cat.accent}66`,
                    fontWeight: 800,
                    fontSize: '0.72rem',
                  }}
                >
                  {allInCat.length > 0
                    ? `${ownedInCat}/${allInCat.length}`
                    : language === 'th'
                    ? 'เร็วๆ นี้'
                    : language === 'zh'
                    ? '敬请期待'
                    : 'SOON'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                <span style={{ color: '#fde047', fontWeight: 800 }}>
                  ◉ {getCatPriceTag(cat)}
                </span>
                <span style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>
                  {allInCat.length > 0
                    ? language === 'th'
                      ? `ทั้งหมด ${allInCat.length} ตัว`
                      : language === 'zh'
                      ? `共 ${allInCat.length} 名`
                      : `${allInCat.length} Heroes`
                    : ''}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Character Spotlight + Purchase / Equip + Frame Settings */}
      {categoryCharacters.length > 0 && (
        <div
          className="panel"
          style={{
            padding: 20,
            marginBottom: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            flexWrap: 'wrap',
          }}
          onMouseEnter={() => setHoveredSpotlight(true)}
          onMouseLeave={() => setHoveredSpotlight(false)}
        >
          <HeroFramedPreview
            characterId={activeChar.id}
            cosmetics={profile.cosmetics}
            frameSetting={heroFrame}
            width={184}
            heroScale={1.92}
            animateWalk={hoveredSpotlight}
          />
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.65rem', color: activeChar.primaryColor, margin: 0 }}>
                {activeChar.name}
              </h3>
              <span className="badge badge-gold">{activeChar.title}</span>
              <span
                className="badge"
                style={{
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: `1px solid ${activeCatMeta.accent}`,
                  color: activeCatMeta.accent,
                  fontWeight: 800,
                }}
              >
                {getCatTitle(activeCatMeta)}
              </span>
              <span className="badge badge-blue">
                <Frame size={12} /> {currentFrameOpt.label}
              </span>
              {isActiveCharEquipped ? (
                <span className="badge badge-green">
                  <Check size={12} />{' '}
                  {language === 'th' ? 'กำลังใช้งาน' : language === 'zh' ? '已装备' : 'Equipped'}
                </span>
              ) : isActiveCharOwned ? (
                <span className="badge badge-green">
                  {language === 'th' ? 'เป็นเจ้าของแล้ว' : language === 'zh' ? '已拥有' : 'Owned'}
                </span>
              ) : (
                <span className="badge badge-red">
                  <Lock size={12} /> ◉ {formatGoldText(activeChar.priceGold)}
                </span>
              )}
            </div>

            <p style={{ color: '#cbd5e1', marginBottom: 8 }}>{activeChar.bio}</p>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 14 }}>
              {t.balancedStatsNote}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {!isActiveCharOwned ? (
                <button
                  className="btn btn-gold btn-sm"
                  style={{
                    background: 'linear-gradient(135deg, #facc15, #ea580c)',
                    color: '#0f172a',
                    fontWeight: 900,
                    padding: '9px 18px',
                  }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setPurchaseTarget(activeChar);
                  }}
                >
                  <ShoppingCart size={16} />
                  {language === 'th'
                    ? `ซื้อตัวละคร (${formatGoldText(activeChar.priceGold)})`
                    : language === 'zh'
                    ? `购买角色 (${formatGoldText(activeChar.priceGold)})`
                    : `Buy Hero (${formatGoldText(activeChar.priceGold)})`}
                </button>
              ) : !isActiveCharEquipped ? (
                <button
                  className="btn btn-green btn-sm"
                  onClick={() => {
                    soundManager.playPowerUp();
                    onSelectCharacter(activeChar.id);
                  }}
                >
                  <Check size={16} />
                  {language === 'th'
                    ? 'เลือกใช้ลงสนาม'
                    : language === 'zh'
                    ? '选择出战'
                    : 'Equip Fighter'}
                </button>
              ) : null}

              <button
                className="btn btn-cyan btn-sm"
                onClick={() => {
                  soundManager.playMenuClick();
                  setShowFramePicker((v) => !v);
                }}
              >
                <Frame size={16} />
                {showFramePicker
                  ? language === 'th'
                    ? 'ซ่อนตัวเลือกกรอบตัวละคร'
                    : language === 'zh'
                    ? '收起展示框选择'
                    : 'Hide Frame Settings'
                  : language === 'th'
                  ? 'ตั้งค่าเปลี่ยนกรอบตัวละคร (8 แบบ)'
                  : language === 'zh'
                  ? '更换英雄展示框 (8款)'
                  : 'Change Hero Frame (8 Styles)'}
              </button>

              {activeChar.avatar3dId && onOpenAvatarStudio && (
                <button
                  className="btn btn-gold btn-sm"
                  onClick={() => {
                    soundManager.playPowerUp();
                    const cur = wardrobeService.load(profile.id);
                    if (cur.avatarId !== activeChar.avatar3dId) {
                      wardrobeService.switchBaseAvatar(cur, activeChar.avatar3dId!);
                      notifyBakedAvatarsUpdated();
                    }
                    onOpenAvatarStudio();
                  }}
                >
                  <Sparkles size={16} />
                  {language === 'th'
                    ? 'แต่งชุด 3D ใน Avatar Studio'
                    : language === 'zh'
                    ? '前往 3D 时尚工坊换装'
                    : 'Customize 3D Outfit'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expandable Visual Hero Frame Settings Panel */}
      {showFramePicker && (
        <div className="panel" style={{ padding: 20, marginBottom: 18 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 800,
                color: '#fde047',
                fontSize: '1.05rem',
              }}
            >
              <Frame size={18} /> {t.heroFrameTitle}
            </div>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{t.heroFrameDesc}</span>
          </div>
          <div className="grid-5">
            {HERO_FRAME_OPTIONS.map((opt) => {
              const active = heroFrame === opt.id;
              return (
                <button
                  key={opt.id}
                  className={`card ${active ? 'selected' : ''}`}
                  style={{
                    padding: 10,
                    textAlign: 'center',
                    color: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                  onClick={() => {
                    soundManager.playMenuClick();
                    setPreviewFrame(opt.id);
                  }}
                >
                  {opt.imagePath ? (
                    <img
                      src={opt.imagePath}
                      alt={opt.label}
                      style={{ height: 84, width: 'auto', objectFit: 'contain' }}
                    />
                  ) : (
                    <div
                      style={{
                        height: 84,
                        width: 52,
                        borderRadius: 10,
                        border: `2px dashed ${opt.color}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                        color: opt.color,
                        fontWeight: 800,
                      }}
                    >
                      {opt.id === 'auto' ? 'AUTO' : 'OFF'}
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      color: active ? '#fde047' : '#e2e8f0',
                    }}
                  >
                    {opt.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtered Character Roster Grid for Active Category (or Coming Soon Showcase for Special / Event) */}
      {categoryCharacters.length > 0 ? (
        <div className="grid-4">
          {(ownedOnly ? categoryCharacters.filter((c) => ownedSet.has(c.id)) : categoryCharacters).map((char) => {
            const isOwned = ownedSet.has(char.id);
            const isEquipped = isOwned && char.id === profile.selectedCharacterId;
            const isInspected = char.id === activeChar.id;
            const isHovered = hoveredCharId === char.id;

            return (
              <button
                key={char.id}
                type="button"
                className={`card ${isEquipped || isInspected ? 'selected' : ''}`}
                style={{
                  textAlign: 'center',
                  color: '#fff',
                  position: 'relative',
                  padding: '16px 12px 14px',
                  overflow: 'visible',
                  border: isEquipped
                    ? '2px solid #facc15'
                    : isInspected
                    ? `2px solid ${activeCatMeta.accent}`
                    : undefined,
                }}
                onMouseEnter={() => setHoveredCharId(char.id)}
                onMouseLeave={() => setHoveredCharId((prev) => (prev === char.id ? null : prev))}
                onClick={() => handleCardClick(char)}
              >
                {/* Top-left ownership / category status badge */}
                {isOwned ? (
                  <span
                    className="badge badge-green"
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      padding: '3px 8px',
                      fontSize: '0.68rem',
                      fontWeight: 900,
                      zIndex: 5,
                    }}
                  >
                    ✓ {language === 'th' ? 'ซื้อแล้ว' : language === 'zh' ? '已购' : 'OWNED'}
                  </span>
                ) : (
                  <span
                    className="badge"
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      padding: '3px 8px',
                      fontSize: '0.68rem',
                      fontWeight: 900,
                      background: 'rgba(15, 23, 42, 0.88)',
                      border: '1px solid rgba(250, 204, 21, 0.65)',
                      color: '#fde047',
                      zIndex: 5,
                    }}
                  >
                    <Lock size={11} /> {char.priceGold}G
                  </span>
                )}

                {/* Top-right equipped checkmark */}
                {isEquipped && (
                  <span
                    className="badge badge-gold"
                    style={{ position: 'absolute', top: 8, right: 8, padding: '3px 7px', zIndex: 5 }}
                  >
                    <Check size={12} />
                  </span>
                )}

                <div style={{ opacity: isOwned ? 1 : 0.9 }}>
                  <HeroFramedPreview
                    characterId={char.id}
                    cosmetics={profile.cosmetics}
                    frameSetting="hero3_iris"
                    width={114}
                    heroScale={1.28}
                    animateWalk={isHovered}
                  />
                </div>

                <div
                  className="arcade-font"
                  style={{ fontSize: '0.88rem', color: char.primaryColor, marginTop: 4 }}
                >
                  {char.name}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginBottom: 6 }}>
                  {char.title}
                </div>

                {/* Action / Price Footer Pill */}
                {isEquipped ? (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: 'rgba(22, 163, 74, 0.28)',
                      border: '1px solid rgba(74, 222, 128, 0.6)',
                      color: '#86efac',
                      fontSize: '0.78rem',
                      fontWeight: 900,
                    }}
                  >
                    ✓ {language === 'th' ? 'กำลังใช้งาน' : language === 'zh' ? '使用中' : 'Equipped'}
                  </div>
                ) : isOwned ? (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: 'rgba(56, 189, 248, 0.2)',
                      border: '1px solid rgba(56, 189, 248, 0.5)',
                      color: '#7dd3fc',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                    }}
                  >
                    {language === 'th' ? 'กดเพื่อเลือกใช้' : language === 'zh' ? '点击装备' : 'Click to Equip'}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: 10,
                      background: 'linear-gradient(135deg, #facc15, #ea580c)',
                      color: '#0f172a',
                      fontSize: '0.8rem',
                      fontWeight: 900,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      width: '100%',
                    }}
                  >
                    <Coins size={14} />
                    <span>
                      {language === 'th'
                        ? `ซื้อ • ${char.priceGold} เหรียญทอง`
                        : language === 'zh'
                        ? `购买 • ${char.priceGold} 金币`
                        : `Buy • ${char.priceGold} Gold`}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div
          className="panel"
          style={{
            padding: '46px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
            border: `1.5px dashed ${activeCatMeta.accent}88`,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: activeCatMeta.gradient,
              border: `2px solid ${activeCatMeta.accent}`,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {activeCatMeta.icon}
          </div>
          <h3 style={{ fontSize: '1.35rem', color: activeCatMeta.accent, margin: 0 }}>
            {getCatTitle(activeCatMeta)}
          </h3>
          <p style={{ color: '#cbd5e1', maxWidth: 520, margin: 0 }}>
            {language === 'th'
              ? activeCatMeta.emptyDescTh
              : language === 'zh'
              ? activeCatMeta.emptyDescZh
              : activeCatMeta.emptyDescEn}
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-cyan btn-sm"
              onClick={() => handleSwitchCategory('basic')}
            >
              {language === 'th' ? 'ดูตัวละครพื้นฐาน (50 เหรียญทอง)' : 'View Basic Heroes (50G)'}
            </button>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => handleSwitchCategory('3d')}
            >
              {language === 'th' ? 'ดูตัวละคร 3D (100 เหรียญทอง)' : 'View 3D Heroes (100G)'}
            </button>
          </div>
        </div>
      )}

      {/* Character Gold Coin Purchase Confirmation Modal */}
      {purchaseTarget && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 115 }}
          onClick={() => !purchasing && setPurchaseTarget(null)}
        >
          <div
            className="panel"
            style={{
              padding: 26,
              maxWidth: 420,
              width: '100%',
              textAlign: 'center',
              position: 'relative',
              border: '2px solid rgba(250, 204, 21, 0.75)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1.4rem', color: '#fde047', marginBottom: 4 }}>
              {language === 'th'
                ? 'ยืนยันการซื้อตัวละคร'
                : language === 'zh'
                ? '确认购买角色'
                : 'Confirm Character Purchase'}
            </h3>
            <div style={{ fontSize: '1.05rem', color: purchaseTarget.primaryColor, fontWeight: 900 }}>
              {purchaseTarget.name} — {purchaseTarget.title}
            </div>
            <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 12 }}>
              {purchaseTarget.category === '3d'
                ? language === 'th'
                  ? 'หมวด 2: ตัวละคร 3D'
                  : 'Category 2: 3D Character'
                : language === 'th'
                ? 'หมวด 1: ตัวละครพื้นฐาน'
                : 'Category 1: Basic Character'}
            </div>

            <div style={{ margin: '0 auto 14px', display: 'flex', justifyContent: 'center' }}>
              <HeroFramedPreview
                characterId={purchaseTarget.id}
                cosmetics={profile.cosmetics}
                frameSetting="hero3_iris"
                width={168}
                heroScale={1.82}
                animateWalk={true}
              />
            </div>

            <div
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(15, 23, 42, 0.75)',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                marginBottom: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: '0.88rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>
                  {language === 'th' ? 'ราคาตัวละคร:' : language === 'zh' ? '价格:' : 'Price:'}
                </span>
                <b style={{ color: '#fde047' }}>◉ {formatGoldText(purchaseTarget.priceGold)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>
                  {language === 'th' ? 'เหรียญทองที่มี:' : language === 'zh' ? '当前金币:' : 'Your Gold:'}
                </span>
                <b style={{ color: goldCoins >= purchaseTarget.priceGold ? '#86efac' : '#f87171' }}>
                  ◉ {formatGoldText(goldCoins)}
                </b>
              </div>
            </div>

            {goldCoins < purchaseTarget.priceGold && (
              <div style={{ color: '#fca5a5', fontSize: '0.82rem', fontWeight: 700, marginBottom: 12 }}>
                {language === 'th'
                  ? 'เหรียญทองไม่พอ — เล่นจบแมตช์เพื่อรับเหรียญทองเพิ่ม!'
                  : language === 'zh'
                  ? '金币不足 — 完成比赛即可获得更多金币！'
                  : 'Not enough Gold Coins — play matches to earn more Gold!'}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ flex: 1 }}
                disabled={purchasing}
                onClick={() => {
                  soundManager.playMenuClick();
                  setPurchaseTarget(null);
                }}
              >
                <X size={18} />{' '}
                {language === 'th' ? 'ยกเลิก' : language === 'zh' ? '取消' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-green"
                style={{
                  flex: 1,
                  background:
                    goldCoins >= purchaseTarget.priceGold
                      ? 'linear-gradient(135deg, #facc15, #ea580c)'
                      : undefined,
                  color: goldCoins >= purchaseTarget.priceGold ? '#0f172a' : undefined,
                  fontWeight: 900,
                }}
                disabled={purchasing || goldCoins < purchaseTarget.priceGold}
                onClick={handleConfirmPurchase}
              >
                <Coins size={18} />{' '}
                {purchasing
                  ? '...'
                  : language === 'th'
                  ? `ซื้อ (${purchaseTarget.priceGold} ทอง)`
                  : language === 'zh'
                  ? `购买 (${purchaseTarget.priceGold} 金币)`
                  : `Buy (${purchaseTarget.priceGold}G)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Frame Live Preview Confirmation Popup */}
      {previewFrame && previewOption && (
        <div
          className="overlay-modal"
          style={{ position: 'fixed', zIndex: 110 }}
          onClick={() => setPreviewFrame(null)}
        >
          <div
            className="panel"
            style={{
              padding: 26,
              maxWidth: 400,
              width: '100%',
              textAlign: 'center',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize: '1.35rem', color: '#fde047', marginBottom: 4 }}>
              {t.previewFrameTitle}
            </h3>
            <div style={{ fontSize: '0.9rem', color: '#cbd5e1', marginBottom: 14, fontWeight: 700 }}>
              {previewOption.label}
            </div>

            <div style={{ margin: '0 auto 18px', display: 'flex', justifyContent: 'center' }}>
              <HeroFramedPreview
                characterId={activeChar.id}
                cosmetics={profile.cosmetics}
                frameSetting={previewFrame}
                width={210}
                animateWalk={true}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="btn btn-ghost"
                style={{ flex: 1 }}
                onClick={() => {
                  soundManager.playMenuClick();
                  setPreviewFrame(null);
                }}
              >
                <X size={18} /> {t.cancelChooseAnother}
              </button>
              <button
                className="btn btn-green"
                style={{ flex: 1 }}
                onClick={() => {
                  soundManager.playPowerUp();
                  onChangeHeroFrame(previewFrame);
                  setPreviewFrame(null);
                }}
              >
                <Check size={18} /> {t.confirmApply}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
