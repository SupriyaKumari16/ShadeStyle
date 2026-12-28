
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";
import { useLocomotiveScroll } from "react-locomotive-scroll";

gsap.registerPlugin(ScrollTrigger);

const ScrollTriggerProxy = () => {
  const { scroll } = useLocomotiveScroll();

  useEffect(() => {
    if (!scroll || !scroll.el) {
      return;
    }

    const element = scroll.el;
    let isActive = true;

    const handleScroll = () => {
      if (!isActive) return;

      ScrollTrigger.update();
    };

    const handleRefresh = () => {
      if (!isActive) return;

      try {
        scroll.update();
      } catch {
        // Old Locomotive instance can already be destroyed.
      }
    };

    // Locomotive -> ScrollTrigger
    scroll.on("scroll", handleScroll);

    // Scroller proxy
    ScrollTrigger.scrollerProxy(element, {
      scrollTop(value) {
        if (!isActive) {
          return 0;
        }

        try {
          if (arguments.length) {
            scroll.scrollTo(value, {
              duration: 0,
              disableLerp: true,
            });

            return;
          }

          return scroll?.scroll?.instance?.scroll?.y || 0;
        } catch {
          return 0;
        }
      },

      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      },

      pinType: element.style.transform
        ? "transform"
        : "fixed",
    });

    ScrollTrigger.addEventListener(
      "refresh",
      handleRefresh
    );

    ScrollTrigger.clearScrollMemory("manual");

    const refreshFrame = requestAnimationFrame(() => {
      if (isActive) {
        ScrollTrigger.refresh();
      }
    });

    return () => {
      isActive = false;

      cancelAnimationFrame(refreshFrame);

      scroll.off("scroll", handleScroll);

      ScrollTrigger.removeEventListener(
        "refresh",
        handleRefresh
      );

      ScrollTrigger.getAll().forEach((trigger) => {
        trigger.kill();
      });

      ScrollTrigger.clearScrollMemory("manual");
    };
  }, [scroll]);

  return null;
};

export default ScrollTriggerProxy;
