import { beforeEach, describe, expect, it, vi } from "vitest";

import { orderService } from "./orderService";
import { apiClient } from "./apiClient";
import { env } from "../config/env";

vi.mock("./apiClient", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("orderService", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("does not create an API order in local simulation mode", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(true);

    await expect(
      orderService.create({
        items: [{ productId: 1, quantity: 2 }],
        shippingAddress: {
          fullName: "Test User",
          email: "test@example.com",
          phone: "9999999999",
          address: "Test Street",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560001",
          isDefault: true,
        },
      })
    ).rejects.toThrow("Local checkout must use the local order simulator");
  });

  it("creates an order using the new API request contract", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(false);

    const request = {
      items: [{ productId: 1, quantity: 2 }],
      shippingAddress: {
        fullName: "Test User",
        email: "test@example.com",
        phone: "9999999999",
        address: "Test Street",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560001",
        isDefault: true,
      },
    };

    vi.mocked(apiClient.post).mockResolvedValue({
      id: "order-1",
      userId: "user-1",
      items: [],
      shippingAddress: request.shippingAddress,
      subtotal: 500,
      discount: 0,
      shipping: 0,
      total: 500,
      orderStatus: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      createdAt: "2026-01-01T00:00:00",
    });

    const result = await orderService.create(request);

    expect(apiClient.post).toHaveBeenCalledWith("/orders", request, undefined);
    expect(result.id).toBe("order-1");
    expect(result.paymentStatus).toBe("PENDING");
  });

  it("fetches an order by ID", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(false);

    vi.mocked(apiClient.get).mockResolvedValue({
      id: "order-1",
      paymentStatus: "PENDING",
    });

    const result = await orderService.getById("order-1");

    expect(apiClient.get).toHaveBeenCalledWith("/orders/order-1", undefined);
    expect(result?.id).toBe("order-1");
  });

  it("requests a return for an order through the API", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(false);
    vi.mocked(apiClient.post).mockResolvedValue({
      id: "order-1",
      orderStatus: "DELIVERED",
      returnStatus: "INITIATED",
    });

    const result = await orderService.requestReturn("order-1", "token");

    expect(apiClient.post).toHaveBeenCalledWith("/orders/order-1/return", undefined, "token");
    expect(result.orderStatus).toBe("DELIVERED");
    expect(result.returnStatus).toBe("INITIATED");
  });

  it("advances a local order after the configured demo interval", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(true);
    localStorage.setItem(
      "shopra_orders",
      JSON.stringify([
        {
          id: "order-1",
          orderStatus: "PROCESSING",
          paymentStatus: "SUCCESS",
          createdAt: new Date(Date.now() - 121_000).toISOString(),
        },
      ])
    );

    const result = await orderService.getById("order-1");

    expect(result?.orderStatus).toBe("PACKED");
  });

  it("advances local return status without changing fulfillment status", async () => {
    vi.spyOn(env, "isLocal", "get").mockReturnValue(true);
    const oldTimestamp = new Date(Date.now() - 121_000).toISOString();
    localStorage.setItem(
      "shopra_orders",
      JSON.stringify([
        {
          id: "order-1",
          orderStatus: "DELIVERED",
          returnStatus: "INITIATED",
          paymentStatus: "SUCCESS",
          createdAt: oldTimestamp,
          updatedAt: oldTimestamp,
        },
      ])
    );

    const result = await orderService.getById("order-1");

    expect(result?.orderStatus).toBe("DELIVERED");
    expect(result?.returnStatus).toBe("APPROVED");
  });
});
