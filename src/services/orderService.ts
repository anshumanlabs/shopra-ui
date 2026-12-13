import { env } from "../config/env";
import type {
  CreateOrderRequest,
  LocalOrderDraft,
  Order,
  OrderStatus,
  ReturnStatus,
} from "../types/orders";
import { apiClient } from "./apiClient";
import { storageService } from "./storageService";

const STORAGE_KEY = "shopra_orders";
const LOCAL_ORDER_STEP_DELAY_MS = 120_000;

const nextLocalOrderStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  CONFIRMED: "PROCESSING",
  PROCESSING: "PACKED",
  PACKED: "SHIPPED",
  SHIPPED: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

const nextLocalReturnStatus: Partial<Record<ReturnStatus, ReturnStatus>> = {
  INITIATED: "APPROVED",
  APPROVED: "PICKUP_SCHEDULED",
  PICKUP_SCHEDULED: "PICKED_UP",
  PICKED_UP: "RECEIVED",
  RECEIVED: "REFUND_PROCESSED",
};

function getLocalOrders(): Order[] {
  const orders = storageService.get<Order[]>(STORAGE_KEY, []);
  const now = Date.now();
  let changed = false;

  const advancedOrders = orders.map((order) => {
    const nextOrderStatus = nextLocalOrderStatus[order.orderStatus];
    const nextReturnStatus = order.returnStatus
      ? nextLocalReturnStatus[order.returnStatus]
      : undefined;
    const lastStatusChange = Date.parse(order.updatedAt ?? order.createdAt);

    if (
      (!nextOrderStatus && !nextReturnStatus) ||
      !Number.isFinite(lastStatusChange) ||
      now - lastStatusChange < LOCAL_ORDER_STEP_DELAY_MS
    ) {
      return order;
    }

    changed = true;
    return {
      ...order,
      ...(nextOrderStatus ? { orderStatus: nextOrderStatus } : {}),
      ...(nextReturnStatus ? { returnStatus: nextReturnStatus } : {}),
      updatedAt: new Date(now).toISOString(),
    };
  });

  if (changed) {
    storageService.set(STORAGE_KEY, advancedOrders);
  }

  return advancedOrders;
}

export const orderService = {
  async getAll(userId?: string, token?: string): Promise<Order[]> {
    if (env.isLocal) {
      const orders = getLocalOrders();

      return userId ? orders.filter((order) => order.userId === userId) : orders;
    }

    // The backend derives user identity from the authenticated gateway request.
    return apiClient.get<Order[]>("/orders", token);
  },

  async getById(id: string, token?: string): Promise<Order | null> {
    if (env.isLocal) {
      const orders = getLocalOrders();

      return orders.find((order) => order.id === id) ?? null;
    }

    return apiClient.get<Order>(`/orders/${encodeURIComponent(id)}`, token);
  },

  async create(request: CreateOrderRequest, token?: string): Promise<Order> {
    if (env.isLocal) {
      throw new Error("Local checkout must use the local order simulator.");
    }

    return apiClient.post<Order>("/orders", request, token);
  },

  async createLocalOrder(draft: LocalOrderDraft): Promise<Order> {
    if (!env.isLocal) {
      throw new Error("Local order creation is available only in local demo mode.");
    }

    const orders = storageService.get<Order[]>(STORAGE_KEY, []);
    const shipping = draft.subtotal >= 999 ? 0 : 49;
    const subtotal = Number(draft.subtotal.toFixed(2));
    const total = Number((subtotal + shipping - draft.discount).toFixed(2));

    const order: Order = {
      id: crypto.randomUUID(),
      userId: draft.userId,
      items: draft.items,
      shippingAddress: draft.shippingAddress,
      subtotal,
      discount: draft.discount,
      shipping,
      total,
      orderStatus: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      createdAt: new Date().toISOString(),
    };

    storageService.set(STORAGE_KEY, [...orders, order]);

    return order;
  },

  async markLocalPaymentSuccessful(orderId: string): Promise<Order> {
    if (!env.isLocal) {
      throw new Error("Local payment updates are unavailable in API mode.");
    }

    const orders = getLocalOrders();
    const index = orders.findIndex((order) => order.id === orderId);

    if (index === -1) {
      throw new Error("Order not found.");
    }

    const updated: Order = {
      ...orders[index],
      paymentStatus: "SUCCESS",
      orderStatus: "PROCESSING",
      updatedAt: new Date().toISOString(),
    };

    orders[index] = updated;
    storageService.set(STORAGE_KEY, orders);

    return updated;
  },

  async cancel(id: string, token?: string): Promise<void> {
    if (env.isLocal) {
      const orders = getLocalOrders();
      const index = orders.findIndex((order) => order.id === id);

      if (index === -1) {
        throw new Error("Order not found.");
      }

      orders[index] = {
        ...orders[index],
        orderStatus: "CANCELLED",
        updatedAt: new Date().toISOString(),
      };

      storageService.set(STORAGE_KEY, orders);
      return;
    }

    await apiClient.delete(`/orders/${encodeURIComponent(id)}`, token);
  },

  async requestReturn(id: string, token?: string): Promise<Order> {
    if (env.isLocal) {
      const orders = getLocalOrders();
      const index = orders.findIndex((order) => order.id === id);

      if (index === -1) {
        throw new Error("Order not found.");
      }

      if (orders[index].orderStatus !== "DELIVERED") {
        throw new Error("A return can only be requested for a delivered order.");
      }

      const updated: Order = {
        ...orders[index],
        orderStatus: "DELIVERED",
        returnStatus: "INITIATED",
        updatedAt: new Date().toISOString(),
      };
      orders[index] = updated;
      storageService.set(STORAGE_KEY, orders);
      return updated;
    }

    return apiClient.post<Order>(`/orders/${encodeURIComponent(id)}/return`, undefined, token);
  },
};
