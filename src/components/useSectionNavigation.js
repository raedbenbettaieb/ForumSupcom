import { useCallback, useEffect, useRef, useState } from "react";
import { FORUM_NAME, MAX_SECTIONS, SECTIONS, sectionFromHash } from "./sections/sectionConfig";

// One section per wheel notch / swipe / key press. Scrolling waits while the camera travels
// (until it arrives, plus a short settle so trackpad momentum doesn't trigger the next move).
// The current section lives in the URL hash (/#gallery) so it can be shared and the
// Back button works: clicks add a history entry, scrolling only replaces it.
const SCROLL_THRESHOLD = 30;
const TRAVEL_LOCK_MS = 1100;   // minimum pause between steps
const SETTLE_MS = 450;         // after the camera arrives
const MAX_TRAVEL_MS = 6000;    // safety: never stay locked longer than this

const isInteractiveElement = (element) => {
  if (!element || typeof element.closest !== "function") return false;
  return Boolean(
    element.closest(
      "input, textarea, select, button, a, iframe, video, [contenteditable='true'], [data-allow-touch-scroll='true']",
    ),
  );
};

// The nearest ancestor that scrolls vertically and has something to scroll, or null.
const scrollableAncestor = (element) => {
  let current = element;
  while (current && current !== document.body && current.nodeType === 1) {
    const style = window.getComputedStyle(current);
    const canScrollY =
      (style.overflowY === "auto" || style.overflowY === "scroll") &&
      current.scrollHeight > current.clientHeight + 1;
    if (canScrollY) return current;
    current = current.parentElement;
  }
  return null;
};
const isInsideScrollableContainer = (element) => Boolean(scrollableAncestor(element));

// An open dialog (sponsor card, gallery lightbox) keeps wheel, keys and swipes to itself.
const inDialog = (element) => Boolean(element?.closest?.("[role='dialog'], .sponsor-modal"));

const clampSection = (index) => Math.min(Math.max(index, 0), MAX_SECTIONS - 1);

const writeUrl = (index, push) => {
  const { hash } = SECTIONS[index];
  const url = hash ? `#${hash}` : window.location.pathname + window.location.search;
  window.history[push ? "pushState" : "replaceState"](null, "", url);
};

export default function useSectionNavigation() {
  const initial = sectionFromHash(window.location.hash);
  const [section, setSection] = useState(initial);
  const sectionRef = useRef(initial);
  const lockedRef = useRef(false);
  const unlockTimer = useRef(null);
  const travellingRef = useRef(false);
  const travelTimer = useRef(null);

  // Called by the 3D scene: true when the camera sets off, false when it arrives.
  const setTravelling = useCallback((moving) => {
    clearTimeout(travelTimer.current);
    if (moving) {
      travellingRef.current = true;
      travelTimer.current = setTimeout(() => (travellingRef.current = false), MAX_TRAVEL_MS);
    } else {
      travelTimer.current = setTimeout(() => (travellingRef.current = false), SETTLE_MS);
    }
  }, []);

  // push: add a history entry (navbar, compass, buttons); false for scrolling.
  // fromHistory: the URL already changed (Back/Forward), so don't write it again.
  const goTo = useCallback((index, { push = true, fromHistory = false } = {}) => {
    const next = clampSection(index);
    if (next === sectionRef.current) return;
    sectionRef.current = next;
    setSection(next);
    if (!fromHistory) writeUrl(next, push);
    lockedRef.current = true;
    clearTimeout(unlockTimer.current);
    unlockTimer.current = setTimeout(() => (lockedRef.current = false), TRAVEL_LOCK_MS);
  }, []);

  const step = useCallback((direction) => {
    if (!lockedRef.current && !travellingRef.current) goTo(sectionRef.current + direction, { push: false });
  }, [goTo]);

  useEffect(() => {
    document.title = section === 0 ? `${FORUM_NAME} · Forum SUP'COM` : `${SECTIONS[section].label} · ${FORUM_NAME}`;
  }, [section]);

  useEffect(() => {
    let touchStartY = 0;
    let touchNavigates = true;

    const onWheel = (event) => {
      // Inside a dialog the wheel belongs to the dialog. Inside a box that scrolls it
      // scrolls the box, and turns the page only once the box is at its end.
      if (inDialog(event.target)) return;
      const box = scrollableAncestor(event.target);
      if (box) {
        const atEnd = event.deltaY > 0 ? box.scrollTop + box.clientHeight >= box.scrollHeight - 2 : box.scrollTop <= 0;
        if (!atEnd) return;
      }
      event.preventDefault();
      if (Math.abs(event.deltaY) < SCROLL_THRESHOLD) return;
      step(event.deltaY > 0 ? 1 : -1);
    };

    const onKeyDown = (event) => {
      const active = document.activeElement;
      // Keys belong to the form while someone is filling it in (Space toggles choices, arrows move in selects).
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT" || active.isContentEditable || active.closest?.("form"))) return;
      if (inDialog(active) || document.querySelector("[role='dialog']")) return;
      // Space presses the focused button or link; it only turns the page from elsewhere.
      if (event.code === "Space" && active?.closest?.("button, a, [role='button'], summary")) return;
      const moves = { ArrowDown: 1, PageDown: 1, Space: 1, ArrowUp: -1, PageUp: -1 };
      if (event.code in moves) {
        event.preventDefault();
        step(moves[event.code]);
      } else if (event.code === "Home" || event.code === "End") {
        event.preventDefault();
        if (!lockedRef.current) goTo(event.code === "Home" ? 0 : MAX_SECTIONS - 1, { push: false });
      }
    };

    const onTouchStart = (event) => {
      touchStartY = event.touches[0].clientY;
      touchNavigates = !inDialog(event.target) && !isInteractiveElement(event.target) && !isInsideScrollableContainer(event.target);
    };
    const onTouchMove = (event) => {
      if (touchNavigates) event.preventDefault();
    };
    const onTouchEnd = (event) => {
      if (!touchNavigates) return;
      const deltaY = touchStartY - event.changedTouches[0].clientY;
      if (Math.abs(deltaY) >= SCROLL_THRESHOLD) step(deltaY > 0 ? 1 : -1);
    };

    const onPopState = () => goTo(sectionFromHash(window.location.hash), { fromHistory: true });

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("touchstart", onTouchStart, { passive: false });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: false });
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("popstate", onPopState);
      clearTimeout(unlockTimer.current);
      clearTimeout(travelTimer.current);
    };
  }, [goTo, step]);

  return { section, goTo, setTravelling };
}
