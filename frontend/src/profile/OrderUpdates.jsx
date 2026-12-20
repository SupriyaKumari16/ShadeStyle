
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";
import { getProductImages } from "../utils/productImages";

const API_URL = "http://localhost:5000/api";

const OrderUpdates = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FETCH ORDER FROM BACKEND
  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          navigate("/auth");
          return;
        }

        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/orders/${id}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to fetch order updates"
          );
        }

        setOrder(data.order);
      } catch (err) {
        console.error("Order updates error:", err);
        setError(err.message || "Unable to load order updates");
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchOrder();
  }, [id, navigate]);

  // LOADING
  if (loading) {
    return (
      <Page>
        <LoadingWrapper>
          <LoadingText>Loading order updates...</LoadingText>
        </LoadingWrapper>
      </Page>
    );
  }

  // ERROR
  if (error || !order) {
    return (
      <Page>
        <ErrorWrapper>
          <ErrorTitle>Unable to load order updates</ErrorTitle>
          <ErrorText>{error || "Order not found"}</ErrorText>

          <BackButton
            onClick={() => navigate("/orders")}
          >
            Back to My Orders
          </BackButton>
        </ErrorWrapper>
      </Page>
    );
  }

  // ORDER DATA
  const items = Array.isArray(order.items)
    ? order.items
    : [];

  const firstItem = items[0] || {};

  const orderId =
    order.orderId || `SS${order.id}`;

  const productName =
    firstItem.productName ||
    firstItem.product_name ||
    "Your Product";

  const selectedSize =
    firstItem.selectedSize ||
    firstItem.selected_size ||
    "—";

  const quantity = Number(firstItem.quantity || 1);

  const price = Number(firstItem.price || 0);

  const totalAmount = Number(
    order.totalAmount ??
    order.total_amount ??
    0
  );

  const status = String(
    order.status || "PLACED"
  ).toUpperCase();

  const isCancelled = status === "CANCELLED";
  const isReturned = status === "RETURNED";

  const statusLabels = {
    PLACED: "Order Placed",
    SHIPPED: "Shipped",
    OUT_FOR_DELIVERY: "Out for Delivery",
    DELIVERED: "Delivered",
    CANCELLED: "Order Cancelled",
    RETURNED: "Order Returned",
  };

  const displayStatus =
    statusLabels[status] || status;

  // DATE
  const formatDate = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const createdAt =
    order.createdAt || order.created_at;

  const orderDate = formatDate(createdAt);
  const orderTime = formatTime(createdAt);

  // PRODUCT IMAGE
  const getImage = (item) => {
    const imageName =
      item.productImage ||
      item.product_image ||
      item.image ||
      "";

    const images = getProductImages({
      images: Array.isArray(item.images)
        ? item.images
        : [],
      image: imageName,
    });

    return images[0] || "";
  };

  const productImage = getImage(firstItem);

  // TIMELINE
  const steps = [
    {
      status: "PLACED",
      title: "Order Confirmed",
      description: "Your order has been successfully placed.",
    },
    {
      status: "SHIPPED",
      title: "Shipped",
      description: "Your order has been shipped.",
    },
    {
      status: "OUT_FOR_DELIVERY",
      title: "Out for Delivery",
      description: "Your order is out for delivery.",
    },
    {
      status: "DELIVERED",
      title: "Delivered",
      description: "Your order has been delivered successfully.",
    },
  ];

  const currentStep = steps.findIndex(
    (step) => step.status === status
  );

  const isNormalStatus = currentStep !== -1;

  const timeline = isCancelled
    ? [
        {
          title: "Order Confirmed",
          description: "Your order was placed.",
          date: orderDate,
          time: orderTime,
          active: true,
        },
        {
          title: "Order Cancelled",
          description: "Your order has been cancelled.",
          date: "",
          time: "",
          active: true,
          cancelled: true,
        },
      ]
    : isReturned
    ? [
        {
          title: "Order Confirmed",
          description: "Your order was placed.",
          date: orderDate,
          time: orderTime,
          active: true,
        },
        {
          title: "Order Returned",
          description: "Your order has been marked as returned.",
          date: "",
          time: "",
          active: true,
          cancelled: true,
        },
      ]
    : steps.map((step, index) => ({
        title: step.title,
        description: step.description,
        date:
          index === 0
            ? orderDate
            : "",
        time:
          index === 0
            ? orderTime
            : "",
        active: index <= currentStep,
        pending: index > currentStep,
      }));

  const handleBack = () => {
    navigate(`/orders/${orderId}`);
  };

  return (
    <Page>
      <Main>
        {/* TOP BAR */}
        <TopBar>
          <BackButton onClick={handleBack}>
            ← Back to Order Details
          </BackButton>

          <CloseButton
            onClick={handleBack}
            whileHover={{
              rotate: 90,
              scale: 1.08,
            }}
            whileTap={{
              scale: 0.92,
            }}
          >
            ✕
          </CloseButton>
        </TopBar>

        {/* HEADER */}
        <Header>
          <div>
            <PageTitle>Order Updates</PageTitle>

            <PageSubtitle>
              Order ID: {orderId}
            </PageSubtitle>

            <StatusBadge $cancelled={isCancelled || isReturned}>
              {displayStatus}
            </StatusBadge>
          </div>

          <ProductMini>
            <MiniImage
              src={productImage || undefined}
              alt={productName}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />

            <div>
              <MiniProductName>
                {productName}
              </MiniProductName>

              <MiniProductMeta>
                Size: {selectedSize} · Qty: {quantity}
              </MiniProductMeta>
            </div>
          </ProductMini>
        </Header>

        {/* TIMELINE */}
        <TimelineCard>
          <TimelineHeading>
            Tracking Details
          </TimelineHeading>

          <Timeline>
            {timeline.map((update, index) => {
              const last = index === timeline.length - 1;

              return (
                <TimelineItem
                  key={`${update.title}-${index}`}
                  initial={{
                    opacity: 0,
                    x: -15,
                  }}
                  animate={{
                    opacity: 1,
                    x: 0,
                  }}
                  transition={{
                    duration: 0.45,
                    delay: index * 0.12,
                  }}
                >
                  <TimelineLeft>
                    <TimelineDot
                      $active={update.active}
                      $cancelled={update.cancelled}
                      $pending={update.pending}
                    >
                      {update.cancelled
                        ? "×"
                        : update.active
                        ? "✓"
                        : "•"}
                    </TimelineDot>

                    {!last && (
                      <TimelineLine
                        $cancelled={update.cancelled}
                        $active={update.active}
                      />
                    )}
                  </TimelineLeft>

                  <TimelineContent>
                    <UpdateHeading>
                      <UpdateTitle
                        $cancelled={update.cancelled}
                        $pending={update.pending}
                      >
                        {update.title}
                      </UpdateTitle>

                      {update.date && (
                        <UpdateDate>
                          {update.date}
                        </UpdateDate>
                      )}
                    </UpdateHeading>

                    <UpdateDescription>
                      {update.description}
                    </UpdateDescription>

                    {update.time && (
                      <UpdateTime>
                        {update.time}
                      </UpdateTime>
                    )}

                    {update.pending && (
                      <PendingText>
                        Awaiting this update
                      </PendingText>
                    )}
                  </TimelineContent>
                </TimelineItem>
              );
            })}
          </Timeline>

          {!isCancelled && !isReturned && (
            <TrackingNote>
              Order updates will appear here as your order
              progresses.
            </TrackingNote>
          )}
        </TimelineCard>

        {/* ORDER SUMMARY */}
        <SummaryCard>
          <SummaryTitle>Order Summary</SummaryTitle>

          {items.length === 0 ? (
            <SummaryMeta>
              No product information available.
            </SummaryMeta>
          ) : (
            items.map((item, index) => {
              const image = getImage(item);

              const name =
                item.productName ||
                item.product_name ||
                "Product";

              const size =
                item.selectedSize ||
                item.selected_size ||
                "—";

              return (
                <SummaryContent key={item.id || index}>
                  <SummaryImageWrapper>
                    {image ? (
                      <SummaryImage
                        src={image}
                        alt={name}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <ImageFallback>
                        Image unavailable
                      </ImageFallback>
                    )}
                  </SummaryImageWrapper>

                  <SummaryInfo>
                    <SummaryProduct>{name}</SummaryProduct>

                    <SummaryMeta>
                      Size: {size}
                    </SummaryMeta>

                    <SummaryMeta>
                      Quantity: {item.quantity || 1}
                    </SummaryMeta>

                    <SummaryPrice>
                      ₹
                      {Number(item.price || 0).toLocaleString("en-IN")}
                    </SummaryPrice>
                  </SummaryInfo>
                </SummaryContent>
              );
            })
          )}

          <SummaryTotal>
            <span>Order Total</span>
            <strong>
              ₹{totalAmount.toLocaleString("en-IN")}
            </strong>
          </SummaryTotal>
        </SummaryCard>
      </Main>
    </Page>
  );
};

