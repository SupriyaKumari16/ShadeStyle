
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";
import { getProductImages } from "../utils/productImages";

const MyOrderDetails = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  const [deliveryOpen, setDeliveryOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FETCH ORDER DETAILS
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
          `http://https://shadestyle.onrender.com/api/orders/${id}`,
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
            data.message || "Failed to fetch order"
          );
        }

        setOrder(data.order);
      } catch (err) {
        console.error("Get order details error:", err);
        setError(err.message || "Unable to load order details");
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
          <LoadingText>Loading order details...</LoadingText>
        </LoadingWrapper>
      </Page>
    );
  }

  // ERROR
  if (error || !order) {
    return (
      <Page>
        <ErrorWrapper>
          <ErrorTitle>Unable to load order</ErrorTitle>
          <ErrorText>{error || "Order not found"}</ErrorText>

          <BackButton
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate("/orders")}
          >
            Back to My Orders
          </BackButton>
        </ErrorWrapper>
      </Page>
    );
  }

  // ORDER DATA
  const items = Array.isArray(order.items) ? order.items : [];

  const statusMap = {
    PLACED: "Order Placed",
    SHIPPED: "Shipped",
    OUT_FOR_DELIVERY: "Out for Delivery",
    DELIVERED: "Delivered",
    CANCELLED: "Cancelled",
    RETURNED: "Returned",
  };

  const displayStatus =
    statusMap[order.status] || order.status || "Order Placed";

  const isDelivered = order.status === "DELIVERED";
  const isCancelled = order.status === "CANCELLED";
  const isReturned = order.status === "RETURNED";

  // DATE
  const formatDate = (dateValue) => {
    if (!dateValue) return "—";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const orderDate = formatDate(
    order.createdAt || order.created_at
  );

  // PRICE
  const subtotal = items.reduce(
    (total, item) =>
      total +
      Number(item.price || 0) *
        Number(item.quantity || 0),
    0
  );

  const deliveryCharge = Number(
    order.deliveryCharge ?? order.delivery_charge ?? 0
  );

  const totalAmount = Number(
    order.totalAmount ?? order.total_amount ?? subtotal + deliveryCharge
  );

  // PAYMENT
  const rawPaymentMethod = String(
    order.paymentMethod || order.payment_method || ""
  ).toLowerCase();

  const paymentMethodMap = {
    cod: "Cash on Delivery",
    upi: "UPI",
    card: "Card",
    netbanking: "Net Banking",
  };

  const paymentMethod =
    paymentMethodMap[rawPaymentMethod] ||
    order.paymentMethod ||
    order.payment_method ||
    "—";

  const rawPaymentStatus = String(
    order.paymentStatus || order.payment_status || ""
  ).toUpperCase();

  const paymentStatusText =
    rawPaymentMethod === "cod" && rawPaymentStatus === "PENDING"
      ? "Pay on delivery"
      : rawPaymentStatus === "PAID"
      ? "Paid"
      : rawPaymentStatus === "FAILED"
      ? "Payment failed"
      : "Pending";

  // DELIVERY ADDRESS
  let address = order.deliveryAddress || order.delivery_address || {};

  if (typeof address === "string") {
    try {
      address = JSON.parse(address);
    } catch {
      address = {};
    }
  }

  const addressLine =
    address.addressLine || address.address_line || "";

  const locality = address.locality || "";
  const landmark = address.landmark || "";
  const city = address.city || "";
  const state = address.state || "";
  const pincode = address.pincode || "";
  const customerName = address.name || "";
  const customerMobile = address.mobile || "";
  const addressType = address.addressType || address.address_type || "";

  const fullAddress = [
    addressLine,
    locality,
    landmark,
    city,
    state,
    pincode,
  ]
    .filter(Boolean)
    .join(", ");

  // PRODUCT IMAGE
  const resolveProductImage = (item) => {
    const imageName =
      item.productImage ||
      item.product_image ||
      item.image ||
      "";

    const images = getProductImages({
      images: Array.isArray(item.images) ? item.images : [],
      image: imageName,
    });

    return images[0] || "";
  };

  // ORDER TIMELINE
  const timelineSteps = [
    { status: "PLACED", title: "Order Placed" },
    { status: "SHIPPED", title: "Shipped" },
    { status: "OUT_FOR_DELIVERY", title: "Out for Delivery" },
    { status: "DELIVERED", title: "Delivered" },
  ];

  const currentStep = timelineSteps.findIndex(
    (step) => step.status === order.status
  );

  return (
    <Page>
      <Main>
        <Breadcrumb>
          <BreadcrumbItem onClick={() => navigate("/")}>
            Home
          </BreadcrumbItem>
          <Arrow>›</Arrow>

          <BreadcrumbItem onClick={() => navigate("/account")}>
            My Account
          </BreadcrumbItem>
          <Arrow>›</Arrow>

          <BreadcrumbItem onClick={() => navigate("/orders")}>
            My Orders
          </BreadcrumbItem>
          <Arrow>›</Arrow>

          <Current>{order.orderId || `SS${order.id}`}</Current>
        </Breadcrumb>

        <MainGrid>
          {/* LEFT COLUMN */}
          <LeftColumn>
            {items.map((item, index) => {
              const productImage = resolveProductImage(item);

              return (
                <ProductCard key={item.id || `${item.productId}-${index}`}>
                  <ProductHeader>
                    <ProductInformation>
                      <ProductName>
                        {item.productName || item.product_name}
                      </ProductName>

                      <ProductColor>
                        Size: {item.selectedSize || item.selected_size || "—"}
                      </ProductColor>

                      <Seller>Seller: ShadeStyle</Seller>

                      <ProductMeta>
                        Quantity: {item.quantity}
                      </ProductMeta>

                      <ProductPrice>
                        ₹{Number(item.price || 0).toLocaleString("en-IN")}
                      </ProductPrice>
                    </ProductInformation>

                    <ProductImageWrapper>
                      {productImage ? (
                        <ProductImage
                          src={productImage}
                          alt={item.productName || item.product_name || "Product"}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <ImageFallback>
                          Image unavailable
                        </ImageFallback>
                      )}
                    </ProductImageWrapper>
                  </ProductHeader>

                  {/* TIMELINE */}
                  <TimelineSection>
                    {isCancelled || isReturned ? (
                      <TimelineItem>
                        <TimelineDot $cancelled>
                          {isCancelled ? "✕" : "↩"}
                        </TimelineDot>

                        <TimelineContent>
                          <TimelineTitle>
                            {displayStatus}
                          </TimelineTitle>
                          <TimelineDate>{orderDate}</TimelineDate>
                        </TimelineContent>
                      </TimelineItem>
                    ) : (
                      timelineSteps.map((step, stepIndex) => {
                        const active =
                          currentStep >= 0 && stepIndex <= currentStep;

                        const isCurrent =
                          currentStep === stepIndex;

                        if (
                          currentStep === -1 &&
                          step.status !== "PLACED"
                        ) {
                          return null;
                        }

                        return (
                          <React.Fragment key={step.status}>
                            <TimelineItem>
                              <TimelineDot $active={active}>
                                {active ? "✓" : "•"}
                              </TimelineDot>

                              <TimelineContent>
                                <TimelineTitle>
                                  {step.title}
                                </TimelineTitle>

                                <TimelineDate>
                                  {active
                                    ? orderDate
                                    : isCurrent
                                    ? orderDate
                                    : "Pending"}
                                </TimelineDate>
                              </TimelineContent>
                            </TimelineItem>

                            {stepIndex < timelineSteps.length - 1 &&
                              (currentStep >= stepIndex + 1) && (
                                <TimelineLine />
                              )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </TimelineSection>

                  <UpdatesButton
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() =>
                      navigate(
                        `/orders/${order.orderId || `SS${order.id}`}/updates`
                      )
                    }
                  >
                    See All Updates <span>›</span>
                  </UpdatesButton>

                  {isDelivered && (
                    <ReturnPolicy>
                      Check the return policy for this product.
                    </ReturnPolicy>
                  )}

                  <ChatSection>
                    <ChatButton
  whileHover={{ y: -2 }}
  whileTap={{ scale: 0.97 }}
  onClick={() =>
    navigate(
      `/orders/${order.orderId || `SS${order.id}`}/help/${item.id}`
    )
  }
>
  <ChatIcon>◯</ChatIcon>
  Chat with us
</ChatButton>
                  </ChatSection>
                </ProductCard>
              );
            })}

            {/* REVIEW */}
            {isDelivered && (
              <ReviewCard>
                <ReviewTitle>Rate your experience</ReviewTitle>

                <ReviewBox>
                  <ReviewHeader>
                    <ReviewIcon>♧</ReviewIcon>
                    <ReviewText>Write a product review</ReviewText>
                  </ReviewHeader>

                  <ReviewBottom>
                    <RatingText>Terrible</RatingText>

                    <Stars>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star key={star} $active={star === 1}>
                          ★
                        </Star>
                      ))}
                    </Stars>

                    <WriteReview
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        navigate(
                          `/orders/${order.orderId || `SS${order.id}`}/review`
                        )
                      }
                    >
                      ✎ Write review
                    </WriteReview>
                  </ReviewBottom>
                </ReviewBox>
              </ReviewCard>
            )}

            <OrderIdBox>
              Order #{order.orderId || `SS${order.id}`}

              <CopyButton
                onClick={() =>
                  navigator.clipboard?.writeText(
                    order.orderId || `SS${order.id}`
                  )
                }
              >
                ▣
              </CopyButton>
            </OrderIdBox>
          </LeftColumn>

          {/* RIGHT COLUMN */}
          <RightColumn>
            {/* DELIVERY DETAILS */}
            <InfoCard>
              <InfoHeader
                onClick={() => setDeliveryOpen(!deliveryOpen)}
              >
                <div>
                  <InfoTitle>Delivery details</InfoTitle>
                  <InfoSubtitle>
                    {isDelivered
                      ? "Delivered to you"
                      : isCancelled
                      ? "Order cancelled"
                      : isReturned
                      ? "Order returned"
                      : "Delivery information"}
                  </InfoSubtitle>
                </div>

                <Toggle>{deliveryOpen ? "⌃" : "⌄"}</Toggle>
              </InfoHeader>

              {deliveryOpen && (
                <DeliveryContent>
                  <DeliveryRow>
                    <DeliveryIcon>⌂</DeliveryIcon>

                    <DeliveryText>
                      <strong>Delivery Address</strong>
                      <span>
                        {fullAddress || "Address unavailable"}
                      </span>

                      {addressType && (
                        <AddressType>{addressType}</AddressType>
                      )}
                    </DeliveryText>
                  </DeliveryRow>

                  <DeliveryRow>
                    <DeliveryIcon>♙</DeliveryIcon>

                    <DeliveryText>
                      <strong>Customer</strong>
                      <span>{customerName || "Customer"}</span>
                      {customerMobile && (
                        <span>Mobile: {customerMobile}</span>
                      )}
                    </DeliveryText>
                  </DeliveryRow>
                </DeliveryContent>
              )}
            </InfoCard>

            {/* PRICE DETAILS */}
            <InfoCard>
              <InfoHeader
                onClick={() => setPriceOpen(!priceOpen)}
              >
                <div>
                  <InfoTitle>Price details</InfoTitle>
                  <InfoSubtitle>Order payment information</InfoSubtitle>
                </div>

                <Toggle>{priceOpen ? "⌃" : "⌄"}</Toggle>
              </InfoHeader>

              {priceOpen && (
                <PriceContent>
                  <PriceRow>
                    <span>Price ({items.length} items)</span>
                    <span>₹{subtotal.toLocaleString("en-IN")}</span>
                  </PriceRow>

                  <PriceRow>
                    <span>Delivery fees</span>
                    <span>
                      {deliveryCharge === 0
                        ? "FREE"
                        : `₹${deliveryCharge.toLocaleString("en-IN")}`}
                    </span>
                  </PriceRow>

                  <Divider />

                  <TotalRow>
                    <strong>Total amount</strong>
                    <strong>
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </strong>
                  </TotalRow>

                  <PaidBox>
                    <span>Payment method</span>
                    <strong>{paymentMethod}</strong>
                  </PaidBox>

                  <PaymentStatusBox
                    $paid={rawPaymentStatus === "PAID"}
                  >
                    <span>Payment status</span>
                    <strong>{paymentStatusText}</strong>
                  </PaymentStatusBox>

                  <InvoiceButton
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => window.print()}
                  >
                    ⇩ Download Invoice
                  </InvoiceButton>
                </PriceContent>
              )}
            </InfoCard>
          </RightColumn>
        </MainGrid>
      </Main>
    </Page>
  );
};

