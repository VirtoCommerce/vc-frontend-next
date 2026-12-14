import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KeepAlive, defineComponent, h, nextTick, ref } from "vue";
import { useStuckPlate } from "./useStuckPlate";

const rect = { top: 80, height: 72 };

const Plate = defineComponent({
  name: "Plate",

  setup() {
    const element = ref<HTMLElement | null>(null);
    const { stuck } = useStuckPlate(element);
    return () => h("div", { ref: element, class: { plate: true, "plate--stuck": stuck.value } });
  },
});

describe("useStuckPlate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    rect.top = 80;
    rect.height = 72;
  });

  it("does not pin a plate with no box, such as one KeepAlive holds out of the page", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return (this.isConnected ? { top: rect.top, height: rect.height } : { top: 0, height: 0 }) as DOMRect;
    });

    const isPlateShown = ref(true);
    const Other = defineComponent({ setup: () => () => null });
    const wrapper = mount(
      defineComponent({
        setup: () => () => h(KeepAlive, null, { default: () => h(isPlateShown.value ? Plate : Other) }),
      }),
      { attachTo: document.body },
    );
    await nextTick();

    isPlateShown.value = false;
    await nextTick();
    window.dispatchEvent(new Event("scroll"));
    await nextTick();

    isPlateShown.value = true;
    await nextTick();

    expect(wrapper.get(".plate").classes()).not.toContain("plate--stuck");
    wrapper.unmount();
  });

  it.each([
    ["at the window's top edge", 0, true],
    ["within the sub-pixel tolerance", 0.5, true],
    ["just past the tolerance", 0.6, false],
  ])("%s (top %spx): pinned %s", async (_, top, isStuck) => {
    rect.top = top;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ top: rect.top, height: rect.height }) as DOMRect,
    );

    const wrapper = mount(Plate, { attachTo: document.body });
    await nextTick();

    expect(wrapper.classes().includes("plate--stuck")).toBe(isStuck);
    wrapper.unmount();
  });
});
