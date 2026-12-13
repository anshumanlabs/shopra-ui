import { useEffect, useState, type ReactNode } from "react";

import { ShopContextObject as ShopContext } from "./shopContextObject";

import type { Product, CartItem, ShopContextType } from "../types";
import { wishlistService } from "../services/wishlistService";
import { env } from "../config/env";
import { useAuth } from "./useAuth";

interface ShopProviderProps {
  children: ReactNode;
}

// Convert old duplicate-product cart entries into quantity-based entries.
function normalizeCart(savedCart: unknown): CartItem[] {
  if (!Array.isArray(savedCart)) return [];

  const grouped = new Map<number, CartItem>();

  savedCart.forEach((item) => {
    if (!item || typeof item !== "object" || !("id" in item)) {
      return;
    }

    const product = item as Product & { quantity?: number };

    if (typeof product.id !== "number") return;

    const existing = grouped.get(product.id);
    const incomingQuantity =
      Number.isInteger(product.quantity) && product.quantity! > 0 ? product.quantity! : 1;

    if (existing) {
      existing.quantity = Math.min(
        existing.quantity + incomingQuantity,
        (existing.stock ?? Number.MAX_SAFE_INTEGER)
      );
    } else {
      grouped.set(product.id, {
        ...product,
        quantity: Math.min(incomingQuantity, product.stock ?? Number.MAX_SAFE_INTEGER),
      });
    }
  });

  return Array.from(grouped.values());
}

function ShopProviderInner({ children }: ShopProviderProps) {
  const { accessToken, user } = useAuth();
  const userId = user?.id;
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem("shopora-cart");
      return saved ? normalizeCart(JSON.parse(saved)) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [wishlistLoaded, setWishlistLoaded] = useState(false);

  useEffect(() => {
    localStorage.setItem("shopora-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (env.isLocal) {
      localStorage.setItem("shopora-wishlist", JSON.stringify(wishlist));
    }
  }, [wishlist]);

  useEffect(() => {
    let mounted = true;

    async function loadWishlist() {
      if (!accessToken || !userId) {
        setWishlist([]);
        setWishlistLoaded(true);
        return;
      }

      try {
        const items = await wishlistService.getAll(accessToken, userId);
        if (mounted) {
          setWishlist(items);
          setWishlistLoaded(true);
        }
      } catch (error) {
        console.error("Failed to load wishlist:", error);
        if (mounted) {
          setWishlist([]);
          setWishlistLoaded(true);
        }
      }
    }

    loadWishlist();

    return () => {
      mounted = false;
    };
  }, [accessToken, userId]);

  // Add product or increase its existing quantity.
  const addToCart = (product: Product, quantity = 1) => {
    if (!Number.isInteger(quantity) || quantity < 1) return;

    setCart((previous) => {
      const existing = previous.find((item) => item.id === product.id);

      if (existing) {
        return previous.map((item) =>
          item.id === product.id
            ? {
                ...item,
                quantity: Math.min(
                  item.quantity + quantity,
                  product.stock ?? Number.MAX_SAFE_INTEGER
                ),
              }
            : item
        );
      }

      return [
        ...previous,
        {
          ...product,
          quantity: Math.min(quantity, product.stock ?? Number.MAX_SAFE_INTEGER),
        },
      ];
    });
  };

  // Update quantity directly from the cart.
  const updateQuantity = (id: number, quantity: number) => {
    if (!Number.isInteger(quantity)) return;

    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }

    setCart((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              quantity: Math.min(quantity, item.stock ?? Number.MAX_SAFE_INTEGER),
            }
          : item
      )
    );
  };

  const removeFromCart = (id: number) => {
    setCart((previous) => previous.filter((item) => item.id !== id));
  };

  const toggleWishlist = async (product: Product) => {
    const isInWishlist = wishlist.some((item) => item.id === product.id);

    setWishlist((previous) =>
      isInWishlist ? previous.filter((item) => item.id !== product.id) : [...previous, product]
    );

    try {
      await wishlistService.toggle(product.id, accessToken ?? undefined, userId);
    } catch (error) {
      console.error("Failed to toggle wishlist:", error);
      setWishlist((previous) =>
        isInWishlist ? [...previous, product] : previous.filter((item) => item.id !== product.id)
      );
    }
  };

  const clearCart = () => {
    setCart([]);
  };

  const value: ShopContextType = {
    cart,
    wishlist,
    addToCart,
    updateQuantity,
    removeFromCart,
    toggleWishlist,
    clearCart,
    wishlistLoaded,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function ShopProvider({ children }: ShopProviderProps) {
  return <ShopProviderInner>{children}</ShopProviderInner>;
}