export default MyOrderDetails;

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
  max-width: 1250px;
  margin: 0 auto;
  padding: 30px 25px 70px;
  box-sizing: border-box;

  @media (max-width: 600px) {
    padding: 20px 15px 50px;
  }
`;

const Breadcrumb = styled.div`
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 18px;
  font-size: 12px;
  color: #123333;
  opacity: 0.65;
  flex-wrap: wrap;
`;

const BreadcrumbItem = styled.span`
  cursor: pointer;

  &:hover {
    opacity: 1;
  }
`;

const Arrow = styled.span`
  font-size: 17px;
  opacity: 0.5;
`;

const Current = styled.span`
  opacity: 0.55;
`;

const MainGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 350px;
  gap: 25px;
  align-items: start;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const LeftColumn = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const RightColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 15px;
  position: sticky;
  top: 20px;

  @media (max-width: 900px) {
    position: static;
  }
`;

const ProductCard = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  box-shadow: 0 3px 12px rgba(18, 51, 51, 0.06);
`;

const ProductHeader = styled.div`
  min-height: 170px;
  padding: 25px;
  box-sizing: border-box;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 25px;
  border-bottom: 1px solid rgba(18, 51, 51, 0.08);

  @media (max-width: 600px) {
    padding: 20px;
    min-height: 145px;
    gap: 15px;
  }
