
import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";
import { getProductImages } from "../utils/productImages";

const API = "http://localhost:5000/api/order-chat";
const INACTIVITY_LIMIT = 30 * 60 * 1000;

const OrderHelpChat = () => {
  const navigate = useNavigate();
  const { id, itemId } = useParams();

  const [product, setProduct] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [sessionId, setSessionId] = useState(null);

  const bottomRef = useRef(null);
  const inactivityTimer = useRef(null);

  const token = localStorage.getItem("token");

  // CLEAR INACTIVITY TIMER
  const clearInactivityTimer = () => {
    if (inactivityTimer.current) {
      clearTimeout(inactivityTimer.current);
      inactivityTimer.current = null;
    }
  };

  // START 30-MINUTE INACTIVITY TIMER
  const startInactivityTimer = () => {
    clearInactivityTimer();

    inactivityTimer.current = setTimeout(() => {
      setSessionExpired(true);
      setMessage("");
    }, INACTIVITY_LIMIT);
  };

  // CLEANUP TIMER
  useEffect(() => {
    return () => clearInactivityTimer();
  }, []);

  // LOAD PRODUCT AND CHAT HISTORY
  useEffect(() => {
    const fetchChat = async () => {
      if (!token) {
        navigate("/auth");
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API}/${id}/product/${itemId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load chat."
          );
        }

        setProduct(data.product);
        setMessages(data.messages || []);
        setSessionId(data.session.id);
        setSessionExpired(false);

        startInactivityTimer();
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchChat();

    return () => clearInactivityTimer();
  }, [id, itemId, navigate, token]);

  // SCROLL TO LATEST MESSAGE
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, sending]);

  // SEND MESSAGE
  const sendMessage = async (text = message) => {
    const cleanMessage = text.trim();

    if (!cleanMessage || sending || sessionExpired) return;

    try {
      setSending(true);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API}/${id}/product/${itemId}/message`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: cleanMessage,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Message could not be sent."
        );
      }

      // Update session if backend created a fresh one
      if (data.sessionId) {
        setSessionId(data.sessionId);
      }

      setMessages((previous) => [
        ...previous,
        {
          id: `user-${Date.now()}`,
          sender: "user",
          message: cleanMessage,
        },
        data.reply,
      ]);

      // Reset inactivity timer after successful message
      startInactivityTimer();
    } catch (err) {
      setMessage(cleanMessage);
      setError(err.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  // START FRESH CHAT AFTER EXPIRY
  const startNewChat = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API}/${id}/product/${itemId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to start new chat."
        );
      }

      setSessionId(data.session.id);
      setProduct(data.product);
      setMessages(data.messages || []);
      setMessage("");
      setSessionExpired(false);

      startInactivityTimer();
    } catch (err) {
      setError(err.message || "Unable to start new chat.");
    } finally {
      setLoading(false);
    }
  };

  // PRODUCT IMAGE
  const productImage = product
    ? getProductImages({
        images: [],
        image: product.product_image || "",
      })[0] || ""
    : "";

  // QUICK ACTIONS
  const quickActions = [
    "Where is my order?",
    "I want to cancel my order",
    "How can I return this product?",
    "I want a refund",
  ];

  // LOADING
  if (loading) {
    return (
      <Page>
        <CenterMessage>
          Opening your conversation...
        </CenterMessage>
      </Page>
    );
  }

  // SESSION EXPIRED
  if (sessionExpired) {
    return (
      <Page>
        <CenterMessage>
          <ExpiredIcon>◷</ExpiredIcon>

          <h2>Your chat session has expired</h2>

          <p>
            This conversation ended because of 30 minutes
            of inactivity.
          </p>

          <PrimaryButton onClick={startNewChat}>
            Start New Chat
          </PrimaryButton>

          <SecondaryButton
            onClick={() => navigate(`/orders/${id}`)}
          >
            Back to Order
          </SecondaryButton>

          {error && <ErrorText>{error}</ErrorText>}
        </CenterMessage>
      </Page>
    );
  }

  // ERROR
  if (error && !product) {
    return (
      <Page>
        <CenterMessage>
          <h2>Unable to load chat</h2>
          <p>{error}</p>

          <PrimaryButton
            onClick={() => navigate(`/orders/${id}`)}
          >
            Back to Order
          </PrimaryButton>
        </CenterMessage>
      </Page>
    );
  }

  return (
    <Page>
      <ChatWrapper>

        {/* HEADER */}
        <TopBar>
          <BackButton
            onClick={() => navigate(`/orders/${id}`)}
          >
            ←
          </BackButton>

          <BrandInfo>
            <BrandName>ShadeStyles</BrandName>
            <BrandSubtitle>
              ORDER HELP CENTRE
            </BrandSubtitle>
          </BrandInfo>

          <OnlineStatus>
            <OnlineDot />
            AI Assistant
          </OnlineStatus>
        </TopBar>

        {/* PRODUCT DETAILS */}
        <ProductCard>
          <ProductImageBox>
            {productImage ? (
              <img
                src={productImage}
                alt={product.product_name}
              />
            ) : (
              <ImageFallback>
                Product
              </ImageFallback>
            )}
          </ProductImageBox>

          <ProductInfo>
            <ProductName>
              {product.product_name}
            </ProductName>

            <ProductDetail>
              Order #{id} · Size:{" "}
              {product.selected_size || "—"}
            </ProductDetail>

            <ProductDetail>
              Qty: {product.quantity} · ₹
              {Number(product.price || 0).toLocaleString("en-IN")}
            </ProductDetail>

            <StatusText>
              {product.order_status}
            </StatusText>
          </ProductInfo>
        </ProductCard>

        {/* HEADING */}
        <ChatHeading>
          <h2>How can we help you?</h2>
          <p>
            We're here to make your shopping experience better.
          </p>
        </ChatHeading>

        {/* CHAT MESSAGES */}
        <ChatArea>
          <WelcomeMessage>
            <BotAvatar>SS</BotAvatar>

            <WelcomeBubble>
              <strong>
                Hi! Welcome to ShadeStyles Support.
              </strong>

              <p>
                I'm your order assistant. Ask me anything
                about this product or your order.
                How can I help you today?
              </p>
            </WelcomeBubble>
          </WelcomeMessage>

          {messages.map((item) => (
            <MessageRow
              key={item.id}
              $user={item.sender === "user"}
            >
              {item.sender !== "user" && (
                <BotAvatar>SS</BotAvatar>
              )}

              <MessageBubble
                $user={item.sender === "user"}
              >
                {item.message}
              </MessageBubble>
            </MessageRow>
          ))}

          {sending && (
            <MessageRow>
              <BotAvatar>SS</BotAvatar>
              <Typing>
                Assistant is typing...
              </Typing>
            </MessageRow>
          )}

          <div ref={bottomRef} />
        </ChatArea>

        {/* QUICK ACTIONS */}
        <QuickActionSection>
          <QuickTitle>QUICK HELP</QuickTitle>

          <QuickActions>
            {quickActions.map((action) => (
              <QuickButton
                key={action}
                disabled={sending}
                onClick={() => sendMessage(action)}
              >
                {action}
              </QuickButton>
            ))}
          </QuickActions>
        </QuickActionSection>

        {error && <ErrorText>{error}</ErrorText>}

        {/* MESSAGE INPUT */}
        <InputArea
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage();
          }}
        >
          <MessageInput
            value={message}
            onChange={(event) =>
              setMessage(event.target.value)
            }
            placeholder="Type your message here..."
            maxLength={2000}
            disabled={sending}
          />

          <SendButton
            type="submit"
            disabled={!message.trim() || sending}
          >
            {sending ? "..." : "Send"}
          </SendButton>
        </InputArea>

        <FooterText>
          ShadeStyles Customer Support · Your conversation
          is saved securely.
        </FooterText>

      </ChatWrapper>
    </Page>
  );
};

export default OrderHelpChat;

/* =========================================
   STYLES
========================================= */

const Page = styled.div`
  min-height: 100vh;
  background: #f1f5f2;
  padding: 35px 15px;
  box-sizing: border-box;
  color: #123333;

  @media (max-width: 600px) {
    padding: 15px 10px;
  }
`;

const ChatWrapper = styled.div`
  max-width: 850px;
  height: min(850px, calc(100vh - 70px));
  min-height: 620px;
  margin: auto;
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.1);
  box-shadow: 0 10px 40px rgba(18, 51, 51, 0.07);
  display: flex;
  flex-direction: column;
  overflow: hidden;

  @media (max-width: 600px) {
    height: calc(100vh - 30px);
    min-height: 0;
  }
