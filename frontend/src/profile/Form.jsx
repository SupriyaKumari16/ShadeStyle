
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import styled from "styled-components";

const PINCODE_API =
  "https://akshaysanmukhani.github.io/india-pincode-api/pincodes";

const Form = ({
  onSave,
  onCancel,
  defaultValues,
  verified,
  onChangeMobile,
}) => {
  const [formData, setFormData] = useState({
    name: "",
    mobile: "",
    pincode: "",
    locality: "",
    address: "",
    city: "",
    state: "",
    landmark: "",
    altPhone: "",
    type: "Home",
  });

  const [pincodeStatus, setPincodeStatus] = useState("idle");
  const [pincodeMessage, setPincodeMessage] = useState("");

  // LOAD DEFAULT VALUES
  useEffect(() => {
    if (defaultValues) {
      setFormData({
        name: defaultValues.name || "",
        mobile: defaultValues.mobile || "",
        pincode: defaultValues.pincode || "",
        locality: defaultValues.locality || "",
        address: defaultValues.address || "",
        city: defaultValues.city || "",
        state: defaultValues.state || "",
        landmark: defaultValues.landmark || "",
        altPhone: defaultValues.altPhone || "",
        type: defaultValues.type || "Home",
      });
    }
  }, [defaultValues]);

  // HANDLE INPUT CHANGES
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "pincode") {
      const cleanedPincode = value
        .replace(/\D/g, "")
        .slice(0, 6);

      setFormData((prev) => ({
        ...prev,
        pincode: cleanedPincode,
        city: "",
        state: "",
      }));

      setPincodeStatus("idle");
      setPincodeMessage("");

      return;
    }

    if (name === "mobile" || name === "altPhone") {
      const cleanedMobile = value
        .replace(/\D/g, "")
        .slice(0, 10);

      setFormData((prev) => ({
        ...prev,
        [name]: cleanedMobile,
      }));

      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // AUTOMATIC PINCODE VERIFICATION
  useEffect(() => {
    const pincode = formData.pincode;

    if (pincode.length !== 6) {
      setPincodeStatus("idle");
      setPincodeMessage("");
      return;
    }

    const controller = new AbortController();

    const fetchPincodeDetails = async () => {
      try {
        setPincodeStatus("loading");
        setPincodeMessage("Fetching city and state...");

        const response = await fetch(
          `${PINCODE_API}/${pincode}.json`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("Pincode not found");
        }

        const data = await response.json();

        if (!data?.state || !data?.district) {
          throw new Error("Invalid pincode data");
        }

        const city = data.district
          .toLowerCase()
          .replace(/\b\w/g, (char) => char.toUpperCase());

        const state = data.state
          .toLowerCase()
          .replace(/\b\w/g, (char) => char.toUpperCase());

        setFormData((prev) => ({
          ...prev,
          city,
          state,
        }));

        setPincodeStatus("valid");
        setPincodeMessage("Pincode verified");
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Pincode lookup error:", error);

        setFormData((prev) => ({
          ...prev,
          city: "",
          state: "",
        }));

        setPincodeStatus("invalid");
        setPincodeMessage(
          "Unable to verify pincode. Please try again."
        );
      }
    };

    fetchPincodeDetails();

    return () => {
      controller.abort();
    };
  }, [formData.pincode]);

  // HANDLE FORM SUBMISSION
  const handleSubmit = (e) => {
    e.preventDefault();

    if (
      !formData.name.trim() ||
      !formData.mobile.trim() ||
      !formData.address.trim()
    ) {
      alert("⚠ Please fill required fields!");
      return;
    }

    if (formData.mobile.length !== 10) {
      alert(
        "⚠ Please enter a valid 10-digit Indian mobile number."
      );
      return;
    }

    if (!/^[6-9]\d{9}$/.test(formData.mobile)) {
      alert(
        "⚠ Indian mobile number must start with 6, 7, 8 or 9."
      );
      return;
    }

    if (
      formData.altPhone &&
      !/^[6-9]\d{9}$/.test(formData.altPhone)
    ) {
      alert(
        "⚠ Please enter a valid 10-digit alternate mobile number."
      );
      return;
    }

    if (formData.pincode.length !== 6) {
      alert("⚠ Please enter a valid 6-digit pincode.");
      return;
    }

    if (pincodeStatus === "invalid") {
      alert(
        "⚠ Pincode verification failed. Please check your pincode."
      );
      return;
    }

    if (pincodeStatus === "loading") {
      alert(
        "⚠ Please wait while the pincode is being verified."
      );
      return;
    }

    if (!formData.city || !formData.state) {
      alert("⚠ City and State could not be verified.");
      return;
    }

    onSave(formData);
  };

  const title = defaultValues
    ? "Edit Details"
    : "Add Details";

  return (
    <Overlay
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <ModalBox
        initial={{
          opacity: 0,
          scale: 0.9,
          y: 20,
        }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        exit={{
          opacity: 0,
          scale: 0.94,
          y: 15,
        }}
        transition={{
          duration: 0.55,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        {/* BACK BUTTON */}

        <BackButton
          type="button"
          onClick={onCancel}
          whileHover={{
            x: -3,
            scale: 1.08,
          }}
          whileTap={{
            scale: 0.85,
          }}
        >
          ←
        </BackButton>

        {/* TITLE */}

        <Title
          initial={{
            opacity: 0,
            y: -20,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 0.55,
            delay: 0.1,
          }}
        >
          {title}
        </Title>

        <FormElement onSubmit={handleSubmit}>

          {/* NAME */}

          <InputGroup
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 }}
          >
            <Label>Name</Label>

            <Input
              name="name"
              value={formData.name}
              onChange={handleChange}
              autoComplete="name"
            />
          </InputGroup>

          {/* MOBILE */}

          <InputGroup
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2 }}
          >
            <Label>
              Mobile Number

              {verified && (
                <Verified>✔ Verified</Verified>
              )}
            </Label>

            <Input
              name="mobile"
              value={formData.mobile}
              onChange={handleChange}
              inputMode="numeric"
              maxLength={10}
              autoComplete="tel"
              placeholder="Enter 10-digit mobile number"
            />

            {verified && (
              <ChangeButton
                type="button"
                onClick={onChangeMobile}
                whileTap={{ scale: 0.95 }}
              >
                Change
              </ChangeButton>
            )}
          </InputGroup>

          {/* PINCODE */}

          <InputGroup
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.25 }}
          >
            <Label>Pincode</Label>

            <Input
              name="pincode"
              value={formData.pincode}
              onChange={handleChange}
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter 6-digit pincode"
            />

            {pincodeMessage && (
              <PincodeMessage $status={pincodeStatus}>
                {pincodeStatus === "valid" && "✔ "}
                {pincodeStatus === "invalid" && "⚠ "}
                {pincodeMessage}
              </PincodeMessage>
            )}
          </InputGroup>

          {/* LOCALITY */}

          <InputGroup
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.3 }}
          >
            <Label>Locality</Label>

            <Input
              name="locality"
              value={formData.locality}
              onChange={handleChange}
              placeholder="Enter locality"
            />
          </InputGroup>

          {/* ADDRESS */}

          <InputGroup
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.35 }}
          >
            <Label>Address</Label>

            <Textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder="House no., street, building..."
            />
          </InputGroup>

          {/* CITY + STATE */}

          <InputRow
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.4 }}
          >
            <InputGroup>
              <Label>City</Label>

              <Input
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="Automatically filled"
              />
            </InputGroup>

            <InputGroup>
              <Label>State</Label>

              <Select
                name="state"
                value={formData.state}
                onChange={handleChange}
              >
                <option value="">--Select--</option>
                <option value="Andhra Pradesh">Andhra Pradesh</option>
                <option value="Arunachal Pradesh">Arunachal Pradesh</option>
                <option value="Assam">Assam</option>
                <option value="Bihar">Bihar</option>
                <option value="Chhattisgarh">Chhattisgarh</option>
                <option value="Goa">Goa</option>
                <option value="Gujarat">Gujarat</option>
                <option value="Haryana">Haryana</option>
                <option value="Himachal Pradesh">Himachal Pradesh</option>
                <option value="Jharkhand">Jharkhand</option>
                <option value="Karnataka">Karnataka</option>
                <option value="Kerala">Kerala</option>
                <option value="Madhya Pradesh">Madhya Pradesh</option>
                <option value="Maharashtra">Maharashtra</option>
                <option value="Manipur">Manipur</option>
                <option value="Meghalaya">Meghalaya</option>
                <option value="Mizoram">Mizoram</option>
                <option value="Nagaland">Nagaland</option>
                <option value="Odisha">Odisha</option>
                <option value="Punjab">Punjab</option>
                <option value="Rajasthan">Rajasthan</option>
                <option value="Sikkim">Sikkim</option>
                <option value="Tamil Nadu">Tamil Nadu</option>
                <option value="Telangana">Telangana</option>
                <option value="Tripura">Tripura</option>
                <option value="Uttar Pradesh">Uttar Pradesh</option>
                <option value="Uttarakhand">Uttarakhand</option>
                <option value="West Bengal">West Bengal</option>
                <option value="Andaman and Nicobar Islands">
                  Andaman and Nicobar Islands
                </option>
                <option value="Chandigarh">Chandigarh</option>
                <option value="Dadra and Nagar Haveli and Daman and Diu">
                  Dadra and Nagar Haveli and Daman and Diu
                </option>
                <option value="Delhi">Delhi</option>
                <option value="Jammu and Kashmir">
                  Jammu and Kashmir
                </option>
                <option value="Ladakh">Ladakh</option>
                <option value="Lakshadweep">Lakshadweep</option>
                <option value="Puducherry">Puducherry</option>
              </Select>
            </InputGroup>
          </InputRow>

          {/* SAVE */}

          <ButtonWrapper
            whileTap={{ scale: 0.97 }}
          >
            <SaveButton
              type="submit"
              disabled={pincodeStatus === "loading"}
            >
              {pincodeStatus === "loading"
                ? "VERIFYING PINCODE..."
                : "SAVE DETAILS"}
            </SaveButton>
          </ButtonWrapper>

        </FormElement>
      </ModalBox>
    </Overlay>
  );
};

