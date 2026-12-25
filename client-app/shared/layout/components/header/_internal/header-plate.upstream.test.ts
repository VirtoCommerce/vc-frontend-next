import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeepAlive, computed, defineComponent, h as render, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import HeaderPlate from "./header-plate.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import ExtensionPointList from "@/shared/common/components/extension-point-list.vue";
import ExtensionPoint from "@/shared/common/components/extension-point.vue";
import LinkDefault from "@/shared/layout/components/header/_internal/link-components/link-default.vue";

type EntryType = { component?: object; use?: () => Record<string, unknown> };

type HoistedType = {
  isMultiOrganization: boolean;
  hasPreferences: boolean;
  entries: Record<string, Record<string, EntryType>>;
  menuItems: { value: ExtendedMenuLinkType[] };
  catalogMenuItems: { value: ExtendedMenuLinkType[] };
  iconsMenuLinks: { value: ExtendedMenuLinkType[] | undefined };
};

const h = vi.hoisted((): HoistedType => ({
  isMultiOrganization: false,
  hasPreferences: true,
  entries: {},
  menuItems: { value: [] },
  catalogMenuItems: { value: [] },
  iconsMenuLinks: { value: undefined },
}));

const STATUS_ENTRIES: Record<string, Record<string, EntryType>> = {
  topHeaderStatus: {
    "punchout-mode-label": {
      component: {
        name: "PunchoutModeLabel",
        template: `<span data-test-id="punchout-mode-label">Punchout mode</span>`,
      },
    },
  },
};

const BUILT_IN_CART: ExtendedMenuLinkType = {
  id: "cart",
  route: { name: "Cart" },
  title: "Cart",
  icon: "cart-2",
  dataTestId: "desktop-main-menu-cart-link",
};

const MY_LIST: ExtendedMenuLinkType = { id: "my-list", title: "My list", route: { name: "MyList" } };

const ORGANIZATIONS: ExtendedMenuLinkType = { id: "organizations", title: "Organizations", icon: "case" };
const NOTIFICATIONS: ExtendedMenuLinkType = { id: "push-messages", title: "Notifications", icon: "notification-v2" };
const PREFERENCES: ExtendedMenuLinkType = { id: "preferences", title: "Preferences" };
const ACCOUNT: ExtendedMenuLinkType = { id: "account", title: "Account menu" };

vi.mock("@/core/composables", () => ({
  useNavigations: () => ({ catalogMenuItems: h.catalogMenuItems, desktopMainMenuItems: h.menuItems }),
}));

vi.mock("@/shared/layout/components/app-logo/app-logo.vue", () => ({ default: { template: "<span />" } }));

vi.mock("@/shared/account/composables/useUser", async () => {
  const { computed: vueComputed } = await import("vue");
  return { useUser: () => ({ isMultiOrganization: vueComputed(() => h.isMultiOrganization) }) };
});

vi.mock("@/shared/layout/composables/usePreferencesMenu", async () => {
  const { computed: vueComputed } = await import("vue");
  return { usePreferencesMenu: () => ({ hasPreferences: vueComputed(() => h.hasPreferences) }) };
});

const plate = await vi.hoisted(async () => {
  const { ref: vueRef } = await import("vue");
  return { stuck: vueRef(false) };
});

vi.mock("@/shared/layout/composables/useStuckPlate", () => ({
  useStuckPlate: () => ({ stuck: plate.stuck }),
}));

vi.mock("@/shared/layout/composables/useThemeChrome", () => ({
  useThemeChrome: () => ({ logoWidth: ref(), logoStyle: ref(), iconsMenuLinks: h.iconsMenuLinks, siteHeader: ref() }),
}));

vi.mock("@/shared/static-content/sections", () => ({ getPreviewSectionAttrs: () => ({}) }));

