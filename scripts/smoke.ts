// End-to-end check over HTTP. Needs a running server, a seeded database and PAYMENT_MODE=mock.
// Signs in with the SEED_* accounts from .env. It places one order and creates one product (deleted afterwards), so use a dev database.
import assert from "node:assert/strict";

const BASE = process.env.APP_URL || "http://localhost:3000";

function client() {
  const jar = new Map<string, string>();
  return async function call(path: string, method = "GET", payload?: unknown, headers: Record<string, string> = {}) {
    const isForm = payload instanceof FormData;
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(payload !== undefined && !isForm && { "content-type": "application/json" }),
        ...headers,
      },
      body: payload === undefined ? undefined : isForm ? payload : JSON.stringify(payload),
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const at = pair.indexOf("=");
      const value = pair.slice(at + 1);
      if (value) jar.set(pair.slice(0, at), value);
      else jar.delete(pair.slice(0, at));
    }
    const text = await res.text();
    const json = res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : null;
    return { status: res.status, json, text, cookies: res.headers.getSetCookie() };
  };
}

const password = process.env.SEED_DEMO_PASSWORD!;
const adminEmail = process.env.SEED_ADMIN_EMAIL!;
const adminPassword = process.env.SEED_ADMIN_PASSWORD!;
let step = "";
const check = (name: string) => {
  step = name;
  console.log(`- ${name}`);
};

