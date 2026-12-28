
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styled, { keyframes } from "styled-components";
import { AnimatePresence, motion } from "framer-motion";

import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { getProductImage } from "../utils/productImages";

// API CONFIGURATION
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://https://shadestyle.onrender.com/api"
).replace(/\/+$/, "");

const API_URL = `${API_BASE_URL}/style-agent/chat`;

const SHEDI_STORAGE_KEY = "shedi_chat_session";

const COLORS = {
  teal: "#082C2C",
  ivory: "#F8F5EC",
  rose: "#D8A6B8",
  gold: "#C9A46A",
  muted: "#9AAFA8",
};

// TYPING ANIMATION
const typing = keyframes`
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: .45;
  }

  30% {
    transform: translateY(-5px);
    opacity: 1;
  }
`;

// FLOATING CHAT BUTTON
const FloatingButton = styled(motion.button)`
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 9999;

  width: 66px;
  height: 66px;

  border: 1px solid ${COLORS.gold};
  border-radius: 50%;

  background: ${COLORS.teal};
  color: ${COLORS.ivory};

  box-shadow: 0 8px 30px rgba(8, 44, 44, 0.3);

  cursor: pointer;

  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;

  gap: 0;

  transition: transform .25s ease;

  &:hover {
    transform: translateY(-4px) scale(1.04);
  }

  .letter {
    font-family: "Kaushan Script", cursive;
    font-size: 2rem;
    line-height: 1;
    color: ${COLORS.gold};
  }

  small {
    font-size: .48rem;
    letter-spacing: 2px;
    color: ${COLORS.ivory};
  }

  @media (max-width: 600px) {
    width: 58px;
    height: 58px;

    right: max(17px, env(safe-area-inset-right));
    bottom: max(18px, env(safe-area-inset-bottom));
  }
`;

// CHAT WINDOW
const ChatWindow = styled(motion.section)`
  position: fixed;
  z-index: 9998;

  right: 28px;
  bottom: 108px;

  width: min(390px, calc(100vw - 40px));
  height: min(620px, calc(100dvh - 135px));

  display: flex;
  flex-direction: column;

  overflow: hidden;

  border: 1px solid rgba(201, 164, 106, .55);
  border-radius: 20px;

  background: ${COLORS.ivory};

  box-shadow: 0 18px 60px rgba(8, 44, 44, .25);

  @media (max-width: 600px) {
    right: 10px;

    bottom: calc(86px + env(safe-area-inset-bottom));

    width: calc(100vw - 20px);

    height: min(650px, calc(100dvh - 105px));

    border-radius: 18px;
  }
`;

// CHAT HEADER
const Header = styled.header`
  flex-shrink: 0;

  padding: 17px 18px;

  display: flex;
  align-items: center;
  justify-content: space-between;

  color: ${COLORS.ivory};
  background: ${COLORS.teal};

  border-bottom: 1px solid ${COLORS.gold};

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .monogram {
    width: 43px;
    height: 43px;

    flex-shrink: 0;

    display: grid;
    place-items: center;

    border: 1px solid ${COLORS.gold};
    border-radius: 50%;

    color: ${COLORS.gold};

    font-family: "Kaushan Script", cursive;
    font-size: 1.8rem;
  }

  h2 {
    margin: 0;

    font-family: "Kaushan Script", cursive;
    font-size: 1.55rem;
    font-weight: 400;
    letter-spacing: .5px;
  }

  p {
    margin: 3px 0 0;

    font-size: .62rem;
    letter-spacing: 1.5px;

    color: ${COLORS.muted};
  }

  button {
    border: 0;
    background: transparent;

    color: ${COLORS.ivory};

    font-size: 1.5rem;

    cursor: pointer;
    padding: 4px 8px;
  }

  @media (max-width: 380px) {
    padding: 13px;

    .brand {
      gap: 8px;
    }

    p {
      font-size: .53rem;
      letter-spacing: 1px;
    }
  }
`;

// CHAT MESSAGES
const Messages = styled.div`
  flex: 1;
  min-height: 0;

  overflow-y: auto;

  padding: 18px 14px;

  display: flex;
  flex-direction: column;
  gap: 13px;

  scroll-behavior: smooth;

  &::-webkit-scrollbar {
    width: 5px;
  }

  &::-webkit-scrollbar-thumb {
    background: #c7d2ca;
    border-radius: 10px;
  }

  @media (max-width: 600px) {
    padding: 14px 10px;
  }
`;

