export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface SavedAddress extends ShippingAddress {
  id: string;
  isDefault: boolean;
}

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_FAILED",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;

export const TRACKING_STEPS = [
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export const RETURN_STATUSES = [
  "INITIATED",
  "APPROVED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "RECEIVED",
  "REFUND_PROCESSED",
  "REJECTED",
] as const;

export const RETURN_TRACKING_STEPS = [
  "INITIATED",
  "APPROVED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "RECEIVED",
  "REFUND_PROCESSED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED";

export interface OrderItem {
  productId: number | string;
  name: string;
  image: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  orderStatus: OrderStatus;
  returnStatus?: ReturnStatus | null;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateOrderRequest {
  items: Array<{
    productId: number;
    quantity: number;
  }>;
  shippingAddress: ShippingAddress;
}

export interface LocalOrderDraft {
  userId: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
}

export interface Payment {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface PaymentRequest {
  orderId: string;
  paymentMethodToken: string;
  provider?: string;
}

export interface PaymentResponse {
  paymentId: string;
  orderId: string;
  status: PaymentStatus;
  provider: string;
  amount: number;
  currency: string;
  createdAt: string;
  updatedAt: string | null;
  message: string;
}
