import { shallowMount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import ProductConfigurationChecklist from "./configuration/product-configuration-checklist.vue";
import ProductPriceBlock from "./product-price-block.vue";
import type { Product } from "@/core/api/graphql/types";

vi.mock("vue-router", () => ({ useRoute: () => ({ query: {}, params: {} }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableLineItemId: () => ({ configurableLineItemId: ref() }),
  useConfigurableProduct: () => ({ selectedConfigurationInput: ref([]) }),
}));
vi.mock("@/shared/wishlists", () => ({ AddToList: { template: "<span />" } }));
vi.mock("./configuration/product-configuration-checklist.vue", () => ({
  default: { name: "ProductConfigurationChecklist", props: { onlyUnset: Boolean }, render: () => null },
}));

function checklist(isConfigurable: boolean) {
  return shallowMount(ProductPriceBlock, {
    props: { product: { id: "drill", name: "Drill", isConfigurable } as Product },
    global: {
      stubs: {
        VcWidget: { template: "<div><slot /></div>" },
        ProductConfigurationChecklist: false,
        VcLink: true,
        VcIcon: true,
      },
      mocks: { $t: (key: string) => key, $cfg: { social_sharing_services: [] } },
    },
  }).findComponent(ProductConfigurationChecklist);
}

describe("ProductPriceBlock configuration checklist", () => {
  it("lists only the sections a configurable product still needs", () => {
    expect(checklist(true).props("onlyUnset")).toBe(true);
  });

  it("is absent for a product with nothing to configure", () => {
    expect(checklist(false).exists()).toBe(false);
  });
});