async function main() {
  const guest = client();
  const buyer = client();
  const asha = client();
  const vikram = client();
  const admin = client();

  check("public pages render");
  const home = await guest("/?q=rice");
  assert.equal(home.status, 200);
  assert.match(home.text, /Sona Masoori Rice/);
  for (const path of ["/", "/cart", "/login", "/register", "/vendor/register"]) {
    assert.equal((await guest(path)).status, 200, path);
  }

  check("protected routes reject anonymous users");
  assert.equal((await guest("/api/vendor/products")).status, 401);
  assert.equal((await guest("/vendor")).status, 307);
  assert.equal((await guest("/admin")).status, 307);

  check("vendor sign-in sets an HttpOnly session cookie");
  const login = await asha("/api/auth/login", "POST", { email: "asha@shop.test", password });
  assert.equal(login.status, 200, login.text);
  assert.ok(login.cookies.some((c) => c.includes("session-token") && /httponly/i.test(c)));
  assert.equal((await vikram("/api/auth/login", "POST", { email: "vikram@shop.test", password })).status, 200);
  assert.equal((await client()("/api/auth/login", "POST", { email: "asha@shop.test", password: "nope" })).status, 401);
  const products = (await asha("/api/vendor/products")).json as { id: string; sku: string; categoryId: string }[];
  const rice = products.find((p) => p.sku === "AGS-RICE-5")!;

  check("a vendor cannot touch another vendor's product");
  assert.equal((await vikram(`/api/vendor/products/${rice.id}`, "PATCH", { title: "Hijacked" })).status, 404);
  assert.equal((await vikram(`/api/vendor/products/${rice.id}`, "DELETE")).status, 404);
  assert.equal((await vikram(`/api/vendor/products/${rice.id}/stock`, "POST", { delta: 1 })).status, 404);

  check("cross-origin mutations are blocked");
  const csrf = await asha(`/api/vendor/products/${rice.id}/stock`, "POST", { delta: 1 }, { origin: "https://evil.example" });
  assert.equal(csrf.status, 403);

  check("product create, partial update, stock adjust, delete");
  const sku = `SMOKE-${Date.now()}`;
  const created = await asha("/api/vendor/products", "POST", {
    title: "Smoke item", sku, price: "99.50", stock: "2", categoryId: rice.categoryId,
  });
  assert.equal(created.status, 200, created.text);
  const id = created.json.id as string;
  assert.equal((await asha(`/api/vendor/products/${id}`, "PATCH", { isActive: false })).status, 200);
  assert.equal((await asha(`/api/vendor/products/${id}/stock`, "POST", { delta: 1 })).json.stock, 3);
  assert.equal((await asha(`/api/vendor/products/${id}/stock`, "POST", { delta: -10 })).status, 409);
  assert.equal((await asha(`/api/vendor/products/${id}`, "DELETE")).status, 200);

  check("image upload is validated and served");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const form = new FormData();
  form.set("file", new File([png], "a.png", { type: "image/png" }));
  const uploaded = await asha("/api/vendor/upload", "POST", form);
  assert.equal(uploaded.status, 200, uploaded.text);
  assert.equal((await guest(uploaded.json.url)).status, 200);
  const bad = new FormData();
  bad.set("file", new File(["<svg/>"], "a.png", { type: "image/png" }));
  assert.equal((await asha("/api/vendor/upload", "POST", bad)).status, 400);

  check("CSV import rejects bad rows");
  const csv = new FormData();
  csv.set("file", new File(["sku,title,description,price,stock,category,active\nX-1,Thing,,10,,groceries,true"], "a.csv"));
  const imported = await asha("/api/vendor/products/import", "POST", csv);
  assert.equal(imported.status, 400, imported.text);
  assert.match((await asha("/api/vendor/products/template")).text, /^sku,title/);

  check("guest cart validates stock and merges on sign-in");
  assert.equal((await guest("/api/cart", "POST", { productId: rice.id, quantity: 9999 })).status, 400);
  assert.equal((await guest("/api/cart", "POST", { productId: rice.id, quantity: 999 })).status, 409);
  assert.equal((await guest("/api/cart", "POST", { productId: rice.id, quantity: 1 })).status, 200);
  assert.equal((await guest("/api/auth/login", "POST", { email: "buyer@market.test", password })).status, 200);
  assert.equal((await buyer("/api/auth/login", "POST", { email: "buyer@market.test", password })).status, 200);
  const cart = (await buyer("/api/cart")).json as { lines: { productId: string }[] };
  assert.ok(cart.lines.some((l) => l.productId === rice.id), "guest item was merged");

  check("buyer cannot use vendor or admin APIs");
  assert.equal((await buyer("/api/vendor/products")).status, 403);
  assert.equal((await buyer("/api/admin/shops/x", "PATCH", { status: "ACTIVE" })).status, 403);

  check("checkout, mock payment, order history");
  assert.equal((await buyer("/checkout")).status, 200);
  const checkout = await buyer("/api/checkout", "POST", { contactName: "Demo", phone: "9999999999", address: "1 Main Rd" });
  assert.equal(checkout.status, 200, checkout.text);
  const orderId = (checkout.json.url as string).split("/").pop()!;
  assert.equal((await buyer(`/checkout/mock/${orderId}`)).status, 200);
  assert.equal((await asha("/api/payments/mock", "POST", { orderId })).status, 404);
  assert.equal((await buyer("/api/payments/mock", "POST", { orderId })).json.result, "paid");
  for (const path of ["/orders", `/orders/${orderId}`]) {
    const page = await buyer(path);
    assert.equal(page.status, 200);
    assert.match(page.text, /PAID/);
  }

  check("vendor fulfils; other vendor cannot");
  const queue = (await asha("/api/vendor/orders")).json as { id: string; orderId: string }[];
  const part = queue.find((v) => v.orderId === orderId)!;
  assert.equal((await vikram(`/api/vendor/orders/${part.id}`, "PATCH", { status: "PACKED" })).status, 404);
  assert.equal((await asha(`/api/vendor/orders/${part.id}`, "PATCH", { status: "SHIPPED" })).status, 409);
  assert.equal((await asha(`/api/vendor/orders/${part.id}`, "PATCH", { status: "PACKED" })).status, 200);
  assert.equal((await asha(`/api/vendor/orders/${part.id}`, "PATCH", { status: "SHIPPED" })).status, 200);
  for (const path of ["/vendor", "/vendor/products", "/vendor/products/new", `/vendor/products/${rice.id}`, "/vendor/orders"]) {
    assert.equal((await asha(path)).status, 200, path);
  }

  check("admin page");
  assert.equal((await admin("/api/auth/login", "POST", { email: adminEmail, password: adminPassword })).status, 200);
  assert.match((await admin("/admin")).text, /Asha General Store/);

  console.log("Smoke test passed.");
}

main().catch((error) => {
  console.error(`Failed at: ${step}`);
  console.error(error);
  process.exit(1);
});
