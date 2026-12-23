import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Cloud,
  Coins,
  Palette,
  Shirt,
  ShoppingBag,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import { soundManager } from '../../audio/SoundManager';
import { notifyBakedAvatarsUpdated } from '../../game/avatarSpriteRegistry';
import { AvatarViewer } from '../components/AvatarViewer';
import { CharacterSelector } from '../components/CharacterSelector';
import { ClothingCategories } from '../components/ClothingCategories';
import { ClothingDetails } from '../components/ClothingDetails';
import { ClothingInventory } from '../components/ClothingInventory';
import { OutfitManager } from '../components/OutfitManager';
import { ShopPanel } from '../components/ShopPanel';
import { WardrobePanel } from '../components/WardrobePanel';
import { getAvatarItemById } from '../data/clothingItems';
import {
  buildPreviewLoadout,
  equipOwnedItem,
  getItemsByCategory,
  isItemOwned,
  unequipSlot,
} from '../services/clothingService';
import {
  grantDemoTestingCoins,
  purchaseItemWithDemoCoins,
} from '../services/shopService';
import {
  fetchOnlineAvatarProfile,
  purchaseOnlineShopItem,
  pushOnlineAvatarState,
  refillOnlineDemoCoins,
} from '../services/onlineAvatarSync';
import { wardrobeService } from '../services/wardrobeService';
import type { AvatarStudioTab, BaseAvatarDefinition, PlayerAvatar } from '../types/avatar';
import type { AvatarItem, ClothingCategory, EquipmentSlot } from '../types/clothing';
import '../styles/avatarStudio.css';

export interface AvatarStudioPageProps {
  playerId?: string;
  playerName?: string;
  isGuest?: boolean;
  selectedCharacterId?: string;
  onEquipCharacterForBattle?: (characterId: 'avatar_male' | 'avatar_female') => void;
  onOpenAuth?: () => void;
  onBackToMainMenu: () => void;
}

const STUDIO_NAV_TABS: Array<{
  id: AvatarStudioTab;
  labelTh: string;
  labelEn: string;
  icon: React.ReactNode;
}> = [
  { id: 'character', labelTh: 'ตัวละคร', labelEn: 'Character', icon: <User size={16} /> },
  { id: 'customize', labelTh: 'แต่งตัว 3D', labelEn: 'Customize', icon: <Palette size={16} /> },
  { id: 'wardrobe', labelTh: 'ตู้เสื้อผ้า', labelEn: 'Wardrobe', icon: <Shirt size={16} /> },
  { id: 'shop', labelTh: 'ร้านค้าแฟชั่น', labelEn: 'Shop', icon: <ShoppingBag size={16} /> },
  { id: 'outfits', labelTh: 'ชุดที่บันทึก', labelEn: 'My Outfits', icon: <Bookmark size={16} /> },
];