const MessageRow = styled.div`
  display: flex;

  justify-content: ${(p) =>
    p.$user ? "flex-end" : "flex-start"};
`;

// MESSAGE BUBBLE
const Bubble = styled.div`
  max-width: 86%;

  padding: 11px 14px;

  border-radius: ${(p) =>
    p.$user
      ? "15px 15px 3px 15px"
      : "15px 15px 15px 3px"};

  background: ${(p) =>
    p.$user ? COLORS.teal : "#FFFFFF"};

  color: ${(p) =>
    p.$user ? COLORS.ivory : COLORS.teal};

  border: ${(p) =>
    p.$user
      ? "none"
      : "1px solid rgba(18,63,61,.1)"};

  font-size: .84rem;
  line-height: 1.55;

  white-space: pre-wrap;
  overflow-wrap: anywhere;

  box-shadow: 0 3px 12px rgba(8,44,44,.04);
`;

// TYPING INDICATOR
const TypingBubble = styled.div`
  display: flex;
  gap: 5px;
  align-items: center;

  padding: 13px 15px;

  background: white;
  border-radius: 14px;

  width: fit-content;

  span {
    width: 6px;
    height: 6px;

    border-radius: 50%;

    background: ${COLORS.teal};

    animation: ${typing} 1s infinite ease-in-out;
  }

  span:nth-child(2) {
    animation-delay: .15s;
  }

  span:nth-child(3) {
    animation-delay: .3s;
  }
`;

// PRODUCT GRID
const ProductList = styled.div`
  width: 100%;

  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));

  gap: 9px;
  margin-top: 10px;
`;

// PRODUCT CARD
const ProductCard = styled.article`
  min-width: 0;

  overflow: hidden;

  border: 1px solid rgba(18,63,61,.13);
  border-radius: 12px;

  background: #fff;

  .image-wrap {
    position: relative;

    aspect-ratio: .78;

    background: #f1eee5;

    cursor: pointer;
  }

  img {
    width: 100%;
    height: 100%;

    display: block;

    object-fit: cover;
  }

  .details {
    padding: 9px;
  }

  h4 {
    margin: 0 0 6px;

    color: ${COLORS.teal};

    font-size: .76rem;
    font-weight: 600;
    line-height: 1.35;

    overflow-wrap: anywhere;
  }

  .price {
    color: ${COLORS.teal};

    font-size: .8rem;
    font-weight: 700;
  }

  .rating {
    margin-top: 4px;

    color: #98733d;

    font-size: .68rem;
  }

  .sizes {
    margin-top: 5px;

    color: #71827b;

    font-size: .65rem;
  }

  button {
    width: 100%;

    margin-top: 8px;
    padding: 8px 5px;

    border: 0;
    border-radius: 7px;

    background: ${COLORS.teal};
    color: ${COLORS.ivory};

    font-size: .68rem;

    cursor: pointer;
  }

  button:disabled {
    opacity: .6;
    cursor: wait;
  }
`;

// MESSAGE INPUT
const Composer = styled.form`
  flex-shrink: 0;

  display: flex;
  align-items: flex-end;

  gap: 8px;

  padding: 12px;

  background: #fff;

  border-top: 1px solid rgba(18,63,61,.12);

  textarea {
    flex: 1;
    min-width: 0;

    max-height: 95px;

    resize: none;

    border: 1px solid #d9e0d9;
    border-radius: 12px;

    outline: none;

    padding: 11px 12px;

    font: inherit;
    font-size: .82rem;

    color: ${COLORS.teal};
    background: ${COLORS.ivory};
  }

  textarea:focus {
    border-color: ${COLORS.gold};
  }

  button {
    width: 42px;
    height: 42px;

    flex-shrink: 0;

    border: 0;
    border-radius: 12px;

    background: ${COLORS.teal};
    color: ${COLORS.ivory};

    font-size: 1.1rem;

    cursor: pointer;
  }

  button:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
`;

// FOOTER
const FooterNote = styled.div`
  flex-shrink: 0;

  padding: 0 12px 9px;

  background: #fff;

  text-align: center;

  color: #87968f;

  font-size: .62rem;
`;

