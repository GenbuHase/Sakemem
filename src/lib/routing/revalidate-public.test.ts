import { beforeEach, describe, expect, it, vi } from "vitest";

const { revalidatePath } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath,
}));

import {
  revalidatePublicProfile,
  revalidatePublicRecord,
  revalidatePublicRecords,
} from "./revalidate-public";

describe("revalidatePublicProfile", () => {
  beforeEach(() => {
    revalidatePath.mockClear();
  });

  it("revalidates destination layout and opengraph-image paths", () => {
    revalidatePublicProfile("genbu");

    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it("revalidates old username layout and opengraph-image when changed", () => {
    revalidatePublicProfile("newname", "oldname");

    expect(revalidatePath).toHaveBeenCalledWith("/profile/newname", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/newname/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/profile/oldname", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/oldname/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledTimes(4);
  });

  it("skips old username when unchanged", () => {
    revalidatePublicProfile("genbu", "genbu");

    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });
});

describe("revalidatePublicRecord", () => {
  beforeEach(() => {
    revalidatePath.mockClear();
  });

  it("revalidates record, opengraph-image, and profile layout paths", () => {
    revalidatePublicRecord("genbu", "record-1");

    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu/record-1");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/record-1/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledTimes(4);
  });
});

describe("revalidatePublicRecords", () => {
  beforeEach(() => {
    revalidatePath.mockClear();
  });

  it("deduplicates record ids and revalidates profile only once", () => {
    revalidatePublicRecords("genbu", ["record-1", "record-2", "record-1"]);

    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu/record-1");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/record-1/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu/record-2");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/record-2/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/profile/genbu", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/profile/genbu/opengraph-image",
    );
    expect(revalidatePath).toHaveBeenCalledTimes(6);
  });
});