export default Form;

/* =====================================================
   OVERLAY
===================================================== */

const Overlay = styled(motion.div)`
  position: fixed;
  inset: 0;

  width: 100vw;
  height: 100vh;

  background: rgba(8, 44, 44, 0.35);

  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);

  display: flex;
  justify-content: center;
  align-items: center;

  z-index: 9999;

  padding: 20px;
  box-sizing: border-box;

  overflow-y: auto;

  @media (max-width: 600px) {
    padding: 15px;
    align-items: center;
  }
`;

/* =====================================================
   MODAL
===================================================== */

const ModalBox = styled(motion.div)`
  width: 95%;
  max-width: 420px;

  max-height: 92vh;
  overflow-y: auto;

  background: ${({ theme }) =>
    theme.body || "#F1F5F2"};

  color: ${({ theme }) =>
    theme.text || "#123333"};

  padding: 28px;

  border-radius: 18px;

  position: relative;

  box-shadow: 0 8px 28px rgba(18, 51, 51, 0.2);

  box-sizing: border-box;

  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  @media (max-width: 600px) {
    width: 95%;
    padding: 26px 22px;
    border-radius: 17px;
    max-height: 90vh;
  }

  @media (max-width: 400px) {
    padding: 25px 18px;
  }
`;

/* =====================================================
   BACK BUTTON
===================================================== */

