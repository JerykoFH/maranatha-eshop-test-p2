import { describe, test, expect, mock } from "bun:test";
import type { Env } from "../../src/env";

mock.module("@aws-sdk/client-s3", () => ({
  S3Client: class S3Client {},
}));

mock.module("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: async (_client: unknown, opts: { Key: string }) => ({
    url: "https://s3.example.com/bucket",
    fields: { key: opts.Key },
  }),
}));

const { createS3Presigner } = await import("../../src/lib/s3");

const dummyEnv: Env = {
  adminPassword: "pw",
  adminSessionSecret: "sec",
  shippingFlatFee: 10000,
  bankName: "BCA",
  bankAccountNumber: "123",
  bankAccountHolder: "Toko",
  s3Bucket: "my-bucket",
  s3Region: "ap-southeast-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "https://cdn.example.com",
  awsAccessKeyId: "key",
  awsSecretAccessKey: "secret",
};

describe("createS3Presigner", () => {
  test("menolak content-type bukan gambar dengan INVALID_CONTENT_TYPE", async () => {
    const presigner = createS3Presigner(dummyEnv);
    await expect(
      presigner.createPresignedUpload({
        filename: "doc.pdf",
        contentType: "application/pdf",
      })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
  });

  test("menghasilkan key berbentuk products/<uuid>-<nama> dan publicUrl valid", async () => {
    const presigner = createS3Presigner(dummyEnv);
    const result = await presigner.createPresignedUpload({
      filename: "sepatu.png",
      contentType: "image/png",
    });

    const uuidPrefix = /^products\/[0-9a-f-]{36}-sepatu\.png$/;
    expect(result.fields.key).toMatch(uuidPrefix);
    expect(result.publicUrl).toBe(`${dummyEnv.s3PublicBaseUrl}/${result.fields.key}`);
    expect(result.uploadUrl).toBe("https://s3.example.com/bucket");
  });
});