`;

const ProductInformation = styled.div`
  flex: 1;
  min-width: 0;
`;

const ProductName = styled.h1`
  margin: 0 0 10px;
  color: #123333;
  font-size: 20px;
  font-weight: 500;
  line-height: 1.4;

  @media (max-width: 600px) {
    font-size: 17px;
  }
`;

const ProductColor = styled.p`
  margin: 0 0 9px;
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
`;

const Seller = styled.p`
  margin: 0 0 7px;
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
`;

const ProductMeta = styled.p`
  margin: 0 0 10px;
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
`;

const ProductPrice = styled.div`
  color: #123333;
  font-size: 19px;
  font-weight: 700;
`;

const ProductImageWrapper = styled.div`
  width: 100px;
  height: 100px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #f1f5f2;
  border-radius: 4px;

  @media (max-width: 600px) {
    width: 75px;
    height: 85px;
  }
`;

const ProductImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const ImageFallback = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px;
  color: #123333;
  font-size: 11px;
  text-align: center;
  background: #f1f5f2;
`;

const TimelineSection = styled.div`
  padding: 25px;

  @media (max-width: 600px) {
    padding: 22px 20px;
  }
`;

const TimelineItem = styled.div`
  display: flex;
  align-items: center;
  gap: 17px;
`;