const BackButton = styled(motion.button)`
  position: absolute;

  left: 12px;
  top: 12px;

  background: transparent;
  border: none;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  font-size: 26px;

  cursor: pointer;
  padding: 2px 6px;

  z-index: 2;
`;

/* =====================================================
   TITLE
===================================================== */

const Title = styled(motion.h2)`
  text-align: center;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  font-size: 20px;
  font-weight: 600;

  margin: 0 30px 18px;

  line-height: 1.3;
`;

/* =====================================================
   FORM
===================================================== */

const FormElement = styled.form`
  width: 100%;
`;

/* =====================================================
   INPUT GROUP
===================================================== */

const InputGroup = styled(motion.div)`
  display: flex;
  flex-direction: column;

  margin-bottom: 14px;

  min-width: 0;
`;

/* =====================================================
   LABEL
===================================================== */

const Label = styled.label`
  color: ${({ theme }) =>
    theme.text || "#123333"};

  font-size: 14px;
  margin-bottom: 5px;
  font-weight: 500;
`;

/* =====================================================
   INPUT
===================================================== */

const Input = styled.input`
  width: 100%;

  padding: 12px;

  border: 1px solid
    ${({ theme }) =>
      theme.grey || "#D2E0DC"};

  border-radius: 10px;

  font-size: 14px;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  background: ${({ theme }) =>
    theme.body || "#F1F5F2"};

  outline: none;
  box-sizing: border-box;

  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease;

  &:focus {
    border-color: ${({ theme }) =>
      theme.text || "#123333"};

    box-shadow: 0 0 0 3px
      ${({ theme }) =>
        theme.textRgba
          ? `rgba(${theme.textRgba}, 0.08)`
          : "rgba(18, 51, 51, 0.08)"};
  }

  &::placeholder {
    color: ${({ theme }) =>
      theme.textRgba
        ? `rgba(${theme.textRgba}, 0.45)`
        : "rgba(18, 51, 51, 0.45)"};
  }
`;

