import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const CartContext = createContext(null);

const API_URL = "http://localhost:5000/api/cart";
const OLD_STORAGE_KEY = "shadestyle_cart";

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);

  // Get logged-in user's token
  const getToken = () => {
    return localStorage.getItem("token");
  };

  // Fetch cart from PostgreSQL
  const fetchCart = async () => {
    const token = getToken();

    if (!token) {
      setCart([]);
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("Failed to fetch cart:", data);
        setCart([]);
        return;
      }

      setCart(data.cart || []);
    } catch (error) {
      console.error("Fetch cart error:", error);
      setCart([]);
    } finally {
      setLoading(false);
    }
  };

  // Load cart when app starts
  useEffect(() => {
    // Remove old localStorage cart.
    // Cart is now user-specific and stored in PostgreSQL.
    localStorage.removeItem(OLD_STORAGE_KEY);

    fetchCart();
  }, []);

  // Reload cart after login/logout
  useEffect(() => {
    const handleAuthChange = () => {
      fetchCart();
    };

    window.addEventListener("authChange", handleAuthChange);

    return () => {
      window.removeEventListener(
        "authChange",
        handleAuthChange
      );
    };
  }, []);

  const getProductId = (product) => {
    return product?._id || product?.id;
  };

  // ADD TO CART
  const addToCart = async (
    product,
    quantity = 1,
    selectedSize = ""
  ) => {
    const token = getToken();

    if (!token) {
      alert("Please login to add products to your cart.");
      return false;
    }

    const productId = getProductId(product);

    if (!productId) {
      console.error("Product ID is missing");
      return false;
    }

    // Optimistic UI update
    setCart((previous) => {
      const existingItem = previous.find(
        (item) =>
          String(item._id || item.id) ===
            String(productId) &&
          item.selectedSize === selectedSize
      );

      if (existingItem) {
        return previous.map((item) =>
          String(item._id || item.id) ===
            String(productId) &&
          item.selectedSize === selectedSize
            ? {
                ...item,
                quantity:
                  Number(item.quantity || 0) +
                  Number(quantity),
              }
            : item
        );
      }

      return [
        ...previous,
        {
          ...product,
          id: productId,
          _id: productId,
          quantity: Number(quantity),
          selectedSize,
        },
      ];
    });

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId,
          quantity: Number(quantity),
          selectedSize,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("Add to cart failed:", data);

        // Restore actual backend state
        await fetchCart();

        alert(
          data.message ||
            "Failed to add product to cart"
        );

        return false;
      }

      // Sync frontend with PostgreSQL
      await fetchCart();

      return true;
    } catch (error) {
      console.error("Add to cart error:", error);

      await fetchCart();

      alert("Unable to connect to server.");

      return false;
    }
  };

  // REMOVE FROM CART
  const removeFromCart = async (
    productId,
    selectedSize = ""
  ) => {
    const token = getToken();

    if (!token) {
      alert("Please login first.");
      return false;
    }

    // Optimistic UI update
    setCart((previous) =>
      previous.filter(
        (item) =>
          !(
            String(item._id || item.id) ===
              String(productId) &&
            item.selectedSize === selectedSize
          )
      )
    );

    try {
      const response = await fetch(
        `${API_URL}/${productId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            selectedSize,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Remove from cart failed:",
          data
        );

        await fetchCart();

        alert(
          data.message ||
            "Failed to remove product"
        );

        return false;
      }

      await fetchCart();

      return true;
    } catch (error) {
      console.error(
        "Remove from cart error:",
        error
      );

      await fetchCart();

      alert("Unable to connect to server.");

      return false;
    }
  };

  // INCREASE QUANTITY
  const increaseQuantity = async (
    productId,
    selectedSize = ""
  ) => {
    const token = getToken();

    if (!token) {
      alert("Please login first.");
      return false;
    }

    const existingItem = cart.find(
      (item) =>
        String(item._id || item.id) ===
          String(productId) &&
        item.selectedSize === selectedSize
    );

    if (!existingItem) return false;

    const newQuantity =
      Number(existingItem.quantity || 0) + 1;

    // Optimistic UI update
    setCart((previous) =>
      previous.map((item) =>
        String(item._id || item.id) ===
            String(productId) &&
        item.selectedSize === selectedSize
          ? {
              ...item,
              quantity: newQuantity,
            }
          : item
      )
    );

    try {
      const response = await fetch(
        `${API_URL}/${productId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            quantity: newQuantity,
            selectedSize,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Increase quantity failed:",
          data
        );

        await fetchCart();

        return false;
      }

      await fetchCart();

      return true;
    } catch (error) {
      console.error(
        "Increase quantity error:",
        error
      );

      await fetchCart();

      return false;
    }
  };

  // DECREASE QUANTITY
  const decreaseQuantity = async (
    productId,
    selectedSize = ""
  ) => {
    const token = getToken();

    if (!token) {
      alert("Please login first.");
      return false;
    }

    const existingItem = cart.find(
      (item) =>
        String(item._id || item.id) ===
          String(productId) &&
        item.selectedSize === selectedSize
    );

    if (!existingItem) return false;

    const newQuantity = Math.max(
      1,
      Number(existingItem.quantity || 0) - 1
    );

    // Nothing to update
    if (
      Number(existingItem.quantity) ===
      newQuantity
    ) {
      return true;
    }

    // Optimistic UI update
    setCart((previous) =>
      previous.map((item) =>
        String(item._id || item.id) ===
            String(productId) &&
        item.selectedSize === selectedSize
          ? {
              ...item,
              quantity: newQuantity,
            }
          : item
      )
    );

    try {
      const response = await fetch(
        `${API_URL}/${productId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            quantity: newQuantity,
            selectedSize,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Decrease quantity failed:",
          data
        );

        await fetchCart();

        return false;
      }

      await fetchCart();

      return true;
    } catch (error) {
      console.error(
        "Decrease quantity error:",
        error
      );

      await fetchCart();

      return false;
    }
  };

  // CLEAR CART
  const clearCart = async () => {
    const token = getToken();

    if (!token) {
      setCart([]);
      return false;
    }

    // Optimistic UI update
    setCart([]);

    try {
      const response = await fetch(API_URL, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Clear cart failed:",
          data
        );

        await fetchCart();

        return false;
      }

      setCart([]);

      return true;
    } catch (error) {
      console.error(
        "Clear cart error:",
        error
      );

      await fetchCart();

      return false;
    }
  };

  // CART COUNT
  const cartCount = cart.reduce(
    (total, item) =>
      total + Number(item.quantity || 0),
    0
  );

  // CART TOTAL
  const cartTotal = cart.reduce(
    (total, item) =>
      total +
      Number(item.price || 0) *
        Number(item.quantity || 0),
    0
  );

  // CHECK PRODUCT IN CART
  const isInCart = (
    productId,
    selectedSize = ""
  ) => {
    return cart.some(
      (item) =>
        String(item._id || item.id) ===
          String(productId) &&
        item.selectedSize === selectedSize
    );
  };

  const value = useMemo(
    () => ({
      cart,
      cartCount,
      cartTotal,
      loading,
      isInCart,
      addToCart,
      removeFromCart,
      increaseQuantity,
      decreaseQuantity,
      clearCart,
      fetchCart,
    }),
    [
      cart,
      cartCount,
      cartTotal,
      loading,
    ]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return context;
};

export default CartContext;