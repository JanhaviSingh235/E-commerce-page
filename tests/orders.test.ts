// Runs against the database in DATABASE_URL and removes what it creates.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { prisma } from "../src/lib/db";
import { advanceVendorOrder, confirmPayment, createOrder } from "../src/lib/orders";

const tag = `test-${randomUUID().slice(0, 8)}`;
const contact = { contactName: "T", phone: "9999999999", address: "Test street" };
let categoryId: string;
let buyers: string[] = [];
let shops: string[] = [];

async function product(stock: number, shop = 0) {
  return prisma.product.create({
    data: { shopId: shops[shop], categoryId, title: "Widget", sku: randomUUID(), priceMinor: 10000, stock },
  });
}
const stockOf = async (id: string) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;
const statusOf = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).status;

before(async () => {
  process.env.PAYMENT_MODE = "mock";
  categoryId = (await prisma.category.create({ data: { slug: tag, name: tag } })).id;
  for (let i = 0; i < 8; i++) {
    const user = await prisma.user.create({ data: { email: `${tag}-b${i}@x.test`, name: "B", passwordHash: "x" } });
    buyers.push(user.id);
  }
  for (let i = 0; i < 2; i++) {
    const user = await prisma.user.create({
      data: {
        email: `${tag}-v${i}@x.test`,
        name: "V",
        passwordHash: "x",
        role: "VENDOR",
        shop: { create: { name: tag, description: "d", city: "c", area: "a", status: "ACTIVE" } },
      },
      include: { shop: true },
    });
    shops.push(user.shop!.id);
  }
});

after(async () => {
  await prisma.order.deleteMany({ where: { buyerId: { in: buyers } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
  await prisma.category.delete({ where: { id: categoryId } });
  buyers = [];
  shops = [];
  await prisma.$disconnect();
});

describe("stock safety", () => {
  it("sells the last unit exactly once when many buyers pay together", async () => {
    const last = await product(1);
    const orders = await Promise.all(buyers.map((b) => createOrder(b, [{ productId: last.id, quantity: 1 }], contact)));
    const results = await Promise.all(orders.map((o) => confirmPayment(o.id)));

    assert.equal(results.filter((r) => r === "paid").length, 1);
    assert.equal(results.filter((r) => r === "out-of-stock").length, buyers.length - 1);
    assert.equal(await stockOf(last.id), 0);
    const statuses = await Promise.all(orders.map((o) => statusOf(o.id)));
    assert.equal(statuses.filter((s) => s === "CANCELLED").length, buyers.length - 1);
  });

  it("decrements once when the same payment is delivered repeatedly", async () => {
    const item = await product(10);
    const order = await createOrder(buyers[0], [{ productId: item.id, quantity: 3 }], contact);
    const results = await Promise.all(Array.from({ length: 5 }, () => confirmPayment(order.id)));
    assert.equal(results.filter((r) => r === "paid").length, 1);
    assert.equal(await stockOf(item.id), 7);
  });

  it("takes no stock at all if any line is short", async () => {
    const plenty = await product(5);
    const scarce = await product(1);
    const lines = [{ productId: plenty.id, quantity: 2 }, { productId: scarce.id, quantity: 1 }];
    const order = await createOrder(buyers[0], lines, contact);
    await prisma.product.update({ where: { id: scarce.id }, data: { stock: 0 } });

    assert.equal(await confirmPayment(order.id), "out-of-stock");
    assert.equal(await stockOf(plenty.id), 5);
    assert.equal(await statusOf(order.id), "CANCELLED");
  });

  it("rejects ordering more than is in stock", async () => {
    const item = await product(2);
    await assert.rejects(createOrder(buyers[0], [{ productId: item.id, quantity: 3 }], contact), /Not enough stock/);
  });

  it("is enforced by the database too", async () => {
    const item = await product(0);
    await assert.rejects(prisma.product.update({ where: { id: item.id }, data: { stock: -1 } }));
  });
});

describe("fulfilment", () => {
  it("splits by shop and fulfils the order only after every shop ships", async () => {
    const a = await product(3, 0);
    const b = await product(3, 1);
    const order = await createOrder(buyers[0], [{ productId: a.id, quantity: 1 }, { productId: b.id, quantity: 2 }], contact);
    await confirmPayment(order.id);
    const parts = await prisma.vendorOrder.findMany({ where: { orderId: order.id } });
    assert.equal(parts.length, 2);
    assert.equal(order.totalMinor, 30000);

    // A shop cannot touch another shop's part.
    const other = parts[0].shopId === shops[0] ? shops[1] : shops[0];
    await assert.rejects(advanceVendorOrder(other, parts[0].id, "PACKED"), /not found/);

    await Promise.all(parts.map((p) => advanceVendorOrder(p.shopId, p.id, "PACKED")));
    await advanceVendorOrder(parts[0].shopId, parts[0].id, "SHIPPED");
    assert.equal(await statusOf(order.id), "PAID");
    await advanceVendorOrder(parts[1].shopId, parts[1].id, "SHIPPED");
    assert.equal(await statusOf(order.id), "FULFILLED");
  });
});
