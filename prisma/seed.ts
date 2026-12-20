import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const categories = [
  { slug: "groceries", name: "Groceries" },
  { slug: "electronics", name: "Electronics" },
  { slug: "home", name: "Home & Kitchen" },
  { slug: "clothing", name: "Clothing" },
  { slug: "stationery", name: "Stationery" },
];

type SeedProduct = [sku: string, title: string, category: string, rupees: number, stock: number, description: string];

const shops: {
  email: string;
  owner: string;
  shop: { name: string; description: string; city: string; area: string; latitude: number; longitude: number; pickupNote: string };
  products: SeedProduct[];
}[] = [
  {
    email: "asha@shop.test",
    owner: "Asha Rao",
    shop: {
      name: "Asha General Store",
      description: "Neighbourhood staples, kitchen goods and stationery since 1998.",
      city: "Bengaluru",
      area: "Indiranagar",
      latitude: 12.9719,
      longitude: 77.6412,
      pickupNote: "Pickup 9am–9pm. Free delivery within 3 km.",
    },
    products: [
      ["AGS-RICE-5", "Sona Masoori Rice 5kg", "groceries", 420, 25, "Aged, low-starch everyday rice."],
      ["AGS-OIL-1", "Cold-pressed Groundnut Oil 1L", "groceries", 260, 18, "Wood-pressed in small batches."],
      ["AGS-SPICE", "Masala Spice Box", "home", 650, 4, "Stainless steel box with seven bowls."],
      ["AGS-BOTTLE", "Copper Water Bottle 1L", "home", 799, 1, "Leak-proof, hand finished."],
      ["AGS-NOTE", "Ruled Notebooks (pack of 6)", "stationery", 240, 40, "A5, 180 pages each."],
    ],
  },
  {
    email: "vikram@shop.test",
    owner: "Vikram Shah",
    shop: {
      name: "Vikram Tech & Threads",
      description: "Phone accessories and cotton basics, tested at the counter.",
      city: "Bengaluru",
      area: "Koramangala",
      latitude: 12.9352,
      longitude: 77.6245,
      pickupNote: "Ships next day. Pickup after 11am.",
    },
    products: [
      ["VTT-EARBUD", "Wireless Earbuds", "electronics", 1499, 12, "24-hour battery with charging case."],
      ["VTT-CABLE", "Braided USB-C Cable 2m", "electronics", 299, 60, "60W fast charging."],
      ["VTT-PBANK", "10000mAh Power Bank", "electronics", 1199, 3, "Dual output, pocket sized."],
      ["VTT-KURTA", "Cotton Kurta", "clothing", 899, 15, "Breathable handloom cotton."],
      ["VTT-SOCKS", "Cotton Socks (3 pairs)", "clothing", 199, 0, "Ankle length."],
    ],
  },
];

async function placeholder(sku: string, title: string, index: number) {
  const hue = (index * 37) % 360;
  const safe = title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="hsl(${hue} 60% 88%)"/><circle cx="200" cy="125" r="60" fill="hsl(${hue} 55% 60%)"/><text x="200" y="240" font-family="sans-serif" font-size="18" text-anchor="middle" fill="hsl(${hue} 45% 22%)">${safe}</text></svg>`;
  await writeFile(path.join("public", "seed", `${sku}.svg`), svg);
  return `/seed/${sku}.svg`;
}

async function upsertUser(email: string, name: string, role: Role, passwordHash: string) {
  return prisma.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash } });
}

function password(name: string, minLength: number) {
  const value = process.env[name];
  if (!value) return null;
  if (value.length < minLength || value.length > 72) {
    throw new Error(`${name} must be ${minLength} to 72 characters`);
  }
  return bcrypt.hash(value, 10);
}

/** Creates the admin once. Never changes an existing account. */
async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const hash = await password("SEED_ADMIN_PASSWORD", 12);
  if (!email || !hash) return console.log("No admin created (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD).");
  const user = await upsertUser(email, "Admin", "ADMIN", hash);
  if (user.role !== "ADMIN") console.warn("SEED_ADMIN_EMAIL belongs to a non-admin account; it was not changed.");
}

/** Sample shops, only when a password for them is supplied. */
async function seedDemo() {
  const hash = await password("SEED_DEMO_PASSWORD", 8);
  if (!hash) return console.log("No demo data (set SEED_DEMO_PASSWORD to add it).");
  await mkdir(path.join("public", "seed"), { recursive: true });
  await upsertUser("buyer@market.test", "Demo Buyer", "BUYER", hash);

  let index = 0;
  for (const entry of shops) {
    const owner = await upsertUser(entry.email, entry.owner, "VENDOR", hash);
    const shop = await prisma.shop.upsert({
      where: { ownerId: owner.id },
      update: {},
      create: { ...entry.shop, ownerId: owner.id, status: "ACTIVE" },
    });
    for (const [sku, title, category, rupees, stock, description] of entry.products) {
      const imageUrl = await placeholder(sku, title, index++);
      await prisma.product.upsert({
        where: { shopId_sku: { shopId: shop.id, sku } },
        update: {},
        create: {
          sku,
          title,
          description,
          stock,
          imageUrl,
          priceMinor: rupees * 100,
          shop: { connect: { id: shop.id } },
          category: { connect: { slug: category } },
        },
      });
    }
  }
  console.log(`Seeded ${shops.length} demo shops and ${index} products.`);
}

/** Safe to run on every deployment: categories are required, the rest is opt-in. */
async function main() {
  for (const category of categories) {
    await prisma.category.upsert({ where: { slug: category.slug }, update: {}, create: category });
  }
  await seedAdmin();
  await seedDemo();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
