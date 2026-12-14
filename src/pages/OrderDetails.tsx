import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Trash2, AlertTriangle } from "lucide-react";

import { useAuth } from "../context/useAuth";
import {
  RETURN_TRACKING_STEPS,
  TRACKING_STEPS,
  type Order,
  type OrderStatus,
  type ReturnStatus,
} from "../types/orders";
import { orderService } from "../services/orderService";
import "./OrderDetail.css";
import { getProductImage } from "../utils/images";

const orderStatusMessages: Partial<Record<OrderStatus, string>> = {
  PAYMENT_FAILED: "Payment failed. You can cancel this order.",
  CANCELLED: "This order has been cancelled.",
};
const returnStatusMessages: Partial<Record<ReturnStatus, string>> = {
  INITIATED: "Return requested.",
  APPROVED: "Your return has been approved.",
  PICKUP_SCHEDULED: "Pickup has been scheduled.",
  PICKED_UP: "The product has been collected.",
  RECEIVED: "The product has been received at the warehouse.",
  REFUND_PROCESSED: "Your refund has been processed in demo mode.",
  REJECTED: "Your return request was rejected.",
};

function OrderDetails() {
  const { orderId } = useParams();
  const { accessToken } = useAuth();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [requestingReturn, setRequestingReturn] = useState(false);
  const [actionError, setActionError] = useState("");

  const dismissActionError = () => {
    setActionError("");
  };

  useEffect(() => {
    let active = true;

    async function loadOrder() {
      try {
        if (!orderId) {
          throw new Error("Invalid order ID");
        }

        const result = await orderService.getById(orderId, accessToken ?? undefined);

        if (!result) {
          throw new Error("Order not found");
        }

        if (active) {
          setOrder(result);
          setError("");
        }
      } catch {
        if (active) {
          setError("Order not found.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrder();

    return () => {
      active = false;
    };
  }, [orderId, accessToken]);

  const handleCancel = async () => {
    if (!orderId) return;

    if (
      !window.confirm(
        "Are you sure you want to cancel this order? Items will be returned to stock."
      )
    ) {
      return;
    }

    setCancelling(true);
    setActionError("");

    try {
      await orderService.cancel(orderId, accessToken ?? undefined);
      navigate("/orders");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to cancel order.");
    } finally {
      setCancelling(false);
    }
  };

  const handleRequestReturn = async () => {
    if (!orderId) return;

    setRequestingReturn(true);
    setActionError("");

    try {
      const updatedOrder = await orderService.requestReturn(orderId, accessToken ?? undefined);
      setOrder(updatedOrder);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to request a return.");
    } finally {
      setRequestingReturn(false);
    }
  };

  const canCancel =
    order &&
    ["PENDING_PAYMENT", "PAYMENT_FAILED", "CONFIRMED", "PROCESSING"].includes(order.orderStatus);
  const canRequestReturn = order?.orderStatus === "DELIVERED" && !order.returnStatus;

  if (loading) {
    return <p>Loading order...</p>;
  }

  if (error || !order) {
    return (
      <main className="order-details-page">
        <h1>{error || "Order not found"}</h1>
        <Link to="/orders">Back to orders</Link>
      </main>
    );
  }

  const currentStep = TRACKING_STEPS.findIndex((step) => step === order.orderStatus);
  const currentReturnStep =
    order.returnStatus === "REJECTED"
      ? 0
      : RETURN_TRACKING_STEPS.findIndex((step) => step === order.returnStatus);

  return (
    <main className="order-details-page">
      <h1>Order Details</h1>
      <p>Order ID: {order.id}</p>

      <section className="order-tracking">
        <h2>Order Tracking</h2>

        <p>
          Order status: <strong>{order.orderStatus.replaceAll("_", " ")}</strong>
        </p>

        {order.orderStatus === "CANCELLED" ? (
          <p>{orderStatusMessages.CANCELLED}</p>
        ) : (
          <ol>
            {TRACKING_STEPS.map((step, index) => (
              <li
                key={step}
                className={currentStep >= 0 && index <= currentStep ? "completed" : ""}
              >
                {step.replaceAll("_", " ")}
              </li>
            ))}
          </ol>
        )}

        {order.paymentStatus === "PENDING" && <p>Payment is awaiting confirmation.</p>}

        {order.paymentStatus === "FAILED" && order.orderStatus !== "PAYMENT_FAILED" && (
          <p>Payment failed. This order has not entered processing.</p>
        )}
        {orderStatusMessages[order.orderStatus] &&
          order.orderStatus !== "CANCELLED" &&
          order.orderStatus !== "PAYMENT_FAILED" && <p>{orderStatusMessages[order.orderStatus]}</p>}
      </section>

      {order.returnStatus && (
        <section className="order-tracking return-tracking">
          <h2>Return Tracking</h2>
          <p>
            Return status: <strong>{order.returnStatus.replaceAll("_", " ")}</strong>
          </p>
          <ol>
            {RETURN_TRACKING_STEPS.map((step, index) => (
              <li
                key={step}
                className={currentReturnStep >= 0 && index <= currentReturnStep ? "completed" : ""}
              >
                {step.replaceAll("_", " ")}
              </li>
            ))}
          </ol>
          {returnStatusMessages[order.returnStatus] && (
            <p>{returnStatusMessages[order.returnStatus]}</p>
          )}
        </section>
      )}

      <section className="order-detail-items">
        <h2>Items</h2>

        {order.items.map((item) => (
          <div key={item.productId} className="order-detail-item">
            <img src={getProductImage(item.image)} alt={item.name} />

            <Link to={`/products/${item.productId}`} className="order-detail-product-link">
              {item.name} × {item.quantity}
            </Link>

            <strong>₹{(item.price * item.quantity).toLocaleString("en-IN")}</strong>
          </div>
        ))}
      </section>

      <section>
        <h2>Delivery Address</h2>
        <p>{order.shippingAddress.fullName}</p>
        <p>{order.shippingAddress.address}</p>
        <p>
          {order.shippingAddress.city}, {order.shippingAddress.state} -{" "}
          {order.shippingAddress.pincode}
        </p>
      </section>

      <section>
        <h2>Payment</h2>
        <p>Status: {order.paymentStatus}</p>
        <h3>Total: ₹{order.total.toLocaleString("en-IN")}</h3>
      </section>

      {actionError && (
        <div className="cancel-error" role="alert">
          <AlertTriangle size={16} /> {actionError}
          <button type="button" onClick={dismissActionError} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      <div className="order-actions">
        {canCancel && (
          <button className="cancel-btn" disabled={cancelling} onClick={handleCancel}>
            {cancelling ? "Cancelling..." : "Cancel Order"}
            <Trash2 size={16} />
          </button>
        )}
        {canRequestReturn && (
          <button className="return-btn" disabled={requestingReturn} onClick={handleRequestReturn}>
            {requestingReturn ? "Requesting..." : "Request Return"}
          </button>
        )}
        <Link to="/orders" className="back-btn">
          Back to My Orders
        </Link>
      </div>
    </main>
  );
}

export default OrderDetails;
