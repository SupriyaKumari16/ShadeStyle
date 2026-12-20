
import React from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

const OrderSuccess = () => {
  const navigate = useNavigate();

  const savedOrder = localStorage.getItem("shadestyle_order");

  let order = null;

  try {
    order = savedOrder ? JSON.parse(savedOrder) : null;
  } catch (error) {
    console.error("Invalid saved order:", error);
  }

  if (!order) {
    return (
      <Page>
        <Card>
          <Icon>🛍️</Icon>

          <Title>No Order Found</Title>

          <Text>
            There is no recent order available.
          </Text>

          <Button onClick={() => navigate("/")}>
            CONTINUE SHOPPING
          </Button>
        </Card>
      </Page>
    );
  }

  const paymentMethod = (
    order.paymentMethod || ""
  ).toUpperCase();

  const isCOD = paymentMethod === "COD";

  const paymentStatus = (
    order.paymentStatus || (isCOD ? "PENDING" : "PAID")
  ).toUpperCase();

  const deliveryAddress = order.deliveryAddress;

  const items = order.items || [];

  const totalAmount = Number(
    order.totalAmount ?? order.amount ?? 0
  );

  return (
    <Page>
      <Card>
        <Icon>✓</Icon>

        <Title>
          Order Placed Successfully!
        </Title>

        <Text>
          Thank you for shopping with ShadeStyle.
          Your order has been placed successfully.
        </Text>

        {/* ORDER DETAILS */}

        <Details>
          <OrderInfo>
            <span>Order ID</span>
            <strong>{order.orderId || `SS${order.id}`}</strong>
          </OrderInfo>

          <OrderInfo>
            <span>Payment Method</span>
            <strong>
              {isCOD
                ? "Cash on Delivery"
                : paymentMethod || "Online Payment"}
            </strong>
          </OrderInfo>

          <OrderInfo>
            <span>Payment Status</span>
            <Status $pending={paymentStatus !== "PAID"}>
              {paymentStatus}
            </Status>
          </OrderInfo>

          <OrderInfo>
            <span>Order Status</span>
            <strong>{order.status || "PLACED"}</strong>
          </OrderInfo>

          <OrderInfo>
            <span>Total Amount</span>
            <strong>
              ₹{totalAmount.toLocaleString("en-IN")}
            </strong>
          </OrderInfo>
        </Details>

        {/* DELIVERY ADDRESS */}

        {deliveryAddress && (
          <Section>
            <SectionTitle>Delivery Address</SectionTitle>

            <AddressBox>
              <strong>{deliveryAddress.name}</strong>

              <Text>
                {deliveryAddress.addressLine ||
                  deliveryAddress.address_line}
                {deliveryAddress.locality &&
                  `, ${deliveryAddress.locality}`}
                {deliveryAddress.landmark &&
                  `, ${deliveryAddress.landmark}`}
                {deliveryAddress.city &&
                  `, ${deliveryAddress.city}`}
                {deliveryAddress.state &&
                  `, ${deliveryAddress.state}`}
                {deliveryAddress.pincode &&
                  ` - ${deliveryAddress.pincode}`}
              </Text>

              <AddressPhone>
                Mobile: {deliveryAddress.mobile}
              </AddressPhone>
            </AddressBox>
          </Section>
        )}

        {/* ORDERED ITEMS */}

        {items.length > 0 && (
          <Section>
            <SectionTitle>
              Ordered Items ({items.length})
            </SectionTitle>

            <ItemsList>
              {items.map((item, index) => (
                <ItemRow
                  key={`${item._id || item.id || index}-${item.selectedSize || ""}`}
                >
                  <ItemDetails>
                    <ItemName>
                      {item.name || item.product_name}
                    </ItemName>

                    <ItemMeta>
                      Qty: {item.quantity || 1}
                      {item.selectedSize &&
                        ` | Size: ${item.selectedSize}`}
                    </ItemMeta>
                  </ItemDetails>

                  <ItemPrice>
                    ₹
                    {(
                      Number(item.price || 0) *
                      Number(item.quantity || 1)
                    ).toLocaleString("en-IN")}
                  </ItemPrice>
                </ItemRow>
              ))}
            </ItemsList>
          </Section>
        )}

        {/* COD MESSAGE */}

        {isCOD && (
          <CODMessage>
            You can pay in cash when your order is delivered.
          </CODMessage>
        )}

        {/* BUTTONS */}

        <ButtonGroup>
          <Button onClick={() => navigate("/account/orders")}>
            VIEW MY ORDERS
          </Button>

          <SecondaryButton onClick={() => navigate("/")}>
            CONTINUE SHOPPING
          </SecondaryButton>
        </ButtonGroup>
      </Card>
    </Page>
  );
};