`;

const TopBar = styled.div`
  min-height: 75px;
  padding: 12px 22px;
  display: flex;
  align-items: center;
  gap: 15px;
  background: #123333;
  color: white;
`;

const BackButton = styled.button`
  border: 0;
  background: transparent;
  color: white;
  font-size: 25px;
  cursor: pointer;
`;

const BrandInfo = styled.div`
  flex: 1;
`;

const BrandName = styled.div`
  font-family: Georgia, serif;
  font-size: 21px;
  letter-spacing: 1px;
`;

const BrandSubtitle = styled.div`
  font-size: 9px;
  letter-spacing: 2px;
  opacity: 0.7;
  margin-top: 3px;
`;

const OnlineStatus = styled.div`
  font-size: 11px;
  display: flex;
  align-items: center;
  gap: 7px;
`;

const OnlineDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #7de0a0;
`;

const ProductCard = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 22px;
  background: #f8faf8;
  border-bottom: 1px solid #e9eeea;
`;

const ProductImageBox = styled.div`
  width: 65px;
  height: 75px;
  flex-shrink: 0;
  background: #e9eeea;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const ImageFallback = styled.div`
  height: 100%;
  display: grid;
  place-items: center;
  font-size: 11px;
`;

const ProductInfo = styled.div`
  min-width: 0;
