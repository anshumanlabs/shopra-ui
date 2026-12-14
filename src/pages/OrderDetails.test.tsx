import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Order } from "../types/orders";
import { orderService } from "../services/orderService";
import OrderDetails from "./OrderDetails";

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ accessToken: "test-token" }),
}));

vi.mock("../services/orderService", () => ({
  orderService: {
    getById: vi.fn(),
    cancel: vi.fn(),
    requestReturn: vi.fn(),
  },
}));

const pendingOrder: Order = {
  id: "order-1",
  userId: "user-1",
  items: [],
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
  subtotal: 100,
  discount: 0,
  shipping: 0,
  total: 100,
  orderStatus: "PENDING_PAYMENT",
  paymentStatus: "PENDING",
  createdAt: "2026-12-13T12:44:37",
};

const orderWithItem: Order = {
  ...pendingOrder,
  items: [
    {
      productId: "product-1",
      name: "Test Product",
      image: "",
      price: 50,
      quantity: 2,
    },
  ],
};

describe("OrderDetails", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fetches the latest status once when the order page loads", async () => {
    vi.mocked(orderService.getById).mockResolvedValue({
      ...pendingOrder,
      orderStatus: "PROCESSING",
      paymentStatus: "SUCCESS",
    });

    render(
      <MemoryRouter initialEntries={["/orders/order-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("PROCESSING", { selector: "li" })).toHaveClass("completed");
    expect(screen.getByText("Status: SUCCESS")).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });

    expect(orderService.getById).toHaveBeenCalledTimes(1);
  });

  it("navigates to the product details page when an order item is clicked", async () => {
    vi.mocked(orderService.getById).mockResolvedValue(orderWithItem);

    render(
      <MemoryRouter initialEntries={["/orders/order-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetails />} />
          <Route path="/products/:productId" element={<p>Product details page</p>} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("link", { name: "Test Product × 2" }));

    expect(screen.getByText("Product details page")).toBeInTheDocument();
  });

  it("allows a customer to request a return after delivery", async () => {
    const deliveredOrder: Order = {
      ...pendingOrder,
      orderStatus: "DELIVERED",
      paymentStatus: "SUCCESS",
    };
    vi.mocked(orderService.getById).mockResolvedValue(deliveredOrder);
    vi.mocked(orderService.requestReturn).mockResolvedValue({
      ...deliveredOrder,
      returnStatus: "INITIATED",
    });

    render(
      <MemoryRouter initialEntries={["/orders/order-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Request Return" }));
      await Promise.resolve();
    });

    expect(screen.getByText("Return status:")).toBeInTheDocument();
    expect(screen.getByText("INITIATED", { selector: "strong" })).toBeInTheDocument();
    expect(orderService.requestReturn).toHaveBeenCalledWith("order-1", "test-token");
  });

  it("keeps all delivery steps completed during the return flow", async () => {
    vi.mocked(orderService.getById).mockResolvedValue({
      ...pendingOrder,
      orderStatus: "DELIVERED",
      returnStatus: "APPROVED",
      paymentStatus: "SUCCESS",
    });

    render(
      <MemoryRouter initialEntries={["/orders/order-1"]}>
        <Routes>
          <Route path="/orders/:orderId" element={<OrderDetails />} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
    });

    const trackingLists = screen.getAllByRole("list");
    const deliverySteps = within(trackingLists[0]).getAllByRole("listitem");
    const returnSteps = within(trackingLists[1]).getAllByRole("listitem");

    expect(deliverySteps).toHaveLength(6);
    deliverySteps.forEach((step) => expect(step).toHaveClass("completed"));
    expect(returnSteps[0]).toHaveClass("completed");
    expect(returnSteps[1]).toHaveClass("completed");
    expect(returnSteps[2]).not.toHaveClass("completed");
  });
});
