import { Hono } from "hono";
import type { AppDeps } from "./routes/products";
import { productRoutes } from "./routes/products";
import { adminAuthRoutes } from "./routes/admin-auth";
import { memberAuthRoutes } from "./routes/member-auth";
import { orderRoutes } from "./routes/orders";
import { adminOrderRoutes } from "./routes/admin-orders";
import { adminProductRoutes } from "./routes/admin-products";
import type { UploadPresigner } from "./lib/s3";
import { requireAdmin } from "./lib/auth";

export function buildApp(deps: AppDeps & { uploads?: UploadPresigner }): Hono {
  const app = new Hono();

  app.get("/health", (c) => c.json({ ok: true }));
  app.route("/api", productRoutes(deps));
  app.route("/api", memberAuthRoutes(deps));
  app.route("/api", orderRoutes(deps));

  // login/logout/me dilindungi middleware, tapi /api/admin/login harus tetap terbuka:
  // middleware dipasang di app utama, sedangkan login/logout/me didaftarkan SEBELUM middleware dijalankan
  app.route("/api", adminAuthRoutes(deps));

  app.use("/api/admin/*", requireAdmin(deps.env));
  app.route("/api", adminOrderRoutes(deps));
  const uploads: UploadPresigner = deps.uploads ?? {
    async createPresignedUpload(input) {
      const { createS3Presigner } = await import("./lib/s3");
      return createS3Presigner(deps.env).createPresignedUpload(input);
    },
  };
  app.route("/api", adminProductRoutes({ ...deps, uploads }));

  return app;
}
