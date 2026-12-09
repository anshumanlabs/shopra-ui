import { env } from "../config/env";
import { apiClient } from "./apiClient";
import { storageService } from "./storageService";
import { productService } from "./productService";
import type { Product } from "../types";

const WISHLIST_STORAGE_KEY = "shopora-wishlist";

export interface WishlistItem {
  productId: number;
  addedAt: string;
}

export interface WishlistResponse {
  items: WishlistItem[];
  totalCount: number;
}

function withUserId(url: string, userId?: string): string {
  if (!userId) {
    return url;
  }
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}userId=${encodeURIComponent(userId)}`;
}

export const wishlistService = {
  async getAll(token?: string, userId?: string): Promise<Product[]> {
    if (env.isLocal) {
      return storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
    }

    const response = await apiClient.get<WishlistResponse>(
      withUserId("/wishlist", userId),
      token
    );
    const productIds = response.items.map((item) => item.productId);
    if (productIds.length === 0) {
      return [];
    }
    const allProducts = await productService.getAll();
    const products = allProducts as unknown as Product[];
    return products.filter((p) => productIds.includes(p.id));
  },

  async getProductIds(token?: string, userId?: string): Promise<number[]> {
    if (env.isLocal) {
      const wishlist = storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
      return wishlist.map((p) => p.id);
    }

    const response = await apiClient.get<WishlistResponse>(
      withUserId("/wishlist", userId),
      token
    );
    return response.items.map((item) => item.productId);
  },

  async add(productId: number, token?: string, userId?: string): Promise<void> {
    if (env.isLocal) {
      const wishlist = storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
      if (!wishlist.some((p) => p.id === productId)) {
        const allProducts = storageService.get<Product[]>("shopra_products", []);
        const product = allProducts.find((p) => p.id === productId);
        if (product) {
          storageService.set(WISHLIST_STORAGE_KEY, [...wishlist, product]);
        }
      }
      return;
    }

    await apiClient.post(withUserId("/wishlist", userId), { productId }, token);
  },

  async remove(productId: number, token?: string, userId?: string): Promise<void> {
    if (env.isLocal) {
      const wishlist = storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
      storageService.set(
        WISHLIST_STORAGE_KEY,
        wishlist.filter((p) => p.id !== productId)
      );
      return;
    }

    await apiClient.delete(withUserId(`/wishlist/${productId}`, userId), token);
  },

  async toggle(productId: number, token?: string, userId?: string): Promise<boolean> {
    if (env.isLocal) {
      const wishlist = storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
      const exists = wishlist.some((p) => p.id === productId);

      if (exists) {
        await this.remove(productId);
        return false;
      } else {
        await this.add(productId);
        return true;
      }
    }

    const productIds = await this.getProductIds(token, userId);
    const exists = productIds.includes(productId);

    if (exists) {
      await this.remove(productId, token, userId);
      return false;
    } else {
      await this.add(productId, token, userId);
      return true;
    }
  },

  async isInWishlist(productId: number, token?: string, userId?: string): Promise<boolean> {
    if (env.isLocal) {
      const wishlist = storageService.get<Product[]>(WISHLIST_STORAGE_KEY, []);
      return wishlist.some((p) => p.id === productId);
    }

    const productIds = await this.getProductIds(token, userId);
    return productIds.includes(productId);
  },

  async clear(token?: string, userId?: string): Promise<void> {
    if (env.isLocal) {
      storageService.set(WISHLIST_STORAGE_KEY, []);
      return;
    }

    await apiClient.delete(withUserId("/wishlist", userId), token);
  },
};
