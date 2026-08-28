// ============================================================================
// Trilingual i18n — Czech, English, Chinese.
// ============================================================================

import type { Locale } from "./domain.ts";

type Dict = Record<string, string>;

const en: Dict = {
  "menu.title": "Menu",
  "menu.empty": "No items available right now.",
  "menu.addToCart": "Add to cart",
  "menu.featured": "Chef's pick",
  "cart.title": "Your order",
  "cart.empty": "Your cart is empty — the kitchen is waiting.",
  "cart.checkout": "Place order",
  "cart.total": "Total",
  "cart.tax": "Tax",
  "game.level": "Level",
  "game.xp": "XP",
  "game.streak": "Streak",
  "game.achievement": "Achievement unlocked!",
  "admin.title": "Command center",
  "admin.menu": "Menu",
  "admin.orders": "Orders",
  "admin.analytics": "Analytics",
  "admin.customizer": "Customizer",
  "customizer.hint": "Drag to reorder. Click to edit. Toggle to publish.",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.back": "Back",
};

const cs: Dict = {
  "menu.title": "Menu",
  "menu.empty": "Momentálně žádné položky.",
  "menu.addToCart": "Do košíku",
  "menu.featured": "Dům doporučuje",
  "cart.title": "Vaše objednávka",
  "cart.empty": "Košík je prázdný — kuchyně čeká.",
  "cart.checkout": "Objednat",
  "cart.total": "Celkem",
  "cart.tax": "DPH",
  "game.level": "Úroveň",
  "game.xp": "XP",
  "game.streak": "Série",
  "game.achievement": "Odemknutý úspěch!",
  "admin.title": "Velitelské centrum",
  "admin.menu": "Menu",
  "admin.orders": "Objednávky",
  "admin.analytics": "Analytika",
  "admin.customizer": "Přizpůsobení",
  "customizer.hint": "Táhněte pro přeskupení. Klikněte pro úpravu. Přepněte pro zveřejnění.",
  "common.save": "Uložit",
  "common.cancel": "Zrušit",
  "common.back": "Zpět",
};

const zh: Dict = {
  "menu.title": "菜单",
  "menu.empty": "暂时没有可用的菜品。",
  "menu.addToCart": "加入购物车",
  "menu.featured": "主厨推荐",
  "cart.title": "您的订单",
  "cart.empty": "购物车是空的——厨房在等您。",
  "cart.checkout": "下单",
  "cart.total": "总计",
  "cart.tax": "税",
  "game.level": "等级",
  "game.xp": "经验",
  "game.streak": "连续",
  "game.achievement": "解锁成就！",
  "admin.title": "指挥中心",
  "admin.menu": "菜单",
  "admin.orders": "订单",
  "admin.analytics": "分析",
  "admin.customizer": "定制器",
  "customizer.hint": "拖动排序。点击编辑。切换发布。",
  "common.save": "保存",
  "common.cancel": "取消",
  "common.back": "返回",
};

const DICTS: Record<Locale, Dict> = { en, cs, zh };

export function t(locale: Locale, key: string, fallback?: string): string {
  return DICTS[locale][key] ?? DICTS.en[key] ?? fallback ?? key;
}

export function formatMoney(locale: Locale, amountCzk: number): string {
  if (locale === "cs") return `${amountCzk} Kč`;
  if (locale === "zh") return `¥${(amountCzk * 0.3).toFixed(0)}`;
  return `€${(amountCzk * 0.04).toFixed(2)}`;
}
