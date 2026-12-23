import React, { useState } from 'react';
import { POWERUP_DEFS, type PowerUpType } from '@iris-bomber/shared';
import { ArrowLeft, Package, Sparkles } from 'lucide-react';
import { soundManager } from '../audio/SoundManager';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ItemDropsViewProps {
  onBack: () => void;
}

interface LocalizedItemMeta {
  thName: string;
  zhName: string;
  thType: string;
  zhType: string;
  thUsage: string;
  enUsage: string;
  zhUsage: string;
}

const ITEM_LOCALIZED: Record<PowerUpType, LocalizedItemMeta> = {
  speed_boots: {
    thName: 'รองเท้าสปีด (Speed Boots)',
    zhName: '疾风战靴 (Speed Boots)',
    thType: 'ไอเทมเสริมความเร็ว',
    zhType: '移动加速道具',
    thUsage: 'เพิ่มความเร็วในการวิ่งหลบระเบิดและไล่ล่าคู่ต่อสู้ทันทีเมื่อเก็บ (สะสมได้สูงสุด 7.4)',
    enUsage: 'Permanently increases movement speed for the match to dodge blasts and outrun rivals.',
    zhUsage: '拾取后立即提升角色移动速度，更容易躲避爆炸与追击对手。',
  },
  bomb_up: {
    thName: 'เพิ่มลูกระเบิด (Bomb Up)',
    zhName: '炸弹扩容 (Bomb Up)',
    thType: 'ไอเทมเพิ่มจำนวนระเบิด',
    zhType: '炸弹数量道具',
    thUsage: 'เพิ่มจำนวนระเบิดที่วางพร้อมกันได้ทีละ +1 ลูก (วางได้สูงสุด 7 ลูกพร้อมกัน)',
    enUsage: 'Adds +1 simultaneous bomb capacity (up to 7 bombs placed at once).',
    zhUsage: '同时可放置的炸弹上限 +1（最高可同时放置 7 颗）。',
  },
  fire_up: {
    thName: 'เพิ่มแรงไฟระเบิด (Fire Up)',
    zhName: '烈焰增幅 (Fire Up)',
    thType: 'ไอเทมเพิ่มระยะระเบิด',
    zhType: '爆炸范围道具',
    thUsage: 'ขยายระยะแฉกไฟของระเบิดให้ไกลขึ้น +1 ช่องทั้ง 4 ทิศทาง (สูงสุด 8 ช่อง)',
    enUsage: 'Extends cross-shaped explosion range by +1 tile in all four directions (up to 8 tiles).',
    zhUsage: '十字爆炸火焰向四个方向各延长 +1 格（最高 8 格）。',
  },
  bomb_kick: {
    thName: 'เตะระเบิด (Bomb Kick)',
    zhName: '爆弹飞踢 (Bomb Kick)',
    thType: 'ไอเทมสกิลยุทธวิธี',
    zhType: '战术技能道具',
    thUsage: 'เดินชนลูกระเบิดเพื่อเตะให้ไถลพุ่งข้ามเลนไปโจมตีคู่ต่อสู้หรือปัดระเบิดออกจากตัว',
    enUsage: 'Walk into any bomb to kick it sliding across the lane toward enemies or out of danger.',
    zhUsage: '撞击炸弹可将其沿通道踢飞，攻击远处的敌人或将危险踢开。',
  },
  shield: {
    thName: 'โล่ป้องกันระเบิด (Aegis Shield)',
    zhName: '护盾屏障 (Aegis Shield)',
    thType: 'ไอเทมป้องกันตัว',
    zhType: '防御保护道具',
    thUsage: 'สร้างบาเรียสีฟ้าป้องกันแรงระเบิดได้ 1 ครั้ง นาน 8 วินาที ช่วยรอดตายจากจังหวะคับขัน',
    enUsage: 'Grants a glowing energy barrier for 8 seconds that absorbs one lethal explosion hit.',
    zhUsage: '生成持续 8 秒的能量护盾，可完全抵挡一次致命爆炸伤害。',
  },
  remote_bomb: {
    thName: 'ระเบิดรีโมท (Remote Trigger)',
    zhName: '遥控引爆 (Remote Trigger)',
    thType: 'ไอเทมควบคุมระเบิด',
    zhType: '战术遥控道具',
    thUsage: 'กดปุ่ม E หรือ Shift เพื่อสั่งจุดระเบิดที่วางไว้ได้ทันทีตามจังหวะที่ต้องการ',
    enUsage: 'Press E or Shift to manually detonate your placed bombs at the exact moment you choose.',
    zhUsage: '按下 E 或 Shift 键可随时手动引爆已放置的炸弹，精准伏击敌人。',
  },
  max_fire: {
    thName: 'ไฟสูงสุดชั่วคราว (Nova Max Fire)',
    zhName: '超新星满火 (Nova Max Fire)',
    thType: 'ไอเทมพลังพิเศษระดับหายาก',
    zhType: '稀有终极道具',
    thUsage: 'ขยายระยะระเบิดเป็นระดับสูงสุด (8 ช่อง) ทันทีนาน 12 วินาที กวาดทั้งเลนในพริบตา!',
    enUsage: 'Temporarily boosts explosion blast range to maximum (8 tiles) for 12 seconds!',
    zhUsage: '12 秒内将爆炸范围直接提升至最大（8 格），横扫整条通道！',
  },
  heart: {
    thName: 'หัวใจเพิ่มชีวิต (Extra Heart)',
    zhName: '额外生命心 (Extra Heart)',
    thType: 'ไอเทมเอาชีวิตรอด',
    zhType: '生存续航道具',
    thUsage: 'เพิ่มหัวใจ +1 ดวง (เมื่อเปิดโหมดหัวใจ) ช่วยให้ทนแรงระเบิดเพิ่มได้อีก 1 ครั้ง',
    enUsage: 'Restores/grants +1 extra heart (when Hearts mode is enabled) to survive an extra hit.',
    zhUsage: '额外增加 1 颗生命心（开启生命模式时生效），可多承受一次爆炸。',
  },
};

