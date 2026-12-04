import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { photoProblem, photoUrl } from "@/modules/photo/config/photo.config";
import {
  createUploadTicket,
  publicIdOf,
  signParams,
  verifyUpload,
} from "@/modules/photo/server/cloudinary";

describe("choosing a file", () => {
  it("accepts JPG, PNG and WebP up to 5 MB", () => {
    expect(
      photoProblem({ type: "image/webp", size: 5 * 1024 * 1024 })
    ).toBeNull();
    expect(photoProblem({ type: "image/gif", size: 10 })).toMatch(/JPG/);
    expect(
      photoProblem({ type: "image/png", size: 5 * 1024 * 1024 + 1 })
    ).toMatch(/5 MB/);
  });
});

describe("upload signatures", () => {
  beforeEach(() => vi.stubEnv("IMAGES", "fake"));
  afterEach(() => vi.unstubAllEnvs());

  it("matches Cloudinary's documented example", () => {
    expect(
      signParams({ timestamp: "1315060510", public_id: "sample_image" }, "abcd")
    ).toBe("b4ad47fb4e25c7bf5f92a20089f9db59bc302313");
  });

  const proof = (publicId: string, version = 7) => ({
    publicId,
    version,
    signature: signParams(
      { public_id: publicId, version: String(version) },
      "fake-secret"
    ),
  });

  it("builds the address of a proven upload itself", () => {
    const ticket = createUploadTicket("user1", "job");
    expect(ticket.publicId).toMatch(/^microjob\/dev\/user1\/job-[\w-]+$/);
    const url = verifyUpload("user1", proof(ticket.publicId), "job");
    expect(url).toBe(
      `https://res.cloudinary.com/fake-cloud/image/upload/v7/${ticket.publicId}`
    );
    expect(publicIdOf(url!)).toBe(ticket.publicId);
  });

  it("refuses forged, borrowed and misplaced uploads", () => {
    const { publicId } = createUploadTicket("user1", "job");
    const good = proof(publicId);
    expect(
      verifyUpload("user1", { ...good, signature: "0".repeat(40) }, "job")
    ).toBeNull();
    expect(verifyUpload("user1", { ...good, version: 8 }, "job")).toBeNull();
    expect(verifyUpload("user1", { publicId }, "job")).toBeNull();
    // Somebody else's folder, the wrong kind, a path that climbs out
    expect(verifyUpload("user2", good, "job")).toBeNull();
    expect(verifyUpload("user1", good, "avatar")).toBeNull();
    expect(
      verifyUpload("user1", proof("microjob/dev/user1/job-a/../../x"), "job")
    ).toBeNull();
  });

  it("signs what it asks Cloudinary to enforce", () => {
    const { fields } = createUploadTicket("user1", "avatar");
    const { signature, api_key, ...signed } = fields;
    expect(api_key).toBe("fake-key");
    expect(signed).toMatchObject({
      allowed_formats: "jpg,png,webp",
      overwrite: "false",
      transformation: "c_limit,h_2000,w_2000",
    });
    expect(signature).toBe(signParams(signed, "fake-secret"));
  });

  it("ignores the test double in production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "real-cloud");
    vi.stubEnv("CLOUDINARY_API_KEY", "key");
    vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
    const ticket = createUploadTicket("user1", "job");
    expect(ticket.url).toBe(
      "https://api.cloudinary.com/v1_1/real-cloud/image/upload"
    );
    expect(ticket.publicId).toContain("microjob/prod/");
  });
});

describe("photo addresses", () => {
  const url =
    "https://res.cloudinary.com/demo/image/upload/v1/microjob/a/job-b";

  it("asks Cloudinary for a smaller version", () => {
    expect(photoUrl(url, "avatar")).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_fill,g_face,w_200,h_200,f_auto,q_auto/v1/microjob/a/job-b"
    );
  });

  it("leaves other addresses alone", () => {
    expect(photoUrl("/images/x.webp", "card")).toBe("/images/x.webp");
    expect(
      publicIdOf("https://example.com/image/upload/v1/microjob/a")
    ).toBeNull();
  });
});