const TimelineDot = styled.div`
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;

  background: ${({ $active, $cancelled }) =>
    $cancelled ? "#e45c5c" : $active ? "#159447" : "#d2e0dc"};

  color: #fff;
  font-size: 12px;
  font-weight: 700;
`;

const TimelineLine = styled.div`
  width: 2px;
  height: 28px;
  background: #159447;
  margin-left: 9px;
  margin-top: 2px;
  margin-bottom: 2px;
`;

const TimelineContent = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const TimelineTitle = styled.span`
  color: #123333;
  font-size: 14px;
  font-weight: 500;
`;

const TimelineDate = styled.span`
  color: #123333;
  opacity: 0.55;
  font-size: 13px;
`;

const UpdatesButton = styled(motion.button)`
  border: none;
  background: transparent;
  color: #123333;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  padding: 0 25px 25px;
  display: flex;
  align-items: center;
  gap: 9px;
  text-align: left;

  span {
    font-size: 23px;
    line-height: 1;
  }
`;

const ReturnPolicy = styled.div`
  padding: 20px 25px;
  border-top: 1px solid rgba(18, 51, 51, 0.08);
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
`;

const ChatSection = styled.div`
  border-top: 1px solid rgba(18, 51, 51, 0.08);
  display: flex;
  justify-content: center;
  padding: 18px;
`;

const ChatButton = styled(motion.button)`
  border: none;
  background: transparent;
  color: #123333;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 9px;
`;

const ChatIcon = styled.span`
  font-size: 19px;
`;

const ReviewCard = styled.div`
  background: #fff;
  padding: 23px 18px;
  border: 1px solid rgba(18, 51, 51, 0.09);
  box-shadow: 0 3px 12px rgba(18, 51, 51, 0.06);
`;

const ReviewTitle = styled.h2`
  margin: 0 0 18px;
  color: #123333;
  font-size: 18px;
  font-weight: 600;
`;

const ReviewBox = styled.div`
  background: #f8faf8;
  border-radius: 15px;
  padding: 13px;
  border: 1px solid rgba(18, 51, 51, 0.05);
`;

const ReviewHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 13px;
  margin-bottom: 14px;
`;

const ReviewIcon = styled.span`
  color: #123333;
  font-size: 19px;
`;

const ReviewText = styled.span`
  color: #123333;
  font-size: 14px;