/* =====================================================
   TEXTAREA
===================================================== */

const Textarea = styled.textarea`
  width: 100%;

  height: 80px;

  padding: 12px;

  border: 1px solid
    ${({ theme }) =>
      theme.grey || "#D2E0DC"};

  border-radius: 10px;

  font-size: 14px;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  background: ${({ theme }) =>
    theme.body || "#F1F5F2"};

  outline: none;
  resize: none;
  box-sizing: border-box;
  font-family: inherit;

  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease;

  &:focus {
    border-color: ${({ theme }) =>
      theme.text || "#123333"};

    box-shadow: 0 0 0 3px
      ${({ theme }) =>
        theme.textRgba
          ? `rgba(${theme.textRgba}, 0.08)`
          : "rgba(18, 51, 51, 0.08)"};
  }
`;

/* =====================================================
   CITY + STATE ROW
===================================================== */

const InputRow = styled(motion.div)`
  display: flex;

  gap: 12px;

  width: 100%;

  & > div {
    flex: 1;
  }

  @media (max-width: 420px) {
    flex-direction: column;
    gap: 0;
  }
`;

/* =====================================================
   SELECT
===================================================== */

const Select = styled.select`
  width: 100%;

  padding: 12px;

  border: 1px solid
    ${({ theme }) =>
      theme.grey || "#D2E0DC"};

  border-radius: 10px;

  font-size: 14px;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  background: ${({ theme }) =>
    theme.body || "#F1F5F2"};

  outline: none;
  box-sizing: border-box;
  cursor: pointer;

  &:focus {
    border-color: ${({ theme }) =>
      theme.text || "#123333"};
  }
`;

/* =====================================================
   PINCODE MESSAGE
===================================================== */

const PincodeMessage = styled.span`
  margin-top: 5px;

  font-size: 12px;
  font-weight: 600;

  color: ${({ $status, theme }) =>
    $status === "valid"
      ? "#27833f"
      : $status === "invalid"
      ? "#d83a3a"
      : theme.text || "#123333"};
`;

/* =====================================================
   VERIFIED
===================================================== */

const Verified = styled.span`
  color: #27833f;

  font-weight: 700;
  margin-left: 8px;

  font-size: 13px;
`;

/* =====================================================
   CHANGE MOBILE
===================================================== */

const ChangeButton = styled(motion.button)`
  align-self: flex-start;

  margin-top: 6px;
  padding: 6px 12px;

  font-size: 12px;

  color: ${({ theme }) =>
    theme.text || "#123333"};

  background: ${({ theme }) =>
    theme.grey || "#D2E0DC"};

  border: none;
  border-radius: 6px;

  cursor: pointer;
`;

/* =====================================================
   SAVE BUTTON WRAPPER
===================================================== */

const ButtonWrapper = styled(motion.div)`
  width: 100%;

  margin-top: 18px;
`;

/* =====================================================
   SAVE BUTTON
===================================================== */

const SaveButton = styled.button`
  width: 100%;

  background: ${({ theme }) =>
    theme.text || "#123333"};

  color: ${({ theme }) =>
    theme.body || "#F1F5F2"};

  padding: 14px;

  border-radius: 12px;
  border: none;

  font-size: 15px;
  cursor: pointer;
  font-weight: 600;

  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    box-shadow 0.25s ease;

  &:hover {
    opacity: 0.92;

    box-shadow: 0 6px 18px
      ${({ theme }) =>
        theme.textRgba
          ? `rgba(${theme.textRgba}, 0.18)`
          : "rgba(18, 51, 51, 0.18)"};
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