export const AvatarStudioPage: React.FC<AvatarStudioPageProps> = ({
  playerId = 'local_demo_player',
  playerName = 'Player',
  isGuest = true,
  selectedCharacterId,
  onEquipCharacterForBattle,
  onOpenAuth,
  onBackToMainMenu,
}) => {
  const [activeTab, setActiveTab] = useState<AvatarStudioTab>('customize');
  const [avatarState, setAvatarState] = useState<PlayerAvatar>(() =>
    wardrobeService.load(playerId)
  );
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);

  // Automatically fetch & sync 3D Avatar Studio profile from SQLite server when logged in
  useEffect(() => {
    const localLoaded = wardrobeService.load(playerId);
    setAvatarState(localLoaded);
    if (isGuest) {
      setCloudSynced(false);
      return;
    }
    let cancelled = false;
    fetchOnlineAvatarProfile().then((remote) => {
      if (!cancelled && remote) {
        setAvatarState(remote);
        setCloudSynced(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [playerId, isGuest]);

  const currentBattleCharId: 'avatar_male' | 'avatar_female' =
    avatarState.gender === 'female' ? 'avatar_female' : 'avatar_male';
  const isEquippedForBattle = selectedCharacterId === currentBattleCharId;

  const syncIfAuthenticated = (nextState: PlayerAvatar) => {
    notifyBakedAvatarsUpdated();
    if (!isGuest) {
      pushOnlineAvatarState(nextState).then((remote) => {
        if (remote) {
          setAvatarState(remote);
          setCloudSynced(true);
        }
      });
    }
  };
  const [activeCategory, setActiveCategory] = useState<ClothingCategory>('hair');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    const initial = wardrobeService.load(playerId);
    return initial.equippedItems.hair ?? 'hair_spiky_azure';
  });
  /** Holds an item temporarily being previewed on the 3D mannequin (even if unowned) */
  const [previewItem, setPreviewItem] = useState<AvatarItem | null>(null);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const showToast = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 2800);
  };

  const categoryItems = useMemo(
    () => getItemsByCategory(activeCategory),
    [activeCategory]
  );

  const selectedItem = useMemo(
    () => getAvatarItemById(selectedItemId) ?? previewItem ?? categoryItems[0] ?? null,
    [selectedItemId, previewItem, categoryItems]
  );

  // Merge transient preview item onto equipped items so players can preview before buying!
  const viewerLoadout = useMemo(
    () => buildPreviewLoadout(avatarState.equippedItems, previewItem),
    [avatarState.equippedItems, previewItem]
  );

  const isPreviewingUnowned = Boolean(
    previewItem && !isItemOwned(avatarState, previewItem.itemId)
  );

  const handleSwitchTab = (tab: AvatarStudioTab) => {
    soundManager.playMenuClick();
    setActiveTab(tab);
    setPreviewItem(null);
  };

  const handleSelectBaseAvatar = (base: BaseAvatarDefinition) => {
    soundManager.playPowerUp();
    const updated = wardrobeService.switchBaseAvatar(avatarState, base.avatarId);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    setPreviewItem(null);
    showToast(`เปลี่ยนเป็น "${base.nameTh}" เรียบร้อย!`);
  };

  const handleSelectCategory = (cat: ClothingCategory) => {
    soundManager.playMenuClick();
    setActiveCategory(cat);
    const list = getItemsByCategory(cat);
    if (list.length > 0) {
      setSelectedItemId(list[0].itemId);
      setPreviewItem(null);
    }
  };

  const handleSelectInventoryItem = (item: AvatarItem) => {
    soundManager.playMenuClick();
    setSelectedItemId(item.itemId);
    // Always show live 3D try-on preview immediately on click!
    // If already owned, player can click Equip (or if already equipped, Unequip).
    setPreviewItem(item);
  };

  const handleEquipOwned = (itemId: string) => {
    const res = equipOwnedItem(avatarState, itemId);
    if (res.ok) {
      soundManager.playPowerUp();
      setAvatarState(res.nextState);
      syncIfAuthenticated(res.nextState);
      setPreviewItem(null);
      const item = getAvatarItemById(itemId);
      showToast(`สวมใส่ "${item?.nameTh ?? itemId}" เรียบร้อย!`);
    } else {
      showToast(res.errorTh, 'err');
    }
  };

  const handleUnequipSlot = (slot: EquipmentSlot) => {
    soundManager.playMenuClick();
    const updated = unequipSlot(avatarState, slot);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    if (previewItem?.slot === slot) {
      setPreviewItem(null);
    }
    showToast('ถอดไอเทมออกจากช่องสวมใส่แล้ว');
  };

  const handlePurchaseItem = async (itemId: string) => {
    if (!isGuest) {
      const onlineRes = await purchaseOnlineShopItem(itemId, true);
      if (onlineRes) {
        if (onlineRes.ok) {
          soundManager.playVictory();
          setAvatarState(onlineRes.nextState);
          setCloudSynced(true);
          notifyBakedAvatarsUpdated();
          setSelectedItemId(itemId);
          setPreviewItem(null);
          const item = getAvatarItemById(itemId);
          showToast(`ปลดล็อก "${item?.nameTh ?? itemId}" (ซิงก์บัญชีออนไลน์แล้ว!)`, 'ok');
        } else {
          showToast(onlineRes.errorTh, 'err');
        }
        return;
      }
    }

    const res = purchaseItemWithDemoCoins(avatarState, itemId, true);
    if (res.ok) {
      soundManager.playVictory();
      setAvatarState(res.nextState);
      notifyBakedAvatarsUpdated();
      setSelectedItemId(itemId);
      setPreviewItem(null);
      showToast(res.messageTh, 'ok');
    } else {
      showToast(res.errorTh, 'err');
    }
  };

  const handleRefillCoins = async () => {
    soundManager.playPowerUp();
    if (!isGuest) {
      const remote = await refillOnlineDemoCoins();
      if (remote) {
        setAvatarState(remote);
        setCloudSynced(true);
        showToast('เติมเหรียญทดลอง +2,000 Demo Coins เข้าบัญชีออนไลน์แล้ว!');
        return;
      }
    }
    const updated = grantDemoTestingCoins(avatarState, 2000);
    setAvatarState(updated);
    showToast('เติมเหรียญทดลอง +2,000 Demo Coins สำหรับทดสอบเรียบร้อย!');
  };

  const handleSaveNewOutfit = (name: string) => {
    soundManager.playPowerUp();
    const updated = wardrobeService.saveNewOutfit(avatarState, name);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    setPreviewItem(null);
    showToast(`บันทึกเซ็ตชุด "${name}" ลงในตู้เสื้อผ้าเรียบร้อย!`);
  };

  const handleLoadOutfit = (outfitId: string) => {
    soundManager.playPowerUp();
    const updated = wardrobeService.loadOutfit(avatarState, outfitId);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    setPreviewItem(null);
    const found = updated.savedOutfits.find((o) => o.outfitId === outfitId);
    showToast(`สวมใส่เซ็ตชุด "${found?.name ?? ''}" เรียบร้อย!`);
  };

  const handleRenameOutfit = (outfitId: string, newName: string) => {
    soundManager.playMenuClick();
    const updated = wardrobeService.renameOutfit(avatarState, outfitId, newName);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    showToast(`เปลี่ยนชื่อเซ็ตชุดเป็น "${newName}" แล้ว`);
  };

  const handleDeleteOutfit = (outfitId: string) => {
    soundManager.playMenuClick();
    const updated = wardrobeService.deleteOutfit(avatarState, outfitId);
    setAvatarState(updated);
    syncIfAuthenticated(updated);
    showToast('ลบเซ็ตชุดที่เลือกเรียบร้อยแล้ว');
  };

  return (
    <div className="as-root">
      {/* Top Studio Header Bar */}
      <header className="as-header">
        <div className="as-header-left">
          <button
            type="button"
            className="as-btn as-btn-back"
            onClick={() => {
              soundManager.playMenuClick();
              onBackToMainMenu();
            }}
          >
            <ArrowLeft size={17} /> กลับเมนูหลักเกม (Back to Main Menu)
          </button>

          <div className="as-brand">
            <span className="as-brand-icon">
              <Sparkles size={18} />
            </span>
            <div>
              <h1>
                IRIS BOMBER • <span>AVATAR STUDIO</span>
              </h1>
              <small>สตูดิโอแต่งตัวละคร 3D Chibi & แฟชั่น 10 ช่องสวมใส่ ({playerName})</small>
            </div>
          </div>
        </div>

        {/* Dedicated Avatar Studio Navigation */}
        <nav className="as-nav" aria-label="เมนู Avatar Studio">
          {STUDIO_NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`as-nav-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => handleSwitchTab(tab.id)}
            >
              {tab.icon}
              <span>{tab.labelTh}</span>
            </button>
          ))}
        </nav>

        {/* Account Sync Status + Equip for Battle + Fictional Demo Currency Wallet */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {onEquipCharacterForBattle && (
            <button
              type="button"
              className={`as-btn as-btn-xs ${isEquippedForBattle ? 'as-btn-green' : 'as-btn-gold'}`}
              style={{
                background: isEquippedForBattle
                  ? 'linear-gradient(135deg, #16a34a, #059669)'
                  : 'linear-gradient(135deg, #facc15, #f97316)',
                color: isEquippedForBattle ? '#fff' : '#0f172a',
                fontWeight: 900,
                padding: '7px 12px',
              }}
              onClick={() => {
                soundManager.playPowerUp();
                onEquipCharacterForBattle(currentBattleCharId);
                showToast(
                  `เลือก "${
                    currentBattleCharId === 'avatar_female' ? 'Stella 3D' : 'Orion 3D'
                  }" เป็นตัวละครลงเล่นหลักเรียบร้อย!`
                );
              }}
            >
              {isEquippedForBattle ? (
                <>
                  <Check size={14} /> กำลังใช้ลงเล่น ({currentBattleCharId === 'avatar_female' ? 'Stella 3D' : 'Orion 3D'})
                </>
              ) : (
                <>
                  <Swords size={14} /> เลือกตัวนี้ลงเล่น ({currentBattleCharId === 'avatar_female' ? 'Stella 3D' : 'Orion 3D'})
                </>
              )}
            </button>
          )}

          {isGuest ? (
            onOpenAuth && (
              <button
                type="button"
                className="as-btn as-btn-xs as-btn-cyan"
                onClick={onOpenAuth}
                title="เข้าสู่ระบบเพื่อซิงก์ตู้เสื้อผ้าและชุด 3D เก็บไว้ในฐานข้อมูลเซิร์ฟเวอร์"
              >
                <Cloud size={14} /> โหมด Guest (ล็อกอินซิงก์ออนไลน์)
              </button>
            )
          ) : (
            <span
              className="as-tag-equipped"
              title="เชื่อมต่อและซิงก์ข้อมูลชุด 3D กับฐานข้อมูล SQLite ของบัญชีผู้เล่นแล้ว"
            >
              <Cloud size={13} /> {cloudSynced ? 'ซิงก์บัญชีออนไลน์แล้ว' : 'บัญชีออนไลน์'}
            </span>
          )}

          <div className="as-wallet" title="เหรียญทดลองสำหรับซื้อชุดแฟชั่นใน Avatar Studio (ไม่ใช้เงินจริง)">
            <Coins size={18} color="#facc15" />
            <div>
              <small>เหรียญทดลอง (Demo)</small>
              <b>{avatarState.demoCoins.toLocaleString()}</b>
            </div>
          </div>
        </div>
      </header>

      {/* Status Toast Notification */}
      {toast && (
        <div className={`as-toast ${toast.kind === 'err' ? 'err' : 'ok'}`} role="status">
          {toast.text}
        </div>
      )}

      {/* Main Content Workspace */}
      {activeTab === 'customize' ? (
        /* 3-Column Customization Layout: LEFT (Categories + Inventory) | CENTER (3D Viewer) | RIGHT (Item Details) */
        <main className="as-workspace-three-col">
          <section className="as-left-col">
            <div className="as-col-heading">
              <span>หมวดหมู่ & คลังแฟชั่น</span>
              <small>คลิกเพื่อลองสวมใส่บนหุ่น 3D</small>
            </div>
            <div className="as-left-split">
              <ClothingCategories
                activeCategory={activeCategory}
                onSelectCategory={handleSelectCategory}
              />
              <ClothingInventory
                items={categoryItems}
                ownedItems={avatarState.ownedItems}
                equippedItems={avatarState.equippedItems}
                selectedItemId={selectedItem?.itemId ?? null}
                onSelectItem={handleSelectInventoryItem}
              />
            </div>
          </section>

          <section className="as-center-col">
            <AvatarViewer
              avatarId={avatarState.avatarId}
              equippedItems={viewerLoadout}
              isPreviewingUnowned={isPreviewingUnowned}
              previewItemNameTh={previewItem?.nameTh}
            />
          </section>

          <section className="as-right-col">
            <ClothingDetails
              selectedItem={selectedItem}
              ownedItems={avatarState.ownedItems}
              equippedItems={avatarState.equippedItems}
              demoCoins={avatarState.demoCoins}
              onEquip={handleEquipOwned}
              onUnequipSlot={handleUnequipSlot}
              onPurchase={handlePurchaseItem}
              onSaveOutfitShortcut={() => handleSwitchTab('outfits')}
            />
          </section>
        </main>
      ) : (
        /* 2-Column Layout for Character / Wardrobe / Shop / My Outfits: Live 3D Viewer + Active Subpage */
        <main className="as-workspace-two-col">
          <section className="as-center-col">
            <AvatarViewer
              avatarId={avatarState.avatarId}
              equippedItems={viewerLoadout}
              isPreviewingUnowned={isPreviewingUnowned}
              previewItemNameTh={previewItem?.nameTh}
            />
          </section>

          <section className="as-subpage-col">
            {activeTab === 'character' && (
              <CharacterSelector
                activeAvatarId={avatarState.avatarId}
                onSelectAvatar={handleSelectBaseAvatar}
                onGoToCustomize={() => handleSwitchTab('customize')}
              />
            )}

            {activeTab === 'wardrobe' && (
              <WardrobePanel
                ownedItems={avatarState.ownedItems}
                equippedItems={avatarState.equippedItems}
                onEquipOwned={handleEquipOwned}
                onUnequipSlot={handleUnequipSlot}
                onGoToShop={() => handleSwitchTab('shop')}
              />
            )}

            {activeTab === 'shop' && (
              <ShopPanel
                ownedItems={avatarState.ownedItems}
                equippedItems={avatarState.equippedItems}
                demoCoins={avatarState.demoCoins}
                previewItemId={previewItem?.itemId ?? null}
                onPreviewItem={(item) => {
                  soundManager.playMenuClick();
                  setPreviewItem(item);
                  setSelectedItemId(item.itemId);
                }}
                onPurchaseItem={handlePurchaseItem}
                onEquipOwnedItem={handleEquipOwned}
                onRefillDemoCoins={handleRefillCoins}
              />
            )}

            {activeTab === 'outfits' && (
              <OutfitManager
                savedOutfits={avatarState.savedOutfits}
                onSaveNewOutfit={handleSaveNewOutfit}
                onLoadOutfit={handleLoadOutfit}
                onRenameOutfit={handleRenameOutfit}
                onDeleteOutfit={handleDeleteOutfit}
              />
            )}
          </section>
        </main>
      )}
    </div>
  );
};