/** Custom crisp illustrated SVG icon per power-up item */
const PowerUpArtwork: React.FC<{ type: PowerUpType; color: string; bgColor: string }> = ({
  type,
  color,
  bgColor,
}) => {
  const emojiMap: Record<PowerUpType, string> = {
    speed_boots: '⚡',
    bomb_up: '💣',
    fire_up: '🔥',
    bomb_kick: '🥾',
    shield: '🛡️',
    remote_bomb: '📡',
    max_fire: '💥',
    heart: '❤️',
  };

  return (
    <div
      style={{
        width: 92,
        height: 92,
        margin: '0 auto 10px',
        borderRadius: 22,
        background: `radial-gradient(circle at 30% 25%, ${color}55, ${bgColor} 78%)`,
        border: `3px solid ${color}`,
        boxShadow: `0 0 22px ${color}55, inset 0 2px 10px rgba(255,255,255,0.28)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '2.7rem',
      }}
    >
      {emojiMap[type]}
    </div>
  );
};

export const ItemDropsView: React.FC<ItemDropsViewProps> = ({ onBack }) => {
  const { language, t } = useLanguage();
  const [hoveredItem, setHoveredItem] = useState<PowerUpType | null>(null);

  const itemKeys = Object.keys(POWERUP_DEFS) as PowerUpType[];
  const totalWeight = itemKeys.reduce((sum, k) => sum + POWERUP_DEFS[k].weight, 0);

  const pageTitle =
    language === 'th'
      ? 'คลังไอเทมที่ดรอประหว่างเล่น (Item Drops)'
      : language === 'zh'
      ? '局内掉落道具图鉴 (Item Drops)'
      : 'In-Game Item Drops Guide';

  const hoverHint =
    language === 'th'
      ? 'นำเมาส์ไปชี้ที่รูปไอเทมแต่ละชิ้น เพื่อดูป๊อบอัพรายละเอียด ชื่อ การใช้งาน และจำนวนดรอปต่อ 1 แมตช์'
      : language === 'zh'
      ? '将鼠标悬停在任意道具上，即可弹出查看名称、用途与单局掉落数量'
      : 'Hover over any item card to view a live popup with its name, usage, and drop count per match.';

  return (
    <div className="page-shell">
      <div className="top-bar">
        <button className="btn btn-ghost btn-sm" onClick={() => { soundManager.playMenuClick(); onBack(); }}>
          <ArrowLeft size={16} /> {t.backToMenu}
        </button>
        <h2 style={{ fontSize: '1.7rem', color: '#fde047' }}>{pageTitle}</h2>
        <LanguageSwitcher />
      </div>

      <div className="panel" style={{ padding: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 18,
            color: '#cbd5e1',
            fontSize: '0.92rem',
            background: 'rgba(15, 23, 42, 0.6)',
            padding: '10px 14px',
            borderRadius: 12,
            border: '1px solid rgba(56, 189, 248, 0.25)',
          }}
        >
          <Sparkles size={18} color="#facc15" />
          <span>{hoverHint}</span>
        </div>

        <div className="grid-4" style={{ gap: 16 }}>
          {itemKeys.map((key) => {
            const def = POWERUP_DEFS[key];
            const loc = ITEM_LOCALIZED[key];
            const dropPct = Math.round((def.weight / totalWeight) * 100);
            const isHovered = hoveredItem === key;

            const displayName =
              language === 'th' ? loc.thName : language === 'zh' ? loc.zhName : def.name;
            const displayType =
              language === 'th' ? loc.thType : language === 'zh' ? loc.zhType : def.category;
            const displayUsage =
              language === 'th' ? loc.thUsage : language === 'zh' ? loc.zhUsage : loc.enUsage;

            return (
              <div
                key={key}
                className={`card ${isHovered ? 'selected' : ''}`}
                style={{
                  textAlign: 'center',
                  position: 'relative',
                  cursor: 'pointer',
                  padding: '18px 14px',
                  transform: isHovered ? 'translateY(-4px)' : 'none',
                  zIndex: isHovered ? 30 : 1,
                }}
                onMouseEnter={() => {
                  soundManager.playMenuClick();
                  setHoveredItem(key);
                }}
                onMouseLeave={() => setHoveredItem((prev) => (prev === key ? null : prev))}
              >
                <PowerUpArtwork type={key} color={def.color} bgColor={def.bgColor} />
                <div className="arcade-font" style={{ fontSize: '1.05rem', color: def.color }}>
                  {displayName}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4 }}>
                  <Package size={12} style={{ verticalAlign: 'middle' }} /> {def.dropsPerMatch}{' '}
                  {language === 'th' ? 'ชิ้น / แมตช์' : language === 'zh' ? '个 / 局' : '/ match'}
                </div>

                {/* Hover Detail Popup */}
                {isHovered && (
                  <div
                    className="panel"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: 'calc(100% + 10px)',
                      transform: 'translateX(-50%)',
                      width: 270,
                      padding: 14,
                      textAlign: 'left',
                      zIndex: 50,
                      borderColor: def.color,
                      background: 'rgba(11, 16, 38, 0.97)',
                      boxShadow: `0 16px 40px rgba(0,0,0,0.75), 0 0 18px ${def.color}44`,
                      pointerEvents: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span className="badge" style={{ background: `${def.color}28`, color: def.color, border: `1px solid ${def.color}` }}>
                        {displayType}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#fde047', fontWeight: 800 }}>
                        {dropPct}% Rate
                      </span>
                    </div>
                    <div className="arcade-font" style={{ fontSize: '1.05rem', color: '#fff', marginBottom: 6 }}>
                      {displayName}
                    </div>
                    <p style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.45, marginBottom: 8 }}>
                      {displayUsage}
                    </p>
                    <div
                      style={{
                        padding: '6px 10px',
                        borderRadius: 8,
                        background: 'rgba(250, 204, 21, 0.14)',
                        color: '#fde047',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                      }}
                    >
                      {language === 'th'
                        ? `จำนวนดรอปต่อ 1 แมตช์: ${def.dropsPerMatch} ชิ้น`
                        : language === 'zh'
                        ? `单局平均掉落: ${def.dropsPerMatch} 个`
                        : `Drops per match: ${def.dropsPerMatch} items`}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