// =====================================
// STYLED COMPONENTS
// =====================================

const Page = styled.div`
  min-height: 100vh;
  background: #eaf2ec;
  color: #123f3d;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 2rem;
`;

const Card = styled.div`
  width: min(550px, 100%);
  padding: 3rem 2rem;
  background: #f8f5ec;
  border: 1px solid rgba(18, 63, 61, 0.1);
  text-align: center;

  @media (max-width: 600px) {
    padding: 2rem 1.2rem;
  }
`;

const Icon = styled.div`
  width: 70px;
  height: 70px;
  margin: 0 auto 1.5rem;
  border-radius: 50%;
  background: #123f3d;
  color: #f8f5ec;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2.5rem;
`;

const Title = styled.h1`
  margin-bottom: 1rem;
  font-size: 1.8rem;

  @media (max-width: 600px) {
    font-size: 1.4rem;
  }
`;

const Text = styled.p`
  color: #5d7772;
  font-size: 0.9rem;
  line-height: 1.7;
`;

const Details = styled.div`
  margin-top: 1.8rem;
  padding: 1rem;
  background: #eaf2ec;
`;

const OrderInfo = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.8rem 0;
  border-bottom: 1px solid rgba(18, 63, 61, 0.1);
  text-align: left;
  font-size: 0.85rem;

  &:last-child {
    border-bottom: none;
  }

  span {
    color: #5d7772;
  }

  strong {
    color: #123f3d;
    text-align: right;
    overflow-wrap: anywhere;
  }
`;

const Status = styled.strong`
  color: ${(props) =>
    props.$pending ? "#b7791f" : "#247349"} !important;
`;

const Section = styled.div`
  margin-top: 1.8rem;
  text-align: left;
`;

const SectionTitle = styled.h3`
  margin-bottom: 0.9rem;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const AddressBox = styled.div`
  padding: 1rem;
  background: #eaf2ec;
  text-align: left;

  strong {
    color: #123f3d;
    font-size: 0.9rem;
  }
`;

const AddressPhone = styled.div`
  color: #123f3d;
  font-size: 0.8rem;
  font-weight: 700;
`;

const ItemsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

const ItemRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.9rem;
  background: #eaf2ec;
  text-align: left;
`;

const ItemDetails = styled.div`
  min-width: 0;
`;

const ItemName = styled.div`
  font-size: 0.85rem;
  font-weight: 800;
  color: #123f3d;
`;

const ItemMeta = styled.div`
  margin-top: 0.3rem;
  color: #5d7772;
  font-size: 0.75rem;
`;

const ItemPrice = styled.div`
  flex-shrink: 0;
  font-size: 0.85rem;
  font-weight: 800;
  color: #123f3d;
`;

const CODMessage = styled.div`
  margin-top: 1.5rem;
  padding: 1rem;
  background: #e0f1e7;
  color: #247349;
  font-size: 0.85rem;
  line-height: 1.6;
`;

const ButtonGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  margin-top: 1.8rem;
`;

const Button = styled.button`
  width: 100%;
  padding: 1rem 1.5rem;
  border: none;
  background: #123f3d;
  color: #f8f5ec;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;

  &:hover {
    background: #1c5753;
  }
`;

const SecondaryButton = styled.button`
  width: 100%;
  padding: 1rem 1.5rem;
  border: 1px solid #123f3d;
  background: transparent;
  color: #123f3d;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;

  &:hover {
    background: #eaf2ec;
  }
`;

export default OrderSuccess;
