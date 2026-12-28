import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import enMessages from "../../../../locales/en.json";
import FacetFilter from "./facet-filter.vue";
import type { FacetItemType } from "@/core/types";

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: ref({ code: "USD", symbol: "$" }) }),
}));

vi.mock("@/shared/catalog/composables/useLoyaltyCatalogCurrency", () => ({
  useLoyaltyCatalogCurrency: () => ref(),
}));

enableAutoUnmount(afterEach);

function mountFilter(paramName: string, label: string, valuesCount: number) {
  const facet: FacetItemType = {
    type: "terms",
    paramName,
    label,
    values: Array.from({ length: valuesCount }, (_, index) => ({
      label: `Value ${index}`,
      value: `${index}`,
      count: 1,
      selected: false,
    })),
  };
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);

  return mount(FacetFilter, {
    props: { facet, mode: "collapsable" },
    global: { plugins: [i18n, uiKit], stubs: { VcIcon: true } },
  });
}

describe("FacetFilter in the sidebar", () => {
  it("names the currency in a price facet's heading", () => {
    expect(mountFilter("price", "price", 2).get(".facet-filter-widget__title-label").text()).toBe("Price (USD)");
  });

  it("keeps the label of any other facet", () => {
    expect(mountFilter("brand", "Brand", 2).get(".facet-filter-widget__title-label").text()).toBe("Brand");
  });

  it("offers the rest of a long list in the footer", async () => {
    const wrapper = mountFilter("brand", "Brand", 12);
    const itemsCount = () => wrapper.findAllComponents({ name: "VcMenuItem" }).length;

    expect(itemsCount()).toBe(9);

    await wrapper.get(".facet-filter-widget__footer button").trigger("click");

    expect(itemsCount()).toBe(12);
  });

  it("has no footer when the whole list fits", () => {
    expect(mountFilter("brand", "Brand", 3).find(".facet-filter-widget__footer").exists()).toBe(false);
  });
});
