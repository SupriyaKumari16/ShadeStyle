
import "locomotive-scroll/dist/locomotive-scroll.css";

import { AnimatePresence } from "framer-motion";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LocomotiveScrollProvider } from "react-locomotive-scroll";
import { Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "styled-components";

// Components
import Loader from "./components/Loader";
import ScrollTriggerProxy from "./components/ScrollTriggerProxy";
import SHEDIChat from "./components/SHEDIChat";

// Home Sections
import Home from "./sections/Home";
import About from "./sections/About";
import ColorTone from "./sections/ColorTone";
import Marquee from "./sections/Marquee";
import NewArrival from "./sections/NewArrival";
import Footer from "./sections/Footer";

// Lazy-loaded pages
const YourBestColors = lazy(() => import("./shades/YourBestColors"));

const TrendyCollection = lazy(() => import("./collections/TrendyCollection"));
const TraditionalCollection = lazy(() => import("./collections/TraditionalCollection"));
const JewelleryCollection = lazy(() => import("./collections/JewelleryCollection"));

const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Payment = lazy(() => import("./pages/Payment"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const SearchResults = lazy(() => import("./pages/SearchResults"));

const AuthPage = lazy(() => import("./auth/Auth"));

const MyAccount = lazy(() => import("./profile/MyAccount"));
const AccountDetails = lazy(() => import("./profile/AccountDetails"));
const AddressPage = lazy(() => import("./profile/AddressPage"));
const MyOrders = lazy(() => import("./profile/MyOrders"));
const MyOrderDetails = lazy(() => import("./profile/MyOrderDetails"));
const OrderUpdates = lazy(() => import("./profile/OrderUpdates"));
const WriteReview = lazy(() => import("./profile/WriteReview"));
const OrderHelpChat = lazy(() => import("./profile/OrderHelpChat"));

// Styles
import GlobalStyles from "./styles/GlobalStyles";
import { dark } from "./styles/Themes";

/* =====================================================
   MAIN WEBSITE
===================================================== */

function MainWebsite() {
  const containerRef = useRef(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoaded(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <LocomotiveScrollProvider
      options={{
        smooth: true,
        smartphone: {
          smooth: true,
        },
        tablet: {
          smooth: true,
        },
      }}
      watch={[]}
      containerRef={containerRef}
    >
      {/* LOADER */}
      <AnimatePresence mode="wait">
        {!loaded && <Loader />}
      </AnimatePresence>

      {/* HOME PAGE - MOUNTS BEHIND LOADER */}
      <main
        className="App"
        data-scroll-container
        ref={containerRef}
      >
        <ScrollTriggerProxy />

        <Home />
        <About />
        <ColorTone />
        <Marquee />
        <NewArrival />
        <Footer />
      </main>
    </LocomotiveScrollProvider>
  );
}

/* =====================================================
   APP
===================================================== */

function App() {
  return (
    <ThemeProvider theme={dark}>
      <GlobalStyles />

      <Suspense fallback={null}>
        <Routes>
          {/* HOME */}
          <Route path="/" element={<MainWebsite />} />

          {/* AUTH */}
          <Route
            path="/auth"
            element={
              <AuthPage
                showAuth={true}
                setShowAuth={() => {}}
              />
            }
          />

          {/* YOUR BEST COLORS */}
          <Route
            path="/best-colors/:tone"
            element={<YourBestColors />}
          />

          {/* COLLECTIONS */}
          <Route
            path="/collections/trendy"
            element={<TrendyCollection />}
          />

          <Route
            path="/collections/traditional"
            element={<TraditionalCollection />}
          />

          <Route
            path="/collections/jewellery"
            element={<JewelleryCollection />}
          />

          {/* PRODUCT */}
          <Route
            path="/product/:id"
            element={<ProductDetail />}
          />

          {/* SHOPPING */}
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/payment" element={<Payment />} />

          <Route
            path="/order-success"
            element={<OrderSuccess />}
          />

          {/* ACCOUNT */}
          <Route path="/account" element={<MyAccount />} />

          <Route
            path="/account/details"
            element={<AccountDetails />}
          />

          <Route
            path="/account/addresses"
            element={<AddressPage />}
          />

          {/* MY ORDERS */}
          <Route path="/orders" element={<MyOrders />} />

          <Route
            path="/orders/:id"
            element={<MyOrderDetails />}
          />

          <Route
            path="/orders/:id/help/:itemId"
            element={<OrderHelpChat />}
          />

          <Route
            path="/orders/:id/updates"
            element={<OrderUpdates />}
          />

          <Route
            path="/orders/:id/review"
            element={<WriteReview />}
          />

          {/* SEARCH */}
          <Route
            path="/search"
            element={<SearchResults />}
          />

          {/* FALLBACK */}
          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </Suspense>

      {/* GLOBAL SHEDI AI ASSISTANT */}
      <SHEDIChat />
    </ThemeProvider>
  );
}

export default App;






