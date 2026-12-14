// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { destroy, refresh, register } from "../src/tab.js";

const createTabsWrapper = (
  name = "tabs",
  {
    numTabs = 2,
    activeIndex = -1,
    tabId = "",
  }: { numTabs?: number; activeIndex?: number; tabId?: string } = {},
): HTMLElement => {
  const wrapper = document.createElement("div");

  wrapper.className = `${name}-tabs-wrapper`;

  for (let i = 0; i < numTabs; i++) {
    const btn = document.createElement("button");

    btn.className = `${name}-tab-button`;
    btn.dataset.tab = String(i);
    if (tabId) btn.dataset.id = tabId;
    if (i === activeIndex) {
      btn.classList.add("active");
      btn.dataset.active = "";
    }
    wrapper.append(btn);

    const panel = document.createElement("div");

    panel.className = `${name}-tab-content`;
    panel.dataset.index = String(i);
    if (i === activeIndex) {
      panel.classList.add("active");
      panel.dataset.active = "";
    }
    wrapper.append(panel);
  }

  return wrapper;
};

describe("tab browser", () => {
  // oxlint-disable-next-line vitest/no-hooks
  afterEach(() => {
    destroy();
    destroy({ name: "code-tabs" });
    document.body.innerHTML = "";
  });

  describe(register, () => {
    it("should register click handler and initialize wrappers with no active tab", () => {
      const wrapper = createTabsWrapper();

      document.body.append(wrapper);
      register();

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
      const panels = wrapper.querySelectorAll<HTMLElement>(".tabs-tab-content");

      // first tab should be activated by initTabsWrapper
      expect(btns[0].classList.contains("active")).toBe(true);
      expect("active" in btns[0].dataset).toBe(true);
      expect(btns[1].classList.contains("active")).toBe(false);
      expect("active" in btns[1].dataset).toBe(false);
      expect(panels[0].classList.contains("active")).toBe(true);
      expect("active" in panels[0].dataset).toBe(true);
      expect(panels[1].classList.contains("active")).toBe(false);
    });

    it("should not initialize wrapper when an active tab already exists", () => {
      const wrapper = createTabsWrapper("tabs", { activeIndex: 1 });

      document.body.append(wrapper);
      register();

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

      // second tab was already active; initTabsWrapper should not change it
      expect(btns[0].classList.contains("active")).toBe(false);
      expect(btns[1].classList.contains("active")).toBe(true);
    });

    it("should not initialize wrapper when it has no buttons", () => {
      const wrapper = document.createElement("div");

      wrapper.className = "tabs-tabs-wrapper";
      document.body.append(wrapper);

      expect(() => register()).not.toThrow();
    });

    it("should be idempotent (calling register twice has no extra effect)", () => {
      const wrapper = createTabsWrapper();

      document.body.append(wrapper);
      register();
      register(); // second call should be a no-op

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

      expect(btns[0].classList.contains("active")).toBe(true);
    });

    it("should support custom name", () => {
      const wrapper = createTabsWrapper("code-tabs");

      document.body.append(wrapper);
      register({ name: "code-tabs" });

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".code-tabs-tab-button");

      expect(btns[0].classList.contains("active")).toBe(true);
    });

    describe("click handler", () => {
      // oxlint-disable-next-line vitest/no-hooks
      beforeEach(() => {
        const wrapper = createTabsWrapper();

        document.body.append(wrapper);
        register();
      });

      it("should activate clicked tab button", () => {
        const wrapper = document.querySelector<HTMLElement>(".tabs-tabs-wrapper")!;
        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
        const panels = wrapper.querySelectorAll<HTMLElement>(".tabs-tab-content");

        btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

        expect(btns[0].classList.contains("active")).toBe(false);
        expect("active" in btns[0].dataset).toBe(false);
        expect(btns[1].classList.contains("active")).toBe(true);
        expect("active" in btns[1].dataset).toBe(true);
        expect(panels[0].classList.contains("active")).toBe(false);
        expect("active" in panels[0].dataset).toBe(false);
        expect(panels[1].classList.contains("active")).toBe(true);
        expect("active" in panels[1].dataset).toBe(true);
      });

      it("should ignore clicks on non-tab-button elements", () => {
        const wrapper = document.querySelector<HTMLElement>(".tabs-tabs-wrapper")!;
        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        // first tab already active from init
        const div = document.createElement("div");

        wrapper.append(div);
        div.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        // state should remain unchanged
        expect(btns[0].classList.contains("active")).toBe(true);
      });

      it("should ignore clicks on tab buttons outside a wrapper", () => {
        const orphanBtn = document.createElement("button");

        orphanBtn.className = "tabs-tab-button";
        orphanBtn.dataset.tab = "0";
        document.body.append(orphanBtn);

        // should not throw
        expect(() => {
          orphanBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }).not.toThrow();
      });

      it("should activate the tab when a child element of the button is clicked", () => {
        const wrapper = document.querySelector<HTMLElement>(".tabs-tabs-wrapper")!;
        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
        const label = document.createElement("strong");

        label.textContent = "label";
        btns[1].append(label);
        label.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        expect(btns[0].classList.contains("active")).toBe(false);
        expect(btns[1].classList.contains("active")).toBe(true);
      });

      it("should ignore clicks whose target is not an element", () => {
        expect(() => {
          document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }).not.toThrow();
      });

      it("should skip activateTab when button has no data-tab", () => {
        const wrapper = document.querySelector<HTMLElement>(".tabs-tabs-wrapper")!;
        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        // create a button with no data-tab inside the wrapper
        const btn = document.createElement("button");

        btn.className = "tabs-tab-button";
        wrapper.append(btn);

        // clicking it should not throw and not change active state
        btn.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        expect(btns[0].classList.contains("active")).toBe(true);
      });
    });

    describe("syncTabs", () => {
      it("should sync tabs with the same data-id across wrappers", () => {
        const wrapper1 = createTabsWrapper("tabs", { tabId: "lang" });
        const wrapper2 = createTabsWrapper("tabs", { tabId: "lang" });

        document.body.append(wrapper1);
        document.body.append(wrapper2);
        register();

        // click second button in wrapper1
        const [, btn1] = wrapper1.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        btn1.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        // wrapper2 should also switch to second tab
        const btns2 = wrapper2.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        expect(btns2[1].classList.contains("active")).toBe(true);
      });

      it("should not sync when tab button has no data-id", () => {
        const wrapper1 = createTabsWrapper();
        const wrapper2 = createTabsWrapper();

        document.body.append(wrapper1);
        document.body.append(wrapper2);
        register();

        // click second button in wrapper1 (no data-id)
        const [, btn1] = wrapper1.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        btn1.dispatchEvent(new MouseEvent("click", { bubbles: true }));

        // wrapper2 should remain on first tab (no sync)
        const btns2 = wrapper2.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        expect(btns2[0].classList.contains("active")).toBe(true);
        expect(btns2[1].classList.contains("active")).toBe(false);
      });

      it("should sync tabs whose data-id contains quotes and brackets", () => {
        const tabId = 'lang"quoted]';
        const wrapper1 = createTabsWrapper("tabs", { tabId });
        const wrapper2 = createTabsWrapper("tabs", { tabId });
        const otherWrapper = createTabsWrapper("tabs", { tabId: "other" });

        document.body.append(wrapper1);
        document.body.append(wrapper2);
        document.body.append(otherWrapper);
        register();

        const [, btn1] = wrapper1.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
        const btns2 = wrapper2.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
        const otherBtns = otherWrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        expect(() => btn1.dispatchEvent(new MouseEvent("click", { bubbles: true }))).not.toThrow();

        expect(btns2[1].classList.contains("active")).toBe(true);
        // buttons with another data-id are not synced
        expect(otherBtns[0].classList.contains("active")).toBe(true);
        expect(otherBtns[1].classList.contains("active")).toBe(false);
      });

      it("should ignore matching buttons outside any wrapper", () => {
        const wrapper = createTabsWrapper("tabs", { tabId: "lang" });
        const orphanBtn = document.createElement("button");

        orphanBtn.className = "tabs-tab-button";
        orphanBtn.dataset.tab = "1";
        orphanBtn.dataset.id = "lang";
        document.body.append(wrapper);
        document.body.append(orphanBtn);
        register();

        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        expect(() =>
          btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true })),
        ).not.toThrow();
        expect(btns[1].classList.contains("active")).toBe(true);
        expect(orphanBtn.classList.contains("active")).toBe(false);
      });

      it("should not sync with buttons in the same wrapper", () => {
        const wrapper = createTabsWrapper("tabs", { tabId: "lang" });

        document.body.append(wrapper);
        register();

        const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

        // clicking btn[1] should activate tab 1 but not cause issues with same-wrapper sync
        btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

        expect(btns[1].classList.contains("active")).toBe(true);
      });
    });
  });

  describe("nested tabs", () => {
    // mirrors the markup rendered by the plugin: buttons in the header, panels in the container
    const createStructuredWrapper = ({
      activeIndex = -1,
    }: { activeIndex?: number } = {}): HTMLElement => {
      const wrapper = document.createElement("div");
      const header = document.createElement("div");
      const container = document.createElement("div");

      wrapper.className = "tabs-tabs-wrapper";
      header.className = "tabs-tabs-header";
      container.className = "tabs-tabs-container";
      wrapper.append(header, container);

      for (let i = 0; i < 2; i++) {
        const btn = document.createElement("button");

        btn.className = "tabs-tab-button";
        btn.dataset.tab = String(i);
        header.append(btn);

        const panel = document.createElement("div");

        panel.className = "tabs-tab-content";
        panel.dataset.index = String(i);
        container.append(panel);

        if (i === activeIndex) {
          btn.classList.add("active");
          btn.dataset.active = "";
          panel.classList.add("active");
          panel.dataset.active = "";
        }
      }

      return wrapper;
    };

    const createNestedWrapper = ({
      outerActiveIndex = 0,
      innerActiveIndex = 0,
    }: {
      outerActiveIndex?: number;
      innerActiveIndex?: number;
    } = {}): {
      outer: HTMLElement;
      outerButtons: HTMLButtonElement[];
      outerPanels: HTMLElement[];
      inner: HTMLElement;
      innerButtons: HTMLButtonElement[];
      innerPanels: HTMLElement[];
    } => {
      const outer = createStructuredWrapper({ activeIndex: outerActiveIndex });
      const outerButtons = [...outer.querySelectorAll<HTMLButtonElement>(".tabs-tab-button")];
      const outerPanels = [...outer.querySelectorAll<HTMLElement>(".tabs-tab-content")];

      const inner = createStructuredWrapper({ activeIndex: innerActiveIndex });
      const innerButtons = [...inner.querySelectorAll<HTMLButtonElement>(".tabs-tab-button")];
      const innerPanels = [...inner.querySelectorAll<HTMLElement>(".tabs-tab-content")];

      // nest the inner tabs inside the last panel of the outer tabs
      outerPanels[1].append(inner);

      return { outer, outerButtons, outerPanels, inner, innerButtons, innerPanels };
    };

    it("should initialize the outer wrapper when only the inner wrapper has an active tab", () => {
      const { outer, outerButtons, outerPanels, innerButtons, innerPanels } = createNestedWrapper({
        outerActiveIndex: -1,
        innerActiveIndex: 0,
      });

      document.body.append(outer);
      register();

      // outer wrapper must activate its own first tab instead of skipping init
      expect(outerButtons[0].classList.contains("active")).toBe(true);
      expect(outerPanels[0].classList.contains("active")).toBe(true);
      expect(outerPanels[1].classList.contains("active")).toBe(false);
      // outer wrapper must always keep exactly one visible panel
      expect(outerPanels.filter((panel) => panel.classList.contains("active"))).toHaveLength(1);

      // inner active state must be kept untouched
      expect(innerButtons[0].classList.contains("active")).toBe(true);
      expect(innerButtons[1].classList.contains("active")).toBe(false);
      expect(innerPanels[0].classList.contains("active")).toBe(true);
      expect(innerPanels[1].classList.contains("active")).toBe(false);
    });

    it("should not change the inner wrapper when an outer tab is clicked", () => {
      const { outer, outerButtons, outerPanels, innerButtons, innerPanels } = createNestedWrapper();

      document.body.append(outer);
      register();

      outerButtons[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

      // outer wrapper switches to the second tab
      expect(outerButtons[0].classList.contains("active")).toBe(false);
      expect(outerButtons[1].classList.contains("active")).toBe(true);
      expect(outerPanels[0].classList.contains("active")).toBe(false);
      expect(outerPanels[1].classList.contains("active")).toBe(true);

      // inner wrapper keeps its own active tab
      expect(innerButtons[0].classList.contains("active")).toBe(true);
      expect(innerButtons[1].classList.contains("active")).toBe(false);
      expect(innerPanels[0].classList.contains("active")).toBe(true);
      expect(innerPanels[1].classList.contains("active")).toBe(false);
    });

    it("should not change the outer wrapper when an inner tab is clicked", () => {
      const { outer, outerButtons, outerPanels, innerButtons, innerPanels } = createNestedWrapper();

      document.body.append(outer);
      register();

      innerButtons[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

      // inner wrapper switches to the second tab
      expect(innerButtons[0].classList.contains("active")).toBe(false);
      expect(innerButtons[1].classList.contains("active")).toBe(true);
      expect(innerPanels[0].classList.contains("active")).toBe(false);
      expect(innerPanels[1].classList.contains("active")).toBe(true);

      // outer wrapper keeps its own active tab
      expect(outerButtons[0].classList.contains("active")).toBe(true);
      expect(outerButtons[1].classList.contains("active")).toBe(false);
      expect(outerPanels[0].classList.contains("active")).toBe(true);
      expect(outerPanels[1].classList.contains("active")).toBe(false);
    });
  });

  describe(destroy, () => {
    it("should remove click handler", () => {
      const wrapper = createTabsWrapper();

      document.body.append(wrapper);
      register();
      destroy();

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");
      const initialActiveState = btns[1].classList.contains("active");

      btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

      // clicking should have no effect after destroy
      expect(btns[1].classList.contains("active")).toBe(initialActiveState);
    });

    it("should be a no-op if not registered", () => {
      expect(() => destroy()).not.toThrow();
      expect(() => destroy({ name: "custom" })).not.toThrow();
    });

    it("should support custom name", () => {
      const wrapper = createTabsWrapper("code-tabs");

      document.body.append(wrapper);
      register({ name: "code-tabs" });
      destroy({ name: "code-tabs" });

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".code-tabs-tab-button");
      const initialActiveState = btns[1].classList.contains("active");

      btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(btns[1].classList.contains("active")).toBe(initialActiveState);
    });
  });

  describe(refresh, () => {
    it("should re-initialize tab containers", () => {
      const wrapper = createTabsWrapper();

      document.body.append(wrapper);
      register();

      // add a new wrapper after registration
      const wrapper2 = createTabsWrapper();

      document.body.append(wrapper2);

      refresh();

      // new wrapper should now be initialized
      const btns2 = wrapper2.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

      expect(btns2[0].classList.contains("active")).toBe(true);
    });

    it("should re-enable click handling after refresh", () => {
      const wrapper = createTabsWrapper();

      document.body.append(wrapper);
      register();
      refresh();

      const btns = wrapper.querySelectorAll<HTMLButtonElement>(".tabs-tab-button");

      btns[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(btns[1].classList.contains("active")).toBe(true);
    });
  });
});
