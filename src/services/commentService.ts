import { env } from "../config/env";
import type { CanReviewResponse, CreateCommentRequest, ProductComment } from "../types";
import type { Order } from "../types/orders";
import { ApiError, apiClient } from "./apiClient";
import { storageService } from "./storageService";
import products from "../data/products";

const ORDERS_STORAGE_KEY = "shopra_orders";

const reviewsKey = (productId: number) => `shopora_reviews_${productId}`;

function readLocalComments(productId: number): ProductComment[] {
  try {
    const saved = localStorage.getItem(reviewsKey(productId));
    if (saved !== null) {
      return JSON.parse(saved) as ProductComment[];
    }
  } catch {
    // Fall through to the seeded catalogue comments.
  }

  return products.find((product) => product.id === productId)?.comments ?? [];
}

function writeLocalComments(productId: number, comments: ProductComment[]): void {
  storageService.set(reviewsKey(productId), comments);
}

function hasLocalPurchase(userId: string, productId: number): boolean {
  const orders = storageService.get<Order[]>(ORDERS_STORAGE_KEY, []);
  return orders.some(
    (order) =>
      order.userId === userId &&
      order.paymentStatus === "SUCCESS" &&
      order.items.some((item) => String(item.productId) === String(productId))
  );
}

function requireLocalUser(userId?: string): string {
  if (!userId) {
    throw new ApiError("Authentication is required", 401);
  }
  return userId;
}

function requireLocalPurchase(userId: string, productId: number): void {
  if (!hasLocalPurchase(userId, productId)) {
    throw new ApiError("You can only comment on products you have purchased", 403);
  }
}

function requireOwnedLocalComment(
  comments: ProductComment[],
  commentId: number | string,
  userId: string
): ProductComment {
  const existing = comments.find((comment) => String(comment.id) === String(commentId));
  if (!existing) {
    throw new ApiError("Comment not found", 404);
  }
  if (existing.userId !== userId) {
    throw new ApiError("Not your comment", 403);
  }
  return existing;
}

export const commentService = {
  async getComments(productId: number): Promise<ProductComment[]> {
    if (env.isLocal) {
      return readLocalComments(productId);
    }

    return apiClient.get<ProductComment[]>(`/products/${productId}/comments`);
  },

  async canReview(productId: number, userId?: string, token?: string): Promise<CanReviewResponse> {
    if (env.isLocal) {
      const localUserId = requireLocalUser(userId);
      return { canReview: hasLocalPurchase(localUserId, productId) };
    }

    return apiClient.get<CanReviewResponse>(`/products/${productId}/comments/can-review`, token);
  },

  async addComment(
    productId: number,
    request: CreateCommentRequest,
    userId?: string,
    token?: string
  ): Promise<ProductComment> {
    if (env.isLocal) {
      const localUserId = requireLocalUser(userId);
      requireLocalPurchase(localUserId, productId);

      const comment: ProductComment = {
        id: Date.now(),
        userName: request.userName,
        userId: localUserId,
        rating: request.rating,
        comment: request.comment,
        date: new Date().toISOString().slice(0, 10),
      };
      writeLocalComments(productId, [...readLocalComments(productId), comment]);
      return comment;
    }

    return apiClient.post<ProductComment>(`/products/${productId}/comments`, request, token);
  },

  async updateComment(
    productId: number,
    commentId: number | string,
    request: CreateCommentRequest,
    userId?: string,
    token?: string
  ): Promise<ProductComment> {
    if (env.isLocal) {
      const localUserId = requireLocalUser(userId);
      const comments = readLocalComments(productId);
      const existing = requireOwnedLocalComment(comments, commentId, localUserId);

      const updated: ProductComment = {
        ...existing,
        userName: request.userName,
        rating: request.rating,
        comment: request.comment,
        date: new Date().toISOString().slice(0, 10),
      };
      writeLocalComments(
        productId,
        comments.map((comment) => (String(comment.id) === String(commentId) ? updated : comment))
      );
      return updated;
    }

    return apiClient.put<ProductComment>(
      `/products/${productId}/comments/${commentId}`,
      request,
      token
    );
  },

  async deleteComment(
    productId: number,
    commentId: number | string,
    userId?: string,
    token?: string
  ): Promise<void> {
    if (env.isLocal) {
      const localUserId = requireLocalUser(userId);
      const comments = readLocalComments(productId);
      requireOwnedLocalComment(comments, commentId, localUserId);

      writeLocalComments(
        productId,
        comments.filter((comment) => String(comment.id) !== String(commentId))
      );
      return;
    }

    await apiClient.delete(`/products/${productId}/comments/${commentId}`, token);
  },
};
