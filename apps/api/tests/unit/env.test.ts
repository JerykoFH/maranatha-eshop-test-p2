import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { envFromProcess } from "../../src/env";

const REQUIRED_ENV: Record<string, string> = {
  ADMIN_PASSWORD: "secret-password",
  ADMIN_SESSION_SECRET: "session-secret",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "Maranatha Shop",
  S3_BUCKET: "eshop-bucket",
  S3_PUBLIC_BASE_URL: "https://cdn.example.com",
  S3_ACCESS_KEY_ID: "minioadmin",
  S3_SECRET_ACCESS_KEY: "minioadmin",
};

describe("envFromProcess", () => {
  let savedEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    savedEnv = { ...process.env };
    for (const [k, v] of Object.entries(REQUIRED_ENV)) {
      process.env[k] = v;
    }
    delete process.env.SHIPPING_FLAT_FEE;
    delete process.env.S3_REGION;
    delete process.env.S3_ENDPOINT;
  });

  afterEach(() => {
    process.env = savedEnv;
  });

  test("mengembalikan objek Env valid jika semua env lengkap", () => {
    const env = envFromProcess();
    expect(env).toEqual({
      adminPassword: "secret-password",
      adminSessionSecret: "session-secret",
      shippingFlatFee: 0,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "Maranatha Shop",
      s3Bucket: "eshop-bucket",
      s3Region: "us-east-1",
      s3Endpoint: undefined,
      s3PublicBaseUrl: "https://cdn.example.com",
      awsAccessKeyId: "minioadmin",
      awsSecretAccessKey: "minioadmin",
    });
  });

  test("melempar error env <KEY> is required jika ada env wajib yang hilang", () => {
    delete process.env.S3_BUCKET;
    expect(() => envFromProcess()).toThrow("env S3_BUCKET is required");
  });
});
