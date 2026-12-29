import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { useCart } from "../context/CartContext";
import API_BASE_URL from "../config/api";

const API_URL = `${API_BASE_URL}/api`;

// LOAD RAZORPAY CHECKOUT SDK
const loadRazorpayScript = () => {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";

    script.onload = () => resolve(true);
    script.onerror = () =>
      reject(new Error("Razorpay SDK failed to load."));

    document.body.appendChild(script);
  });
};

const Payment = () => {
  const navigate = useNavigate();
  const { cart, cartTotal, clearCart } = useCart();

  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [isProcessing, setIsProcessing] = useState(false);

  // DELIVERY ADDRESS STATES
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);
  const [addressError, setAddressError] = useState("");

  // DELIVERY CALCULATION
  const deliveryCharge = cartTotal >= 999 ? 0 : 49;
  const totalAmount = cartTotal + deliveryCharge;

  // FETCH SAVED ADDRESSES
  useEffect(() => {
    const fetchAddresses = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setIsLoadingAddresses(false);
        return;
      }

      try {
        setIsLoadingAddresses(true);
        setAddressError("");

        const response = await fetch(`${API_URL}/addresses`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load saved addresses."
          );
        }

        const fetchedAddresses = (data.addresses || []).map((address) => ({
          id: address.id,
          name: address.name,
          mobile: address.mobile,
          pincode: address.pincode,
          locality: address.locality,
          state: address.state,
          city: address.city,
          addressLine: address.address_line,
          landmark: address.landmark,
          altPhone: address.alt_phone,
          addressType: address.address_type,
          isAccountDetails: address.is_account_details,
        }));

        setAddresses(fetchedAddresses);

        // ACCOUNT DETAILS ADDRESS FIRST
        const defaultAddress =
          fetchedAddresses.find((address) => address.isAccountDetails) ||
          fetchedAddresses[0];

        if (defaultAddress) {
          setSelectedAddressId(String(defaultAddress.id));
        }
      } catch (error) {
        console.error("Address loading error:", error);
        setAddressError(error.message);
      } finally {
        setIsLoadingAddresses(false);
      }
    };

    fetchAddresses();
  }, []);

  const selectedAddress = addresses.find(
    (address) => String(address.id) === String(selectedAddressId)
  );

  // SAVE ORDER AND NAVIGATE
  const saveOrderAndContinue = async (order, method) => {
    const orderId =
      order.orderId ||
      (order.id ? `SS${order.id}` : `SS${Date.now()}`);

    const amount = Number(
      order.totalAmount ?? order.amount ?? totalAmount
    );

    const savedOrder = {
      ...order,
      orderId,
      amount,
      totalAmount: amount,
      paymentMethod: method.toUpperCase(),
      items: order.items || cart,
      createdAt: order.createdAt || new Date().toISOString(),
    };

    localStorage.setItem(
      "shadestyle_order",
      JSON.stringify(savedOrder)
    );

    await clearCart();

    navigate("/order-success");
  };

  // MAIN PAYMENT HANDLER
  const handlePayment = async (event) => {
    event.preventDefault();

    if (isProcessing) return;

    // CHECK CART
    if (!cart.length) {
      alert("Your cart is empty.");
      navigate("/cart");
      return;
    }

    // CHECK LOGIN
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Please login before placing your order.");
      navigate("/auth");
      return;
    }

    // COD ADDRESS VALIDATION
    if (paymentMethod === "cod") {
      if (!selectedAddressId || !selectedAddress) {
        alert("Please select a delivery address before placing your order.");
        return;
      }
    }

    setIsProcessing(true);

    try {
      // =====================================
      // CASH ON DELIVERY
      // =====================================

      if (paymentMethod === "cod") {
        const response = await fetch(`${API_URL}/orders`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            paymentMethod: "cod",
            items: cart,
            addressId: selectedAddressId,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to place your COD order."
          );
        }

        const order = data.order || data;

        await saveOrderAndContinue(order, "cod");
        return;
      }

      // =====================================
      // ONLINE PAYMENT - RAZORPAY
      // =====================================

      // STEP 1: LOAD RAZORPAY
      await loadRazorpayScript();

      // STEP 2: CREATE ORDER ON BACKEND
      const createResponse = await fetch(
        `${API_URL}/payments/create-order`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            paymentMethod,
          }),
        }
      );

      const orderData = await createResponse.json();

      if (!createResponse.ok) {
        throw new Error(
          orderData.message || "Unable to create Razorpay order."
        );
      }

      const {
        keyId,
        razorpayOrderId,
        internalOrderId,
        amount,
        currency,
        totalAmount: serverTotal,
      } = orderData;

      if (!keyId || !razorpayOrderId || !amount) {
        throw new Error("Invalid Razorpay order response.");
      }

      // STEP 3: RAZORPAY CHECKOUT OPTIONS
      const options = {
        key: keyId,
        amount,
        currency: currency || "INR",
        name: "ShadeStyles",
        description: "ShadeStyles Order Payment",
        order_id: razorpayOrderId,

        theme: {
          color: "#123f3d",
        },

        handler: async (razorpayResponse) => {
          try {
            // STEP 4: VERIFY PAYMENT ON BACKEND
            const verifyResponse = await fetch(
              `${API_URL}/payments/verify-payment`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  razorpay_order_id:
                    razorpayResponse.razorpay_order_id,

                  razorpay_payment_id:
                    razorpayResponse.razorpay_payment_id,

                  razorpay_signature:
                    razorpayResponse.razorpay_signature,
                }),
              }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok) {
              throw new Error(
                verifyData.message || "Payment verification failed."
              );
            }

            // STEP 5: SAVE VERIFIED ORDER
            await saveOrderAndContinue(
              {
                id: internalOrderId,
                orderId: `SS${internalOrderId}`,
                totalAmount: serverTotal ?? totalAmount,
                amount: serverTotal ?? totalAmount,
                paymentStatus: "PAID",
                paymentId: razorpayResponse.razorpay_payment_id,
                items: cart,
                createdAt: new Date().toISOString(),
              },
              paymentMethod
            );
          } catch (error) {
            console.error("Payment verification error:", error);
            alert(error.message || "Payment verification failed.");
            setIsProcessing(false);
          }
        },

        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          },
        },
      };

      // STEP 6: OPEN RAZORPAY POPUP
      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        console.error("Razorpay payment failed:", response.error);

        alert(
          response.error?.description ||
            "Payment failed. Please try again."
        );

        setIsProcessing(false);
      });

      razorpay.open();
    } catch (error) {
      console.error("Payment error:", error);
      alert(error.message || "Something went wrong.");
      setIsProcessing(false);
    }
  };

  return (
    <Page>
      <TopBar>
        <Logo onClick={() => navigate("/")}>ShadeStyle</Logo>
        <SecureText>🔒 Secure Payment</SecureText>
      </TopBar>

      <Main>
        <Heading>Complete Your Payment</Heading>

        <Layout>
          <LeftColumn>
            {/* DELIVERY ADDRESS */}
            <AddressCard>
              <AddressHeader>
                <CardTitle>Delivery Address</CardTitle>

                <AddAddressLink
                  type="button"
                  onClick={() => navigate("/account/addresses")}
                >
                  + Add Address
                </AddAddressLink>
              </AddressHeader>

              {isLoadingAddresses ? (
                <InfoText>Loading your saved addresses...</InfoText>
              ) : addressError ? (
                <InfoText>{addressError}</InfoText>
              ) : addresses.length === 0 ? (
                <EmptyAddress>
                  <p>No saved delivery address found.</p>
                  <AddAddressButton
                    type="button"
                    onClick={() => navigate("/account/addresses")}
                  >
                    Add Delivery Address
                  </AddAddressButton>
                </EmptyAddress>
              ) : (
                <AddressList>
                  {addresses.map((address) => (
                    <AddressOption
                      key={address.id}
                      $selected={
                        String(selectedAddressId) === String(address.id)
                      }
                      onClick={() =>
                        setSelectedAddressId(String(address.id))
                      }
                    >
                      <AddressRadio
                        type="radio"
                        name="deliveryAddress"
                        checked={
                          String(selectedAddressId) === String(address.id)
                        }
                        onChange={() =>
                          setSelectedAddressId(String(address.id))
                        }
                      />

                      <AddressContent>
                        <AddressName>
                          {address.name}

                          {address.isAccountDetails && (
                            <DefaultTag>DEFAULT</DefaultTag>
                          )}

                          {address.addressType && (
                            <AddressType>
                              {address.addressType}
                            </AddressType>
                          )}
                        </AddressName>

                        <AddressText>
                          {address.addressLine}
                          {address.locality && `, ${address.locality}`}
                          {address.landmark && `, ${address.landmark}`}
                          {address.city && `, ${address.city}`}
                          {address.state && `, ${address.state}`}
                          {address.pincode && ` - ${address.pincode}`}
                        </AddressText>

                        <AddressPhone>
                          Mobile: {address.mobile}
                        </AddressPhone>
                      </AddressContent>
                    </AddressOption>
                  ))}
                </AddressList>
              )}
            </AddressCard>

            {/* PAYMENT METHODS */}
            <PaymentCard>
              <CardTitle>Select Payment Method</CardTitle>

              {/* UPI */}
              <PaymentOption
                $selected={paymentMethod === "upi"}
                onClick={() => setPaymentMethod("upi")}
              >
                <Radio
                  type="radio"
                  checked={paymentMethod === "upi"}
                  onChange={() => setPaymentMethod("upi")}
                />

                <PaymentContent>
                  <PaymentTitle>UPI Payment</PaymentTitle>
                  <PaymentDescription>
                    Pay using Google Pay, PhonePe or Paytm
                  </PaymentDescription>
                </PaymentContent>
              </PaymentOption>

              {/* CARD */}
              <PaymentOption
                $selected={paymentMethod === "card"}
                onClick={() => setPaymentMethod("card")}
              >
                <Radio
                  type="radio"
                  checked={paymentMethod === "card"}
                  onChange={() => setPaymentMethod("card")}
                />

                <PaymentContent>
                  <PaymentTitle>Credit / Debit Card</PaymentTitle>
                  <PaymentDescription>
                    Visa, Mastercard, RuPay and more
                  </PaymentDescription>
                </PaymentContent>
              </PaymentOption>

              {/* NETBANKING */}
              <PaymentOption
                $selected={paymentMethod === "netbanking"}
                onClick={() => setPaymentMethod("netbanking")}
              >
                <Radio
                  type="radio"
                  checked={paymentMethod === "netbanking"}
                  onChange={() => setPaymentMethod("netbanking")}
                />

                <PaymentContent>
                  <PaymentTitle>Net Banking</PaymentTitle>
                  <PaymentDescription>
                    Pay securely through your bank
                  </PaymentDescription>
                </PaymentContent>
              </PaymentOption>

              {/* COD */}
              <PaymentOption
                $selected={paymentMethod === "cod"}
                onClick={() => setPaymentMethod("cod")}
              >
                <Radio
                  type="radio"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                />

                <PaymentContent>
                  <PaymentTitle>Cash on Delivery</PaymentTitle>
                  <PaymentDescription>
                    Pay when your order is delivered
                  </PaymentDescription>
                </PaymentContent>
              </PaymentOption>

              {paymentMethod !== "cod" && (
                <InfoText>
                  You will be redirected to Razorpay's secure checkout
                  to complete your payment. Available payment options
                  depend on your Razorpay configuration.
                </InfoText>
              )}

              {paymentMethod === "cod" && (
                <InfoText>
                  You will pay in cash when your order is delivered.
                  Your selected delivery address will be saved with
                  this order.
                </InfoText>
              )}

              <PayButton
                type="button"
                onClick={handlePayment}
                disabled={
                  isProcessing ||
                  (paymentMethod === "cod" &&
                    (isLoadingAddresses ||
                      !selectedAddress ||
                      addresses.length === 0))
                }
              >
                {isProcessing
                  ? "PROCESSING..."
                  : `PAY ₹${totalAmount.toLocaleString("en-IN")}`}
              </PayButton>
            </PaymentCard>
          </LeftColumn>

          {/* ORDER SUMMARY */}
          <SummaryCard>
            <CardTitle>Order Summary</CardTitle>

            {cart.map((item) => (
              <SummaryRow
                key={`${item._id || item.id}-${item.selectedSize}`}
              >
                <span>
                  {item.name} × {item.quantity}
                </span>

                <span>
                  ₹
                  {(
                    Number(item.price || 0) *
                    Number(item.quantity || 0)
                  ).toLocaleString("en-IN")}
                </span>
              </SummaryRow>
            ))}

            <Divider />

            <SummaryRow>
              <span>Subtotal</span>
              <span>₹{cartTotal.toLocaleString("en-IN")}</span>
            </SummaryRow>

            <SummaryRow>
              <span>Delivery Charges</span>
              <span>
                {deliveryCharge === 0
                  ? "FREE"
                  : `₹${deliveryCharge.toLocaleString("en-IN")}`}
              </span>
            </SummaryRow>

            <Divider />

            <TotalRow>
              <span>Total Amount</span>
              <span>₹{totalAmount.toLocaleString("en-IN")}</span>
            </TotalRow>

            <DemoNote>
              Secure payment powered by Razorpay Test Mode.
              No real money will be deducted during test transactions.
            </DemoNote>
          </SummaryCard>
        </Layout>
      </Main>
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
`;

const TopBar = styled.header`
  height: 76px;
  padding: 0 7%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8f5ec;
  border-bottom: 1px solid rgba(18, 63, 61, 0.12);

  @media (max-width: 600px) {
    padding: 0 5%;
  }
`;

const Logo = styled.div`
  font-size: 1.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  cursor: pointer;

  @media (max-width: 600px) {
    font-size: 1.35rem;
  }
`;

const SecureText = styled.div`
  color: #5d7772;
  font-size: 0.85rem;
  font-weight: 700;
`;

const Main = styled.main`
  width: min(1100px, 92%);
  margin: 2.5rem auto;
`;

const Heading = styled.h1`
  margin-bottom: 2rem;
  font-size: 2rem;

  @media (max-width: 600px) {
    font-size: 1.5rem;
  }
`;

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 370px;
  gap: 1.2rem;
  align-items: start;

  @media (max-width: 850px) {
    grid-template-columns: 1fr;
  }
`;

const LeftColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
`;

const AddressCard = styled.div`
  background: #f8f5ec;
  border: 1px solid rgba(18, 63, 61, 0.1);
  padding: 1.5rem;
`;

const AddressHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.2rem;
`;

const CardTitle = styled.h2`
  margin: 0 0 1.2rem;
  font-size: 1rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;

  ${AddressHeader} & {
    margin-bottom: 0;
  }
`;

const AddAddressLink = styled.button`
  border: none;
  background: transparent;
  color: #247349;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
`;

const AddAddressButton = styled.button`
  border: none;
  background: #123f3d;
  color: #f8f5ec;
  padding: 0.8rem 1rem;
  font-weight: 700;
  cursor: pointer;
`;

const EmptyAddress = styled.div`
  padding: 1rem;
  background: #eaf2ec;
  color: #5d7772;
  font-size: 0.85rem;

  p {
    margin-top: 0;
  }
`;

const AddressList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const AddressOption = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  padding: 1rem;
  border: 1px solid
    ${(props) => (props.$selected ? "#123f3d" : "#d0d8d3")};
  background: ${(props) =>
    props.$selected ? "#eaf2ec" : "#fffdf8"};
  cursor: pointer;
`;

const AddressRadio = styled.input`
  margin-top: 0.25rem;
  accent-color: #123f3d;
`;

const AddressContent = styled.div`
  flex: 1;
  min-width: 0;
`;

const AddressName = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  font-weight: 800;
`;

const DefaultTag = styled.span`
  padding: 0.2rem 0.4rem;
  background: #dcebe0;
  color: #247349;
  font-size: 0.6rem;
  letter-spacing: 0.05em;
`;

const AddressType = styled.span`
  padding: 0.2rem 0.4rem;
  background: #e5e9e5;
  color: #5d7772;
  font-size: 0.6rem;
  text-transform: uppercase;
`;

const AddressText = styled.p`
  margin: 0.5rem 0;
  color: #5d7772;
  font-size: 0.8rem;
  line-height: 1.6;
`;

const AddressPhone = styled.div`
  color: #123f3d;
  font-size: 0.75rem;
  font-weight: 700;
`;

const PaymentCard = styled.div`
  background: #f8f5ec;
  border: 1px solid rgba(18, 63, 61, 0.1);
  padding: 1.5rem;
`;

const SummaryCard = styled.div`
  background: #f8f5ec;
  border: 1px solid rgba(18, 63, 61, 0.1);
  padding: 1.5rem;
`;

const PaymentOption = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 1rem;
  margin-bottom: 0.7rem;
  border: 1px solid
    ${(props) => (props.$selected ? "#123f3d" : "#d0d8d3")};
  background: ${(props) =>
    props.$selected ? "#eaf2ec" : "#fffdf8"};
  cursor: pointer;
`;

const Radio = styled.input`
  margin-top: 0.2rem;
  accent-color: #123f3d;
`;

const PaymentContent = styled.div`
  flex: 1;
`;

const PaymentTitle = styled.div`
  font-size: 0.9rem;
  font-weight: 800;
`;

const PaymentDescription = styled.div`
  margin-top: 0.25rem;
  color: #6b7873;
  font-size: 0.75rem;
`;

const InfoText = styled.p`
  padding: 0.9rem;
  background: #eaf2ec;
  color: #5d7772;
  font-size: 0.8rem;
  line-height: 1.5;
`;

const PayButton = styled.button`
  width: 100%;
  margin-top: 1.5rem;
  padding: 1rem;
  border: none;
  background: #123f3d;
  color: #f8f5ec;
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;

  &:hover {
    background: #1c5753;
  }

  &:disabled {
    opacity: 0.7;
    cursor: not-allowed;
  }
`;

const SummaryRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
  color: #506762;
  font-size: 0.82rem;

  span:last-child {
    color: #123f3d;
    font-weight: 700;
    text-align: right;
  }
`;

const Divider = styled.div`
  height: 1px;
  margin: 1rem 0;
  background: rgba(18, 63, 61, 0.15);
`;

const TotalRow = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 1rem;
  font-weight: 800;
`;

const DemoNote = styled.div`
  margin-top: 1.5rem;
  padding: 0.8rem;
  background: #e0f1e7;
  color: #247349;
  font-size: 0.75rem;
  line-height: 1.5;
`;

export default Payment;