`;

const ReviewBottom = styled.div`
  min-height: 60px;
  padding: 10px;
  box-sizing: border-box;
  background: #fff;
  border-radius: 9px;
  display: flex;
  align-items: center;
  gap: 9px;

  @media (max-width: 550px) {
    flex-wrap: wrap;
  }
`;

const RatingText = styled.strong`
  color: #123333;
  font-size: 12px;
`;

const Stars = styled.div`
  display: flex;
  gap: 3px;
`;

const Star = styled.span`
  color: ${({ $active }) => ($active ? "#159447" : "#d9dddd")};
  font-size: 18px;
`;

const WriteReview = styled(motion.button)`
  margin-left: auto;
  padding: 9px 17px;
  border: 1px solid #123333;
  border-radius: 9px;
  background: #fff;
  color: #123333;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  @media (max-width: 550px) {
    margin-left: 0;
  }
`;

const OrderIdBox = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  padding: 18px;
  color: #123333;
  opacity: 0.65;
  font-size: 12px;
`;

const CopyButton = styled.button`
  border: none;
  background: transparent;
  color: #123333;
  cursor: pointer;
  margin-left: 5px;
`;

const InfoCard = styled.div`
  background: #fff;
  border: 1px solid rgba(18, 51, 51, 0.09);
  box-shadow: 0 3px 12px rgba(18, 51, 51, 0.06);
`;

const InfoHeader = styled.div`
  min-height: 82px;
  padding: 20px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  cursor: pointer;
`;

const InfoTitle = styled.h3`
  margin: 0 0 5px;
  color: #123333;
  font-family: Georgia, serif;
  font-size: 18px;
  font-weight: 700;
`;

const InfoSubtitle = styled.p`
  margin: 0;
  color: #123333;
  opacity: 0.6;
  font-size: 13px;
  line-height: 1.4;
`;

const Toggle = styled.div`
  width: 35px;
  height: 35px;
  flex-shrink: 0;
  border-radius: 9px;
  background: #f1f3f1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #123333;
  font-size: 18px;
`;

const DeliveryContent = styled.div`
  padding: 0 20px 20px;
  border-top: 1px solid rgba(18, 51, 51, 0.07);
`;

const DeliveryRow = styled.div`
  display: flex;
  gap: 13px;
  padding: 15px 0;
  border-bottom: 1px solid rgba(18, 51, 51, 0.06);

  &:last-child {
    border-bottom: none;
  }
`;

const DeliveryIcon = styled.div`
  width: 25px;
  flex-shrink: 0;
  color: #123333;
  font-size: 18px;
`;

const DeliveryText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;

  strong {
    color: #123333;
    font-size: 13px;
  }

  span {
    color: #123333;
    opacity: 0.65;
    font-size: 12px;
    line-height: 1.4;
  }
`;

const AddressType = styled.span`
  display: inline-block;
  width: fit-content;
  padding: 4px 9px;
  background: #f1f5f2;
  border-radius: 5px;
`;

const PriceContent = styled.div`
  padding: 0 20px 20px;
  border-top: 1px solid rgba(18, 51, 51, 0.07);
`;

const PriceRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 0;
  color: #123333;
  font-size: 13px;

  span:last-child {
    font-weight: 500;
  }
`;

const Divider = styled.div`
  border-top: 1px dashed rgba(18, 51, 51, 0.25);
  margin: 10px 0;
`;

const TotalRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 15px;
  padding: 8px 0 15px;
  color: #123333;
  font-size: 14px;
`;

const PaidBox = styled.div`
  padding: 13px;
  border: 1px solid rgba(18, 51, 51, 0.08);
  border-radius: 10px;
  display: flex;
  justify-content: space-between;
  gap: 15px;
  color: #123333;
  font-size: 12px;
  margin-bottom: 12px;

  span {
    opacity: 0.7;
  }

  strong {
    text-align: right;
  }
`;

const PaymentStatusBox = styled(PaidBox)`
  margin-top: 0;
  color: ${({ $paid }) => ($paid ? "#159447" : "#a16b19")};
`;

const InvoiceButton = styled(motion.button)`
  width: 100%;
  height: 48px;
  border: 1px solid rgba(18, 51, 51, 0.12);
  border-radius: 11px;
  background: #fff;
  color: #123333;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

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

const BackButton = styled(motion.button)`
  border: 1px solid #123333;
  border-radius: 10px;
  background: #fff;
  color: #123333;
  padding: 11px 18px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