vi.mock("@/shared/common/composables/extensionRegistry/useExtensionRegistry", () => ({
  useExtensionRegistry: () => ({
    getComponent: (category: string, name: string) => h.entries[category]?.[name]?.component ?? null,
    getContribution: (category: string, name: string) => h.entries[category]?.[name]?.use,
    getEntries: (category: string) => h.entries[category] ?? {},
    getProps: () => undefined,
    isRegistered: (category: string, name: string) => Boolean(h.entries[category]?.[name]?.component),
    passesCondition: () => true,
  }),
}));

// A link with a count names itself through useI18n (useHeaderCountLabel), which needs no installed plugin here.
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: { title: string; count: string }) => (params ? `${params.title}: ${params.count}` : key),
    n: (value: number) => String(value),
  }),
}));

const VcBadgeStub = { name: "VcBadge", template: "<span><slot /></span>" };

function mountPlate(root: object = HeaderPlate, props: Record<string, unknown> = {}) {
  const page = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: page },
      { path: "/catalog", name: "Catalog", component: page },
      { path: "/my-list", name: "MyList", component: page },
      { path: "/cart", name: "Cart", component: page },
      { path: "/:pathMatch(.*)*", component: page },
    ],
  });

  return mount(root, {
    props,
    global: {
      plugins: [router],
      components: { ExtensionPoint, ExtensionPointList },
      mocks: {
        $t: (key: string) => key,
        $n: (value: number) => String(value),
        $context: { settings: {}, storeName: "Store" },
      },
      stubs: {
        VcBadge: VcBadgeStub,
        VcIcon: true,
        VcButton: true,
        SearchBar: true,
        MegaMenu: true,
        CatalogMenu: true,
      },
    },
  });
}

function shownItems(): ExtendedMenuLinkType[] {
  return mountPlate()
    .findAllComponents(LinkDefault)
    .map((link) => link.props("item") as ExtendedMenuLinkType);
}

beforeEach(() => {
  plate.stuck.value = false;
  h.isMultiOrganization = false;
  h.hasPreferences = true;
  h.entries = STATUS_ENTRIES;
  h.menuItems.value = [];
  h.catalogMenuItems.value = [];
  h.iconsMenuLinks.value = undefined;
});

describe("HeaderPlate status slot", () => {
  it("renders what modules register for the header status", () => {
    const wrapper = mountPlate();

    expect(wrapper.find(".header-plate__status [data-test-id='punchout-mode-label']").exists()).toBe(true);
  });
});

describe("HeaderPlate links", () => {
  beforeEach(() => {
    h.menuItems.value = [MY_LIST];
  });

  it("shows the count a headerMenu entry contributes as a badge on the host's link", () => {
    h.entries = { headerMenu: { "my-list": { use: () => ({ count: 4 }) } } };

    const wrapper = mountPlate();

    expect(wrapper.getComponent(VcBadgeStub).text()).toBe("4");
    // The badge is hidden from assistive technology, so the count also goes into the link's name.
    expect(wrapper.get('a[aria-label="My list: 4"]').text()).toContain("My list");
  });

  it("repaints the badge when the contributed count changes", async () => {
    const count = ref(0);
    h.entries = { headerMenu: { "my-list": { use: () => ({ count: computed(() => count.value) }) } } };

    const wrapper = mountPlate();
    expect(wrapper.findComponent(VcBadgeStub).exists()).toBe(false);

    count.value = 2;
    await nextTick();

    expect(wrapper.getComponent(VcBadgeStub).text()).toBe("2");
  });

  it("draws the link without a badge when nothing is contributed", () => {
    h.entries = {};

    const wrapper = mountPlate();

    expect(wrapper.text()).toContain("My list");
    expect(wrapper.findComponent(VcBadgeStub).exists()).toBe(false);
  });
});