`;

const ProductName = styled.h3`
  margin: 0 0 5px;
  font-size: 14px;
  font-weight: 600;
`;

const ProductDetail = styled.p`
  margin: 3px 0;
  font-size: 11px;
  color: #777;
`;

const StatusText = styled.span`
  display: inline-block;
  margin-top: 6px;
  padding: 4px 9px;
  background: #e4f1e9;
  color: #247047;
  font-size: 10px;
  font-weight: 600;
`;

const ChatHeading = styled.div`
  padding: 20px 22px 12px;

  h2 {
    margin: 0 0 5px;
    font-family: Georgia, serif;
    font-size: 21px;
    font-weight: 500;
  }

  p {
    margin: 0;
    color: #888;
    font-size: 12px;
  }
`;

const ChatArea = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 15px 22px;
  display: flex;
  flex-direction: column;
  gap: 17px;
  background: #fff;
`;

const WelcomeMessage = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
`;

const BotAvatar = styled.div`
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #123333;
  color: white;
  font-family: Georgia, serif;
  font-size: 10px;
`;

const WelcomeBubble = styled.div`
  max-width: 80%;
  padding: 14px;
  background: #f1f5f2;
  color: #123333;
  font-size: 12px;
  line-height: 1.7;

  p {
    margin: 6px 0 0;
  }
`;

const MessageRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: ${({ $user }) =>
    $user ? "flex-end" : "flex-start"};
  gap: 10px;
`;

const MessageBubble = styled.div`
  max-width: 75%;
  padding: 13px 15px;
  background: ${({ $user }) =>
    $user ? "#123333" : "#f1f5f2"};
  color: ${({ $user }) => ($user ? "#fff" : "#123333")};
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Typing = styled.div`
  padding: 12px 15px;
  background: #f1f5f2;
  color: #777;
  font-size: 11px;
`;

const QuickActionSection = styled.div`
  padding: 13px 22px;
  border-top: 1px solid #edf0ed;
`;

const QuickTitle = styled.div`
  margin-bottom: 9px;
  color: #888;
  font-size: 9px;
  letter-spacing: 1.5px;
  font-weight: 700;
`;

const QuickActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
`;

const QuickButton = styled.button`
  padding: 8px 11px;
  border: 1px solid #dce6df;
  background: white;
  color: #123333;
  font-size: 10px;
  cursor: pointer;

  &:hover {
    background: #edf4ef;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ErrorText = styled.p`
  margin: 0;
  padding: 0 22px 8px;
  color: #c0392b;
  font-size: 11px;
`;

const InputArea = styled.form`
  display: flex;
  gap: 10px;
  padding: 15px 20px;
  border-top: 1px solid #e9eeea;
`;

const MessageInput = styled.input`
  flex: 1;
  min-width: 0;
  height: 45px;
  padding: 0 14px;
  border: 1px solid #dce5de;
  outline: none;
  font-size: 12px;

  &:focus {
    border-color: #123333;
  }
`;

const SendButton = styled.button`
  width: 75px;
  border: 0;
  background: #123333;
  color: white;
  font-size: 12px;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const FooterText = styled.div`
  padding: 0 15px 13px;
  text-align: center;
  color: #999;
  font-size: 9px;
`;

const CenterMessage = styled.div`
  min-height: 80vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 20px;
  text-align: center;

  h2 {
    color: #123333;
    font-family: Georgia, serif;
    font-weight: 500;
  }

  p {
    color: #777;
    font-size: 13px;
  }
`;

const ExpiredIcon = styled.div`
  width: 65px;
  height: 65px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #e4f1e9;
  color: #123333;
  font-size: 35px;
`;

const PrimaryButton = styled.button`
  padding: 12px 20px;
  border: 0;
  background: #123333;
  color: white;
  cursor: pointer;
  font-size: 12px;
`;

const SecondaryButton = styled.button`
  padding: 12px 20px;
  border: 1px solid #123333;
  background: white;
  color: #123333;
  cursor: pointer;
  font-size: 12px;
`;