export default OrderUpdates;

/* PAGE */
const Page = styled.div`
  min-height: 100vh;
  width: 100%;
  background: #f1f5f2;
  color: #123333;
  overflow-x: hidden;
`;

const Main = styled.main`
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 30px 25px 70px;
  box-sizing: border-box;

  @media (max-width: 600px) {
    padding: 20px 15px 50px;
  }
`;

/* TOP */
const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 25px;
`;

const BackButton = styled.button`
  border: none;
  background: transparent;
  color: #123333;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  padding: 8px 0;
`;

const CloseButton = styled(motion.button)`
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 50%;
  background: #123333;
  color: #e8e1d5;
  font-size: 18px;
  cursor: pointer;
`;

/* HEADER */
const Header = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  padding: 25px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 15px;

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: flex-start;
  }
`;

const PageTitle = styled.h1`
  margin: 0;
  color: #123333;
  font-size: 27px;
  font-weight: 700;

  @media (max-width: 600px) {
    font-size: 23px;
  }
`;

const PageSubtitle = styled.p`
  margin: 7px 0 0;
  color: #123333;
  opacity: 0.55;
  font-size: 13px;
`;

const StatusBadge = styled.span`
  display: inline-block;
  margin-top: 12px;
  padding: 7px 12px;
  border-radius: 5px;
  background: ${({ $cancelled }) =>
    $cancelled ? "#faeaea" : "#e4f3e9"};
  color: ${({ $cancelled }) =>
    $cancelled ? "#c04444" : "#159447"};
  font-size: 12px;
  font-weight: 600;
`;