describe("HeaderPlate icons menu", () => {
  beforeEach(() => {
    h.entries = {};
    h.menuItems.value = [BUILT_IN_CART];
  });

  it("shows the built-in links without a theme menu", () => {
    expect(shownItems()).toEqual([BUILT_IN_CART]);
  });

  it("shows the theme link's title on a link to a built-in page, with that page's icon and count", () => {
    h.iconsMenuLinks.value = [{ title: "Basket", route: "/cart" }];

    expect(shownItems()).toEqual([{ ...BUILT_IN_CART, title: "Basket" }]);
  });

  it("shows a theme link to another page as the theme has it", () => {
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([{ id: "/help", title: "Help", route: "/help" }]);
  });

  it("keeps the built-in items without a route, such as the organization switcher, in their places", () => {
    h.isMultiOrganization = true;
    h.menuItems.value = [NOTIFICATIONS, BUILT_IN_CART, ORGANIZATIONS];
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([NOTIFICATIONS, { id: "/help", title: "Help", route: "/help" }, ORGANIZATIONS]);
  });

  it("keeps the preferences, the account and the organizations menus after the theme's links", () => {
    h.isMultiOrganization = true;
    h.menuItems.value = [BUILT_IN_CART, PREFERENCES, ACCOUNT, ORGANIZATIONS];
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([{ id: "/help", title: "Help", route: "/help" }, PREFERENCES, ACCOUNT, ORGANIZATIONS]);
  });
});

describe("HeaderPlate controls with nothing to offer", () => {
  beforeEach(() => {
    h.entries = {};
    h.menuItems.value = [BUILT_IN_CART, PREFERENCES, ORGANIZATIONS];
  });

  it("gives the organizations menu no place for a member of one organization", () => {
    expect(shownItems()).toEqual([BUILT_IN_CART, PREFERENCES]);
  });

  it("gives the preferences menu no place when the store offers no choice", () => {
    h.isMultiOrganization = true;
    h.hasPreferences = false;

    expect(shownItems()).toEqual([BUILT_IN_CART, ORGANIZATIONS]);
  });
});

describe("HeaderPlate header menu controls", () => {
  const SWITCHER = { name: "OrganizationSwitcher", template: `<div data-test-id="organizations-menu" />` };

  beforeEach(() => {
    h.isMultiOrganization = true;
    h.entries = { headerMenu: { organizations: { component: SWITCHER } } };
    h.menuItems.value = [BUILT_IN_CART, ORGANIZATIONS];
  });

  it("draws an item the header menu registers a component for with that component, in the row", () => {
    const wrapper = mountPlate();

    expect(wrapper.find(".header-plate__links [data-test-id='organizations-menu']").exists()).toBe(true);
    expect(shownItems()).toEqual([BUILT_IN_CART]);
  });
});

describe("HeaderPlate pinned", () => {
  it.each([true, false])("tells the category row whether the plate is pinned: %s", async (isStuck) => {
    const wrapper = mountPlate(HeaderPlate, { isMegaMenuShown: true });

    plate.stuck.value = isStuck;
    await nextTick();

    expect(wrapper.getComponent({ name: "MegaMenu" }).props("stuck")).toBe(isStuck);
  });
});

describe("HeaderPlate kept alive", () => {
  const shown = ref(true);
  const Host = defineComponent({
    setup: () => () =>
      render(KeepAlive, null, [
        shown.value ? render(HeaderPlate, { isCatalogButtonShown: true }) : render("div", { class: "other-page" }),
      ]),
  });

  beforeEach(() => {
    shown.value = true;
    h.entries = {};
    h.catalogMenuItems.value = [{ id: "laptops", title: "Laptops", route: "/laptops" }];
  });

  it("closes the catalog menu and lets the page scroll when a page without the header takes over", async () => {
    const wrapper = mountPlate(Host);
    await wrapper.get(".header-plate__catalog").trigger("click");
    expect(wrapper.get(".header-plate__catalog").attributes("aria-expanded")).toBe("true");
    expect(document.body.style.overflow).toBe("hidden");

    shown.value = false;
    await nextTick();

    expect(document.body.style.overflow).not.toBe("hidden");

    shown.value = true;
    await nextTick();

    expect(wrapper.get(".header-plate__catalog").attributes("aria-expanded")).toBe("false");
    wrapper.unmount();
  });
});