// INITIAL MESSAGE
const initialMessage = {
  role: "assistant",
  text: "Hello, lovely! I'm SHEDI, your personal fashion stylist. ✨ Tell me where you're going, what style you love, or your budget. Let's find a look that feels like YOU!",
  products: [],
};

// DETECT COLLECTION
function getCollection(pathname) {
  if (pathname.includes("/collections/traditional")) {
    return "traditional";
  }

  if (pathname.includes("/collections/trendy")) {
    return "trendy";
  }

  if (pathname.includes("/collections/jewellery")) {
    return "jewellery";
  }

  return null;
}

// PRODUCT ID
function getProductId(product) {
  return product?.id ?? product?._id;
}

// RESTORE CHAT HISTORY
function getSavedChat() {
  try {
    const saved = localStorage.getItem(SHEDI_STORAGE_KEY);

    if (!saved) {
      return null;
    }

    const parsed = JSON.parse(saved);

    if (
      !parsed ||
      !Array.isArray(parsed.messages) ||
      parsed.messages.length === 0
    ) {
      return null;
    }

    return parsed;
  } catch (error) {
    console.error("Unable to restore SHEDI chat:", error);

    return null;
  }
}

// MAIN SHEDI COMPONENT
export default function SHEDIChat() {
  const location = useLocation();
  const navigate = useNavigate();

  const { addToCart } = useCart();

  const { isInWishlist, toggleWishlist } = useWishlist();

  const collection = getCollection(location.pathname);

  const [isOpen, setIsOpen] = useState(false);

  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState(() => {
    const saved = getSavedChat();

    return saved?.messages || [initialMessage];
  });

  const [sessionId, setSessionId] = useState(() => {
    const saved = getSavedChat();

    return saved?.sessionId || null;
  });

  const [loading, setLoading] = useState(false);

  const [cartLoading, setCartLoading] = useState(null);

  const messagesEndRef = useRef(null);

  // SAVE CHAT HISTORY
  useEffect(() => {
    try {
      localStorage.setItem(
        SHEDI_STORAGE_KEY,
        JSON.stringify({
          sessionId,
          messages,
        })
      );
    } catch (error) {
      console.error("Unable to save SHEDI chat:", error);
    }
  }, [sessionId, messages]);

  // SCROLL TO LATEST MESSAGE
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // SEND MESSAGE
  const sendMessage = async (event) => {
    event?.preventDefault();

    const text = message.trim();

    if (!text || loading) return;

    setMessage("");

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        text,
        products: [],
      },
    ]);

    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          message: text,
          collection,
          sessionId,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.message || "Unable to connect with SHEDI."
        );
      }

      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",

          text:
            data.reply ||
            "I'm here to help you find your style! ✨",

          products: Array.isArray(data.products)
            ? data.products
            : [],
        },
      ]);
    } catch (error) {
      console.error("SHEDI chat error:", error);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",

          text: "I'm having a little connection issue right now. Please try again in a moment. 💗",

          products: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // ADD PRODUCT TO CART
  const handleAddToCart = async (product) => {
    const productId = getProductId(product);

    if (!productId || cartLoading) return;

    setCartLoading(productId);

    try {
      const success = await addToCart(
        product,
        1,
        product.sizes?.[0] || ""
      );

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",

          text: success
            ? `${product.name} has been added to your cart. 💗`
            : "Please log in or try again to add this product to your cart.",

          products: [],
        },
      ]);
    } catch (error) {
      console.error("SHEDI cart error:", error);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",

          text: "I couldn't add that item right now. Please try again.",

          products: [],
        },
      ]);
    } finally {
      setCartLoading(null);
    }
  };

  // ADD / REMOVE WISHLIST
  const handleWishlist = (product) => {
    toggleWishlist(product);
  };

  // OPEN PRODUCT PAGE
  const openProduct = (product) => {
    const productId = getProductId(product);

    if (productId) {
      setIsOpen(false);

      navigate(`/product/${productId}`);
    }
  };

  // RENDER
  return (
    <>
      {/* FLOATING BUTTON */}

      <FloatingButton
        type="button"
        aria-label={
          isOpen ? "Close SHEDI stylist" : "Open SHEDI stylist"
        }
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
        whileTap={{ scale: 0.94 }}
        animate={{ y: [0, -3, 0] }}
        transition={{
          duration: 2.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <span className="letter">S</span>

        <small>SHEDI</small>
      </FloatingButton>

      {/* CHAT WINDOW */}

      <AnimatePresence>
        {isOpen && (
          <ChatWindow
            role="dialog"
            aria-label="SHEDI personal fashion stylist"
            aria-modal="false"
            initial={{
              opacity: 0,
              y: 25,
              scale: 0.96,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: 20,
              scale: 0.96,
            }}
            transition={{ duration: 0.22 }}
          >
            {/* HEADER */}

            <Header>
              <div className="brand">
                <div className="monogram">S</div>

                <div>
                  <h2>SHEDI</h2>

                  <p>YOUR PERSONAL FASHION STYLIST</p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close chat"
                onClick={() => setIsOpen(false)}
              >
                ×
              </button>
            </Header>

            {/* MESSAGES */}

            <Messages>
              {messages.map((item, index) => (
                <MessageRow
                  key={`${item.role}-${index}`}
                  $user={item.role === "user"}
                >
                  <div style={{ maxWidth: "100%" }}>
                    <Bubble $user={item.role === "user"}>
                      {item.text}
                    </Bubble>

                    {/* RECOMMENDED PRODUCTS */}

                    {item.products?.length > 0 && (
                      <ProductList>
                        {item.products.map((product) => {
                          const productId = getProductId(product);

                          const wished = isInWishlist(productId);

                          return (
                            <ProductCard key={productId}>
                              {/* PRODUCT IMAGE */}

                              <div
                                className="image-wrap"
                                onClick={() =>
                                  openProduct(product)
                                }
                                role="button"
                                tabIndex={0}
                                onKeyDown={(event) => {
                                  if (
                                    event.key === "Enter" ||
                                    event.key === " "
                                  ) {
                                    event.preventDefault();

                                    openProduct(product);
                                  }
                                }}
                              >
                                <img
                                  src={getProductImage(
                                    product.image
                                  )}
                                  alt={product.name || "Product"}
                                  loading="lazy"
                                />
                              </div>

                              {/* PRODUCT DETAILS */}

                              <div className="details">
                                <h4>{product.name}</h4>

                                <div className="price">
                                  ₹
                                  {Number(
                                    product.price
                                  ).toLocaleString("en-IN")}
                                </div>

                                {product.rating != null && (
                                  <div className="rating">
                                    ★ {product.rating}
                                  </div>
                                )}

                                {product.sizes?.length > 0 && (
                                  <div className="sizes">
                                    Sizes:{" "}
                                    {product.sizes.join(", ")}
                                  </div>
                                )}

                                {/* WISHLIST */}

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleWishlist(product)
                                  }
                                >
                                  {wished
                                    ? "♥ Wishlisted"
                                    : "♡ Add to Wishlist"}
                                </button>

                                {/* ADD TO CART */}

                                <button
                                  type="button"
                                  disabled={
                                    cartLoading === productId
                                  }
                                  onClick={() =>
                                    handleAddToCart(product)
                                  }
                                >
                                  {cartLoading === productId
                                    ? "Adding..."
                                    : "Add to Cart"}
                                </button>

                                {/* VIEW PRODUCT */}

                                <button
                                  type="button"
                                  onClick={() =>
                                    openProduct(product)
                                  }
                                >
                                  View Product
                                </button>
                              </div>
                            </ProductCard>
                          );
                        })}
                      </ProductList>
                    )}
                  </div>
                </MessageRow>
              ))}

              {/* TYPING INDICATOR */}

              {loading && (
                <MessageRow>
                  <TypingBubble>
                    <span />
                    <span />
                    <span />
                  </TypingBubble>
                </MessageRow>
              )}

              <div ref={messagesEndRef} />
            </Messages>

            {/* MESSAGE INPUT */}

            <Composer onSubmit={sendMessage}>
              <textarea
                rows={1}
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();

                    sendMessage(event);
                  }
                }}
                placeholder="Tell SHEDI what you're looking for..."
                aria-label="Message SHEDI"
              />

              <button
                type="submit"
                disabled={!message.trim() || loading}
                aria-label="Send message"
              >
                ➤
              </button>
            </Composer>

            {/* FOOTER */}

            <FooterNote>
              Made with love by SHEDI · Style with Confidence ✨
            </FooterNote>
          </ChatWindow>
        )}
      </AnimatePresence>
    </>
  );
}