const ProductMini = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 320px;
`;

const MiniImage = styled.img`
  width: 58px;
  height: 58px;
  object-fit: cover;
  border-radius: 4px;
  background: #d2e0dc;
`;

const MiniProductName = styled.div`
  color: #123333;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
`;

const MiniProductMeta = styled.div`
  margin-top: 4px;
  color: #123333;
  opacity: 0.55;
  font-size: 11px;
`;

/* TIMELINE */
const TimelineCard = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  padding: 30px 35px;

  @media (max-width: 600px) {
    padding: 25px 20px;
  }
`;

const TimelineHeading = styled.h2`
  margin: 0 0 28px;
  color: #123333;
  font-size: 19px;
  font-weight: 600;
`;

const Timeline = styled.div`
  width: 100%;
`;

const TimelineItem = styled(motion.div)`
  display: flex;
  gap: 18px;
`;

const TimelineLeft = styled.div`
  width: 22px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const TimelineDot = styled.div`
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 50%;

  background: ${({ $cancelled, $active, $pending }) =>
    $cancelled
      ? "#dc5555"
      : $active
      ? "#159447"
      : $pending
      ? "#d2e0dc"
      : "#159447"};

  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  z-index: 2;
`;

const TimelineLine = styled.div`
  width: 2px;
  flex: 1;
  min-height: 55px;

  background: ${({ $cancelled, $active }) =>
    $cancelled
      ? "#dc5555"
      : $active
      ? "#159447"
      : "#d2e0dc"};
`;

const TimelineContent = styled.div`
  padding-bottom: 35px;
  flex: 1;
  min-width: 0;
`;

const UpdateHeading = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
`;

const UpdateTitle = styled.h3`
  margin: 0;

  color: ${({ $cancelled, $pending }) =>
    $cancelled
      ? "#dc5555"
      : $pending
      ? "#9aa8a3"
      : "#123333"};

  font-size: 16px;
  font-weight: 600;
`;

const UpdateDate = styled.span`
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
`;

const UpdateDescription = styled.p`
  margin: 0 0 5px;
  color: #123333;
  font-size: 14px;
  line-height: 1.5;
`;

const UpdateTime = styled.p`
  margin: 0;
  color: #123333;
  opacity: 0.5;
  font-size: 12px;
`;

const PendingText = styled.p`
  margin: 7px 0 0;
  color: #9aa8a3;
  font-size: 12px;
`;

const TrackingNote = styled.div`
  margin-top: 5px;
  padding: 13px 15px;
  background: #f1f5f2;
  border-left: 3px solid #159447;
  color: #123333;
  font-size: 12px;
  line-height: 1.5;
`;

/* SUMMARY */
const SummaryCard = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  padding: 22px 25px;
  margin-top: 15px;
`;

const SummaryTitle = styled.h2`
  margin: 0 0 18px;
  color: #123333;
  font-size: 18px;
`;

const SummaryContent = styled.div`
  display: flex;
  gap: 18px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid rgba(18, 51, 51, 0.07);
`;

const SummaryImageWrapper = styled.div`
  width: 80px;
  height: 90px;
  flex-shrink: 0;
  overflow: hidden;
  background: #f1f5f2;
  border-radius: 4px;
`;

const SummaryImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const ImageFallback = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  text-align: center;
  color: #123333;
  font-size: 10px;
`;

const SummaryInfo = styled.div`
  min-width: 0;
`;

const SummaryProduct = styled.h3`
  margin: 0 0 8px;
  color: #123333;
  font-size: 15px;
`;

const SummaryMeta = styled.p`
  margin: 4px 0;
  color: #123333;
  opacity: 0.55;
  font-size: 12px;
`;

const SummaryPrice = styled.div`
  margin-top: 8px;
  color: #123333;
  font-size: 17px;
  font-weight: 700;
`;

const SummaryTotal = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 15px;
  padding-top: 18px;
  color: #123333;
  font-size: 14px;

  strong {
    font-size: 16px;
  }
`;

/* LOADING / ERROR */
const LoadingWrapper = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f1f5f2;
`;

const LoadingText = styled.p`
  color: #123333;
  font-size: 15px;
`;

const ErrorWrapper = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px;
  text-align: center;
  background: #f1f5f2;
`;

const ErrorTitle = styled.h2`
  margin: 0 0 10px;
  color: #123333;
  font-size: 22px;
`;

const ErrorText = styled.p`
  margin: 0 0 20px;
  color: #123333;
  opacity: 0.65;
  font-size: 14px;
`;
