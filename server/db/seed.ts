// ============================================================================
// Seed the database with sample menu data.
// Run with: pnpm db:seed
// ============================================================================

import { getDb, closeDb } from "../utils/db.ts";

const now = Date.now();

const categories = [
  { id: "cat-dimsum", name: "dim-sum", displayName: "Dim Sum", displayNameLocal: "Dim Sum", sortOrder: 1, isActive: 1 },
  { id: "cat-dumplings", name: "dumplings", displayName: "Dumplings", displayNameLocal: "Knedlíčky", sortOrder: 2, isActive: 1 },
  { id: "cat-noodles", name: "noodles", displayName: "Noodles", displayNameLocal: "Nudle", sortOrder: 3, isActive: 1 },
  { id: "cat-buns", name: "buns", displayName: "Buns", displayNameLocal: "Baotsy", sortOrder: 4, isActive: 1 },
  { id: "cat-sides", name: "sides", displayName: "Sides", displayNameLocal: "Přílohy", sortOrder: 5, isActive: 1 },
  { id: "cat-drinks", name: "drinks", displayName: "Drinks", displayNameLocal: "Nápoje", sortOrder: 6, isActive: 1 },
];

const items = [
  // Dim Sum
  { id: "item-1", name: "Har Gow", description: "Classic shrimp dumpling, translucent wrapper", price: 120, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 1, signatureEmoji: "🦐", nameLocal: "Krevety", isFeatured: 1, dietaryTags: JSON.stringify(["contains-seafood"]) },
  { id: "item-2", name: "Siu Mai", description: "Open-topped pork & shrimp dumpling", price: 110, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 2, signatureEmoji: "🐖", nameLocal: "Vepřové", dietaryTags: JSON.stringify(["contains-pork"]) },
  { id: "item-3", name: "Char Siu Bao", description: "BBQ pork steamed bun", price: 95, categoryId: "cat-dimsum", isAvailable: 1, sortOrder: 3, signatureEmoji: "🐖", nameLocal: "BBQ vepřové", dietaryTags: JSON.stringify(["contains-pork"]) },
  // Dumplings
  { id: "item-4", name: "Pork Dumplings", description: "Pan-fried pork dumplings, 6 pieces", price: 140, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 1, signatureEmoji: "🥟", nameLocal: "Vepřové knedlíčky", isFeatured: 1, dietaryTags: JSON.stringify(["contains-pork"]) },
  { id: "item-5", name: "Veggie Dumplings", description: "Mushroom & cabbage dumplings, 6 pieces", price: 120, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 2, signatureEmoji: "🥬", nameLocal: "Zeleninové", dietaryTags: JSON.stringify(["vegetarian"]) },
  { id: "item-6", name: "Chicken Dumplings", description: "Ginger chicken dumplings, 6 pieces", price: 130, categoryId: "cat-dumplings", isAvailable: 1, sortOrder: 3, signatureEmoji: "🐔", nameLocal: "Kuřecí", dietaryTags: JSON.stringify(["contains-chicken"]) },
  // Noodles
  { id: "item-7", name: "Beef Noodle Soup", description: "Rich broth, braised beef, hand-pulled noodles", price: 180, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 1, signatureEmoji: "🐂", nameLocal: "Hovězí nudle", isFeatured: 1, dietaryTags: JSON.stringify(["contains-beef"]) },
  { id: "item-8", name: "Dan Dan Noodles", description: "Spicy Sichuan sesame noodles with pork", price: 150, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 2, signatureEmoji: "🌶️", nameLocal: "Pálivé nudle", dietaryTags: JSON.stringify(["contains-pork"]) },
  { id: "item-9", name: "Vegetable Lo Mein", description: "Stir-fried egg noodles with seasonal vegetables", price: 130, categoryId: "cat-noodles", isAvailable: 1, sortOrder: 3, signatureEmoji: "🥬", nameLocal: "Zeleninové nudle", dietaryTags: JSON.stringify(["vegetarian"]) },
  // Buns
  { id: "item-10", name: "Gua Bao", description: "Taiwanese braised pork belly bun", price: 120, categoryId: "cat-buns", isAvailable: 1, sortOrder: 1, signatureEmoji: "🐖", nameLocal: "Tchaj-wan", dietaryTags: JSON.stringify(["contains-pork"]) },
  { id: "item-11", name: "Chicken Bao", description: "Steamed bun with hoisin chicken", price: 110, categoryId: "cat-buns", isAvailable: 1, sortOrder: 2, signatureEmoji: "🐔", nameLocal: "Kuřecí bao", dietaryTags: JSON.stringify(["contains-chicken"]) },
  // Sides
  { id: "item-12", name: "Spring Rolls", description: "Crispy vegetable spring rolls, 4 pieces", price: 80, categoryId: "cat-sides", isAvailable: 1, sortOrder: 1, signatureEmoji: "🥢", nameLocal: "Jarní rolky", dietaryTags: JSON.stringify(["vegetarian"]) },
  { id: "item-13", name: "Edamame", description: "Steamed soybeans with sea salt", price: 60, categoryId: "cat-sides", isAvailable: 1, sortOrder: 2, signatureEmoji: "🫛", nameLocal: "Edamame", dietaryTags: JSON.stringify(["vegan", "gluten-free"]) },
  { id: "item-14", name: "Kimchi", description: "Fermented Korean cabbage, spicy", price: 50, categoryId: "cat-sides", isAvailable: 1, sortOrder: 3, signatureEmoji: "🥬", nameLocal: "Kimchi", dietaryTags: JSON.stringify(["vegan", "gluten-free"]) },
  // Drinks
  { id: "item-15", name: "Jasmine Tea", description: "Hot jasmine green tea", price: 45, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 1, signatureEmoji: "🍵", nameLocal: "Jasmínový čaj", dietaryTags: JSON.stringify(["vegan", "gluten-free"]) },
  { id: "item-16", name: "Thai Iced Tea", description: "Sweet Thai tea with condensed milk", price: 65, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 2, signatureEmoji: "🧋", nameLocal: "Thajský ledový čaj", dietaryTags: JSON.stringify(["vegetarian"]) },
  { id: "item-17", name: "Bubble Tea", description: "Classic milk tea with tapioca pearls", price: 75, categoryId: "cat-drinks", isAvailable: 1, sortOrder: 3, signatureEmoji: "🧋", nameLocal: "Bubble tea", dietaryTags: JSON.stringify(["vegetarian"]) },
];

const db = getDb();

// Clear existing data
db.exec("DELETE FROM menu_items; DELETE FROM categories;");

// Insert categories
const catStmt = db.prepare(
  "INSERT INTO categories (id, name, displayName, displayNameLocal, sortOrder, isActive) VALUES (@id, @name, @displayName, @displayNameLocal, @sortOrder, @isActive)"
);
for (const c of categories) catStmt.run(c);

// Insert items
const itemStmt = db.prepare(
  `INSERT INTO menu_items (id, name, description, price, categoryId, isAvailable, sortOrder, signatureEmoji, nameLocal, isFeatured, dietaryTags, createdAt, updatedAt)
   VALUES (@id, @name, @description, @price, @categoryId, @isAvailable, @sortOrder, @signatureEmoji, @nameLocal, @isFeatured, @dietaryTags, @createdAt, @updatedAt)`
);
for (const it of items) itemStmt.run({ ...it, createdAt: now, updatedAt: now });

closeDb();
console.log(`✓ Seeded ${categories.length} categories and ${items.length} menu items`);
