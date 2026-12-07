import { test, expect } from "@playwright/test";

test.describe("Maranatha E-Shop E2E", () => {
  test("home dan halaman produk menampilkan kartu produk (SSR)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Maranatha", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Produk Terbaru" })).toBeVisible();
    await expect(page.locator("a[href^='/products/']").first()).toBeVisible();

    await page.goto("/products");
    await expect(page.locator("a[href^='/products/']").first()).toBeVisible();
  });

  test("tambah ke cart -> badge bertambah -> qty tersimpan setelah reload", async ({ page }) => {
    await page.goto("/products");
    await page.locator("a[href^='/products/']").first().click();
    await expect(page).toHaveURL(/\/products\/\d+/);
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: /tambah ke cart/i }).click();
    const badge = page.getByTestId("cart-badge");
    await expect(badge).toHaveText("1");

    await page.reload();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");
  });

  test("checkout order -> redirect ke /order/:code -> status pending + instruksi transfer, lalu admin approve -> paid", async ({
    page,
  }) => {
    await page.goto("/products");
    await page.locator("a[href^='/products/']").first().click();
    await expect(page).toHaveURL(/\/products\/\d+/);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /tambah ke cart/i }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");

    await page.goto("/checkout");
    await page.locator("#name").fill("Budi Playwright");
    await page.locator("#email").fill("budi.pw@example.com");
    await page.locator("#phone").fill("081234567890");
    await page.locator("#address").fill("Jl. Surya Sumantri No. 65, Bandung");
    await page.getByRole("button", { name: /buat order|checkout|pesan/i }).click();

    await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}/);
    const orderUrl = page.url();
    const orderCode = orderUrl.split("/").pop()!;
    await expect(page.getByText("Menunggu Pembayaran")).toBeVisible();
    await expect(page.getByText("Instruksi Pembayaran")).toBeVisible();

    // Login admin & approve order
    await page.goto("/admin");
    await page.locator("#password").fill(process.env.ADMIN_PASSWORD ?? "admin123");
    await page.getByRole("button", { name: "Masuk" }).click();

    await expect(page.getByText(orderCode)).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).first().click();
    await expect(page.getByText(orderCode)).toBeHidden();

    await page.goto(orderUrl);
    await expect(page.getByText("Sudah Dibayar")).toBeVisible();
  });

  test("register member -> login -> logout", async ({ page }) => {
    const uniqueEmail = `member-${Date.now()}@example.com`;

    await page.goto("/register");
    await page.waitForLoadState("networkidle");
    await page.locator("#name").fill("Member E2E");
    await page.locator("#email").fill(uniqueEmail);
    await page.locator("#password").fill("password123");
    await page.getByRole("button", { name: /daftar|register/i }).click();

    await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();

    await page.goto("/login");
    await page.locator("#email").fill(uniqueEmail);
    await page.locator("#password").fill("password123");
    await page.getByRole("button", { name: /login|masuk/i }).click();

    await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
  });
});
