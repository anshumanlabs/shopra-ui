import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Trash2, ArrowRight, Minus, Plus } from "lucide-react";

import { useShop } from "../context/useShop";
import { useAuth } from "../context/useAuth";
import "./Cart.css";
import { getProductImage } from "../utils/images";
import { orderService } from "../services/orderService";
import { addressService } from "../services/addressService";
import { env } from "../config/env";
import type { SavedAddress } from "../types/orders";
import type { LocalOrderDraft, Order } from "../types/orders";
import ErrorBanner from "../components/ErrorBanner";
import { NetworkError } from "../services/apiClient";

function Cart() {
  const { cart, updateQuantity, removeFromCart, clearCart } = useShop();
  const { user, accessToken } = useAuth();
  const navigate = useNavigate();

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const formatPrice = (price: number) => `₹${price.toLocaleString("en-IN")}`;

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressesLoading, setAddressesLoading] = useState(false);

  const loadAddresses = async () => {
    await Promise.resolve();

    if (!user) {
      setSavedAddresses([]);
      setSelectedAddressId("");
      return;
    }

    await Promise.resolve();
    setAddressesLoading(true);
    try {
      const parsed = await addressService.getAll(user.email, accessToken ?? undefined);
      setSavedAddresses(parsed);

      const defaultAddress = parsed.find((item) => item.isDefault) ?? parsed[0];
      setSelectedAddressId(defaultAddress?.id ?? "");
    } catch (err) {
      setSavedAddresses([]);
      setSelectedAddressId("");

      if (err instanceof NetworkError) {
        setCheckoutError(err.message);
      } else if (err instanceof Error) {
        setCheckoutError(err.message);
      }
    } finally {
      setAddressesLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => loadAddresses());
  }, [user, accessToken]);

  const selectedAddress = savedAddresses.find((item) => item.id === selectedAddressId);

  const handleProceedToCheckout = async () => {
    if (!user) {
      navigate("/login?redirect=/cart");
      return;
    }

    if (cart.length === 0) {
      setCheckoutError("Your cart is empty.");
      return;
    }

    if (!selectedAddress) {
      setCheckoutError("Please add a delivery address before proceeding.");
      return;
    }

    const shippingAddress = {
      fullName: selectedAddress.fullName,
      email: selectedAddress.email,
      phone: selectedAddress.phone,
      address: selectedAddress.address,
      city: selectedAddress.city,
      state: selectedAddress.state,
      pincode: selectedAddress.pincode,
      isDefault: selectedAddress.isDefault,
    };

    setCheckoutLoading(true);
    setCheckoutError("");

    try {
      /*
       * STEP 1: Create the order entry (PENDING_PAYMENT) when the customer
       * proceeds to checkout. The order service validates prices, stock,
       * address, discounts and calculates the final amount.
       */
      let createdOrder: Order;

      if (env.isLocal) {
        createdOrder = await orderService.createLocalOrder({
          userId: user.id,
          items: cart.map((item) => ({
            productId: item.id,
            name: item.name,
            image: item.image,
            price: item.price,
            quantity: item.quantity,
          })),
          shippingAddress,
          subtotal,
          discount: 0,
          shipping: 0,
          total: subtotal,
        } as LocalOrderDraft);
      } else {
        createdOrder = await orderService.create(
          {
            items: cart.map((item) => ({
              productId: item.id,
              quantity: item.quantity,
            })),
            shippingAddress,
          },
          accessToken ?? undefined
        );
      }

      /*
       * Navigate to checkout with the created order so the customer can
       * review and complete payment.
       */
      navigate(`/checkout?orderId=${createdOrder.id}`);
    } catch (err) {
      if (err instanceof NetworkError) {
        setCheckoutError(err.message);
      } else if (err instanceof Error) {
        setCheckoutError(err.message);
      } else {
        setCheckoutError("Unable to create your order.");
      }
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleAddAddress = () => {
    navigate("/profile");
  };

  const dismissError = () => {
    setCheckoutError("");
  };

  if (cart.length === 0) {
    return (
      <main className="empty-cart">
        <ShoppingBag size={55} />
        <h1>Your cart is empty.</h1>
        <p>Looks like you haven't added anything yet.</p>

        <Link to="/shop" className="primary-btn">
          Start Shopping <ArrowRight size={18} color="#fff" />
        </Link>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <div className="shop-heading">
        <span className="section-tag">YOUR SHOPPING BAG</span>
        <h1>
          Shopping Cart<span>.</span>
        </h1>
        <p>
          You have {totalItems} {totalItems === 1 ? "item" : "items"} in your cart.
        </p>
      </div>

      <div className="cart-layout">
        <section className="cart-items">
          {cart.map((item) => (
            <article className="cart-item" key={item.id}>
              <Link to={`/products/${item.id}`}>
                <img src={getProductImage(item.image)} alt={item.name} />
              </Link>

              <div className="cart-item-info">
                <h3>
                  <Link to={`/products/${item.id}`}>{item.name}</Link>
                </h3>

                <strong>{formatPrice(item.price)}</strong>

                <div className="cart-quantity">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    aria-label={`Decrease ${item.name} quantity`}
                  >
                    <Minus size={15} />
                  </button>

                  <span>{item.quantity}</span>

                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    disabled={item.stock !== undefined && item.quantity >= item.stock}
                    aria-label={`Increase ${item.name} quantity`}
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <p className="cart-line-total">
                  Subtotal: <strong>{formatPrice(item.price * item.quantity)}</strong>
                </p>
              </div>

              <button
                className="remove-btn"
                onClick={() => removeFromCart(item.id)}
                aria-label={`Remove ${item.name} from cart`}
              >
                <Trash2 size={19} />
              </button>
            </article>
          ))}

          <button className="clear-cart" onClick={clearCart}>
            Remove All Items
          </button>
        </section>

        <aside className="cart-summary">
          <h2>Order Summary</h2>

          <div className="summary-row">
            <span>Total Items</span>
            <strong>{totalItems}</strong>
          </div>

          <div className="summary-row">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          <div className="summary-row">
            <span>Shipping</span>
            <strong>Calculated at checkout</strong>
          </div>

          <div className="summary-total">
            <span>Total</span>
            <h2>{formatPrice(subtotal)}</h2>
          </div>

          <div className="delivery-address-section">
            <h3>Delivery Address</h3>

            {addressesLoading ? (
              <p>Loading addresses...</p>
            ) : savedAddresses.length > 0 ? (
              <>
                {savedAddresses.map((item) => (
                  <label
                    className={`saved-address-option ${
                      selectedAddressId === item.id ? "selected" : ""
                    }`}
                    key={item.id}
                  >
                    <input
                      type="radio"
                      name="deliveryAddress"
                      checked={selectedAddressId === item.id}
                      onChange={() => setSelectedAddressId(item.id)}
                    />

                    <span className="address-radio-indicator" />

                    <span className="saved-address-content">
                      <span className="saved-address-name">
                        {item.fullName}
                        {item.isDefault && <span className="address-default-tag">Default</span>}
                      </span>
                      <span>{item.address}</span>
                      <span>
                        {item.city}, {item.state} - {item.pincode}
                      </span>
                      <span>Phone: {item.phone}</span>
                    </span>

                    {selectedAddressId === item.id && (
                      <span className="address-selected-icon">✓</span>
                    )}
                  </label>
                ))}
              </>
            ) : (
              <div className="address-empty">
                <p>No saved addresses found.</p>
                <button className="add-address-btn" onClick={handleAddAddress}>
                  Add Address
                </button>
              </div>
            )}

            {checkoutError && (
              <ErrorBanner
                isOpen={!!checkoutError}
                onClose={dismissError}
                message={checkoutError}
                offline={
                  checkoutError.includes("offline") || checkoutError.includes("Unable to reach")
                }
              />
            )}
          </div>

          <button
            className="checkout-btn"
            onClick={handleProceedToCheckout}
            disabled={checkoutLoading || !selectedAddress}
          >
            {checkoutLoading ? "Creating order..." : "Proceed to Checkout"}
            <ArrowRight size={18} />
          </button>

          <Link to="/shop" className="continue-shopping">
            Continue Shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}

export default Cart;
