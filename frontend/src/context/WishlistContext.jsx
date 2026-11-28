
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";

const WishlistContext = createContext(null);
const API_URL = "http://localhost:5000/api/wishlist";

export const WishlistProvider = ({ children }) => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(false);

  const getToken = () => localStorage.getItem("token");

  const getProductId = (product) =>
    product?._id ?? product?.id;

  // FETCH WISHLIST
  const fetchWishlist = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setWishlist([]);
      setLoading(false);
      return false;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Fetch wishlist failed:",
          response.status,
          data
        );

        // Don't erase saved UI state for a temporary auth/server error.
        return false;
      }

      setWishlist(
        Array.isArray(data.wishlist) ? data.wishlist : []
      );

      return true;
    } catch (error) {
      console.error("Fetch wishlist error:", error);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // INITIAL LOAD
  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  // REFRESH AFTER AUTH CHANGES
  useEffect(() => {
    const handleAuthChange = () => {
      fetchWishlist();
    };

    window.addEventListener("authChange", handleAuthChange);

    return () => {
      window.removeEventListener(
        "authChange",
        handleAuthChange
      );
    };
  }, [fetchWishlist]);

  // CHECK PRODUCT
  const isInWishlist = useCallback(
    (productId) =>
      wishlist.some(
        (item) =>
          String(item._id ?? item.id) === String(productId)
      ),
    [wishlist]
  );

  // ADD PRODUCT
  const addToWishlist = useCallback(
    async (product) => {
      const token = getToken();

      if (!token) {
        alert("Please login to add products to your wishlist.");
        return false;
      }

      const productId = getProductId(product);

      if (!productId) {
        console.error("Wishlist product ID is missing:", product);
        return false;
      }

      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId }),
        });

        const data = await response.json();

        if (!response.ok) {
          console.error("Add wishlist failed:", response.status, data);
          alert(data.message || "Failed to add product to wishlist");
          return false;
        }

        // Use the latest backend state after adding.
        await fetchWishlist();
        return true;
      } catch (error) {
        console.error("Add wishlist error:", error);
        alert("Unable to connect to server.");
        return false;
      }
    },
    [fetchWishlist]
  );

  // REMOVE PRODUCT
  const removeFromWishlist = useCallback(
    async (productId) => {
      const token = getToken();

      if (!token) {
        alert("Please login first.");
        return false;
      }

      try {
        const response = await fetch(
          `${API_URL}/${encodeURIComponent(productId)}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          console.error(
            "Remove wishlist failed:",
            response.status,
            data
          );
          alert(data.message || "Failed to remove product");
          return false;
        }

        await fetchWishlist();
        return true;
      } catch (error) {
        console.error("Remove wishlist error:", error);
        alert("Unable to connect to server.");
        return false;
      }
    },
    [fetchWishlist]
  );

  // TOGGLE PRODUCT
  const toggleWishlist = useCallback(
    async (product) => {
      const productId = getProductId(product);

      if (!productId) return false;

      if (isInWishlist(productId)) {
        return removeFromWishlist(productId);
      }

      return addToWishlist(product);
    },
    [isInWishlist, removeFromWishlist, addToWishlist]
  );

  const value = useMemo(
    () => ({
      wishlist,
      wishlistCount: wishlist.length,
      loading,
      isInWishlist,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      fetchWishlist,
    }),
    [
      wishlist,
      loading,
      isInWishlist,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      fetchWishlist,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);

  if (!context) {
    throw new Error(
      "useWishlist must be used inside WishlistProvider"
    );
  }

  return context;
};

export default WishlistContext;

