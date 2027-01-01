// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { acceptUpload, type Ctx } from "@/server/uploads";

const id = "11111111-1111-4111-8111-111111111111";
const path = `u1/${id}-CV.pdf`;

function setup(body: string, size: number | null, signed = true) {
  const removed: string[][] = [];
  const bucket = {
    createSignedUrl: async () => ({
      data: signed ? { signedUrl: "https://storage.test/x" } : null,
    }),
    remove: async (p: string[]) => void removed.push(p),
  };
  vi.stubGlobal("fetch", async () =>
    size === null
      ? new Response(body)
      : new Response(body, {
          status: 206,
          headers: { "content-range": `bytes 0-15/${size}` },
        }),
  );
  const ctx = {
    supabase: { storage: { from: () => bucket } },
  } as unknown as Ctx;
  return { ctx, removed };
}
afterEach(() => vi.unstubAllGlobals());

describe("acceptUpload", () => {
  it("returns the real type and full size", async () => {
    const { ctx, removed } = setup("%PDF-1.7 01234567", 4_900_000);
    expect(await acceptUpload(ctx, "cv", "u1", path)).toEqual({
      ok: true,
      data: { mime: "application/pdf", size: 4_900_000 },
    });
    expect(removed).toEqual([]);
  });
  it("removes a file whose content is not allowed, or that is too large", async () => {
    const html = setup("<html><script>..", 300);
    expect(await acceptUpload(html.ctx, "cv", "u1", path)).toMatchObject({
      error: { code: "file_type" },
    });
    expect(html.removed).toEqual([[path]]);
    const big = setup("%PDF-1.7 01234567", 6 * 1024 * 1024);
    expect(await acceptUpload(big.ctx, "cv", "u1", path)).toMatchObject({
      error: { code: "file_too_large" },
    });
    expect(big.removed).toEqual([[path]]);
  });
  it("never touches a path outside the folder, nor a missing file", async () => {
    const { ctx, removed } = setup("%PDF-1.7", 8);
    expect(
      await acceptUpload(ctx, "cv", "u1", `u2/${id}-CV.pdf`),
    ).toMatchObject({ error: { code: "invalid_document_path" } });
    expect(removed).toEqual([]);
    const gone = setup("", 0, false);
    expect(await acceptUpload(gone.ctx, "cv", "u1", path)).toMatchObject({
      error: { code: "file_missing" },
    });
  });
});
