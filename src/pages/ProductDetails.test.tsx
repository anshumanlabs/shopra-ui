import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";

import type { Product } from "../types";
import { productService } from "../services/productService";
import { commentService } from "../services/commentService";
import { useShop } from "../context/useShop";
import { ShopProvider } from "../context/ShopContext";
import ProductDetails from "./ProductDetails";

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ accessToken: null, user: null, isAuthenticated: false }),
}));

vi.mock("../services/productService", () => ({
  productService: { getById: vi.fn() },
}));

vi.mock("../services/commentService", () => ({
  commentService: {
    getComments: vi.fn(),
    canReview: vi.fn(),
  },
}));

const product: Product = {
  id: 1,
  name: "Test Product",
  companyName: "Test Company",
  sku: "TEST-1",
  category: "Test",
  price: 100,
  oldPrice: 120,
  image: "",
  rating: 4,
  description: "Test product description",
  stock: 5,
  warranty: "1 year",
  seller: {
    id: "seller-1",
    name: "Test Seller",
    businessName: "Test Business",
    gstin: "TESTGSTIN",
    rating: 4,
    totalReviews: 1,
    location: "Test City",
    supportEmail: "seller@example.com",
    supportPhone: "9999999999",
    verified: true,
    dispatchTime: "1 day",
  },
  comments: [],
};

function CartQuantityProbe() {
  const { cart } = useShop();
  const cartItem = cart.find((item) => item.id === product.id);

  return <span data-testid="cart-quantity">{cartItem?.quantity ?? 0}</span>;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(productService.getById).mockResolvedValue(product);
  vi.mocked(commentService.getComments).mockResolvedValue([]);
});

it("keeps product detail quantity in sync with cart and disables add after adding", async () => {
  render(
    <ShopProvider>
      <MemoryRouter initialEntries={["/products/1"]}>
        <Routes>
          <Route path="/products/:productId" element={<ProductDetails />} />
        </Routes>
        <CartQuantityProbe />
      </MemoryRouter>
    </ShopProvider>
  );

  const increase = await screen.findByRole("button", { name: "Increase quantity" });
  fireEvent.click(increase);
  fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

  expect(screen.getByTestId("cart-quantity")).toHaveTextContent("2");
  expect(screen.getByRole("button", { name: "Added to Cart" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
  expect(screen.getByTestId("cart-quantity")).toHaveTextContent("3");

  fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
  expect(screen.getByTestId("cart-quantity")).toHaveTextContent("2");
});
