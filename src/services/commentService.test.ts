import { beforeEach, describe, expect, it, vi } from "vitest";

import { commentService } from "./commentService";
import { apiClient } from "./apiClient";
import { env } from "../config/env";
import type { Order } from "../types/orders";

vi.mock("./apiClient", () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  },
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const request = { userName: "Asha", rating: 5, comment: "Great quality" };

const createdComment = {
  id: 11,
  userName: "Asha",
  userId: "user-1",
  rating: 5,
  comment: "Great quality",
  date: "2026-12-10",
};

function localOrder(paymentStatus: Order["paymentStatus"]): Order {
  return {
    id: "order-1",
    userId: "user-1",
    items: [{ productId: 7, name: "Product", image: "", price: 100, quantity: 1 }],
    shippingAddress: {
      fullName: "Asha",
      email: "asha@example.com",
      phone: "9999999999",
      address: "Street",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      isDefault: true,
    },
    subtotal: 100,
    discount: 0,
    shipping: 0,
    total: 100,
    orderStatus: "PROCESSING",
    paymentStatus,
    createdAt: "2026-12-01T00:00:00",
  };
}

describe("commentService (api mode)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(env, "isLocal", "get").mockReturnValue(false);
  });

  it("fetches comments for a product", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([createdComment]);

    const result = await commentService.getComments(7);

    expect(apiClient.get).toHaveBeenCalledWith("/products/7/comments");
    expect(result[0].comment).toBe("Great quality");
  });

  it("checks purchase eligibility with the access token", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ canReview: true });

    const result = await commentService.canReview(7, "user-1", "token-1");

    expect(apiClient.get).toHaveBeenCalledWith("/products/7/comments/can-review", "token-1");
    expect(result.canReview).toBe(true);
  });

  it("posts a new comment to the product comments endpoint", async () => {
    vi.mocked(apiClient.post).mockResolvedValue(createdComment);

    const result = await commentService.addComment(7, request, "user-1", "token-1");

    expect(apiClient.post).toHaveBeenCalledWith("/products/7/comments", request, "token-1");
    expect(result.id).toBe(11);
  });

  it("updates an existing comment", async () => {
    vi.mocked(apiClient.put).mockResolvedValue({ ...createdComment, rating: 4 });

    const result = await commentService.updateComment(7, 11, request, "user-1", "token-1");

    expect(apiClient.put).toHaveBeenCalledWith("/products/7/comments/11", request, "token-1");
    expect(result.rating).toBe(4);
  });

  it("deletes a comment", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);

    await commentService.deleteComment(7, 11, "user-1", "token-1");

    expect(apiClient.delete).toHaveBeenCalledWith("/products/7/comments/11", "token-1");
  });
});

describe("commentService (local mode)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(env, "isLocal", "get").mockReturnValue(true);
  });

  it("reports canReview only for a successfully paid local order", async () => {
    localStorage.setItem("shopra_orders", JSON.stringify([localOrder("PENDING")]));
    await expect(commentService.canReview(7, "user-1")).resolves.toEqual({ canReview: false });

    localStorage.setItem("shopra_orders", JSON.stringify([localOrder("SUCCESS")]));
    await expect(commentService.canReview(7, "user-1")).resolves.toEqual({ canReview: true });
  });

  it("rejects adding a comment without a confirmed purchase", async () => {
    await expect(commentService.addComment(7, request, "user-1")).rejects.toThrow(
      "You can only comment on products you have purchased"
    );
  });

  it("appends a comment to local storage after a confirmed purchase", async () => {
    localStorage.setItem("shopra_orders", JSON.stringify([localOrder("SUCCESS")]));

    const result = await commentService.addComment(7, request, "user-1");

    expect(result.userId).toBe("user-1");
    expect(result.comment).toBe("Great quality");

    const stored = JSON.parse(localStorage.getItem("shopora_reviews_7") ?? "[]");
    expect(stored.some((comment: { userId?: string }) => comment.userId === "user-1")).toBe(true);
  });
});
