import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThemeSnapshot } from "@/core/theme-snapshot/useThemeSnapshot";
import { useWhiteLabeling } from "./useWhiteLabeling";
import type { WhiteLabelingSettingsType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");

  return { isDark: ref(false), preset: ref<Record<string, string>>() };
});

vi.mock("./useDarkMode", () => ({ useDarkMode: () => ({ isDark: mocks.isDark }) }));
vi.mock("@/core/api/graphql/whiteLabeling/queries", () => ({ getGetWhiteLabelingSettings: vi.fn() }));

vi.mock("./useThemeContext", async () => {
  const { computed } = await import("vue");

  return {
    useThemeContext: () => ({
      modulesSettings: computed(() => [
        {
          moduleId: "VirtoCommerce.WhiteLabeling",
          settings: [{ name: "WhiteLabeling.WhiteLabelingEnabled", value: true }],
        },
      ]),
      themeContext: computed(() => ({
        settings: { logo_image: "logo.svg", logo_inverted_image: "logo-white.svg" },
        preset: mocks.preset.value,
      })),
    }),
  };
});

function setWhiteLabeling(settings?: WhiteLabelingSettingsType): void {
  useWhiteLabeling().setWhiteLabelingSettings(settings);
}

describe("useWhiteLabeling", () => {
  beforeEach(() => {
    mocks.isDark.value = false;
    mocks.preset.value = undefined;
    setWhiteLabeling();
    useThemeSnapshot().setDraft(undefined);
  });

  describe("footerLogoUrl", () => {
    it("takes the light logo on a light footer in light mode", () => {
      mocks.preset.value = { color_footer_top_bg: "#fffdf9", color_secondary_900: "#291c11" };

      expect(useWhiteLabeling().footerLogoUrl.value).toBe("logo.svg");
    });

    it("takes the inverted logo on a dark footer in light mode, as a palette may paint it", () => {
      mocks.preset.value = { color_footer_top_bg: "#202e29", color_secondary_900: "#202e29" };
      const { footerLogoUrl, themeLogoUrl } = useWhiteLabeling();

      expect(footerLogoUrl.value).toBe("logo-white.svg");
      expect(themeLogoUrl.value).toBe("logo.svg");
    });

    it("judges by secondary-900 when the palette has no footer colour, as the footer does", () => {
      mocks.preset.value = { color_secondary_900: "#291c11" };

      expect(useWhiteLabeling().footerLogoUrl.value).toBe("logo-white.svg");
    });

    it("takes the inverted logo in dark mode", () => {
      mocks.isDark.value = true;
      mocks.preset.value = { color_footer_top_bg: "#fffdf9" };

      expect(useWhiteLabeling().footerLogoUrl.value).toBe("logo-white.svg");
    });

    it("keeps the light logo in light mode while the palette is unknown", () => {
      expect(useWhiteLabeling().footerLogoUrl.value).toBe("logo.svg");
    });

    describe("on a footer the palette makes dark in light mode", () => {
      beforeEach(() => {
        mocks.preset.value = { color_footer_top_bg: "#202e29", color_secondary_900: "#202e29" };
      });

      it("takes the store's logo for dark backgrounds with the store's white-labeling logo", () => {
        setWhiteLabeling({ logoUrl: "store.svg", secondaryLogoUrl: "store-white.svg" });

        expect(useWhiteLabeling().footerLogoUrl.value).toBe("store-white.svg");
      });

      it("keeps an organization's logo rather than the store's logo for dark backgrounds", () => {
        setWhiteLabeling({ logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true });

        expect(useWhiteLabeling().footerLogoUrl.value).toBe("org.svg");
      });

      it("keeps a theme's logo that has no logo for dark backgrounds rather than the storefront's", () => {
        useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg" } });

        expect(useWhiteLabeling().footerLogoUrl.value).toBe("acme.svg");
      });

      it("takes the light logo when white-labeling's logo for dark backgrounds is empty", () => {
        setWhiteLabeling({ logoUrl: "store.svg", secondaryLogoUrl: "" });

        expect(useWhiteLabeling().footerLogoUrl.value).toBe("store.svg");
      });
    });
  });

  describe("darkLogoUrl", () => {
    it("takes the storefront's logo for dark backgrounds with the storefront's own logo", () => {
      const { logoUrl, darkLogoUrl } = useWhiteLabeling();

      expect(logoUrl.value).toBe("logo.svg");
      expect(darkLogoUrl.value).toBe("logo-white.svg");
    });

    it("takes the store's logo for dark backgrounds with the store's white-labeling logo", () => {
      setWhiteLabeling({ logoUrl: "store.svg", secondaryLogoUrl: "store-white.svg" });

      expect(useWhiteLabeling().darkLogoUrl.value).toBe("store-white.svg");
    });

    it("takes none with an organization's logo, so the organization's logo stays", () => {
      setWhiteLabeling({ logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true });

      expect(useWhiteLabeling().darkLogoUrl.value).toBeUndefined();
    });

    it("takes none with a theme's logo that has no logo for dark backgrounds", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg" } });
      const { logoUrl, darkLogoUrl } = useWhiteLabeling();

      expect(logoUrl.value).toBe("acme.svg");
      expect(darkLogoUrl.value).toBeUndefined();
    });

    it("takes the theme's logo for dark backgrounds with the theme's logo", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });

      expect(useWhiteLabeling().darkLogoUrl.value).toBe("acme-white.svg");
    });
  });

  describe("themeFieldsSetByWhiteLabeling", () => {
    it("names nothing without white-labeling", () => {
      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });

    it("names the header's menus for a main menu and the footer's for footer links", () => {
      const link = { title: "Shop", url: "/shop", priority: 0, childItems: [] };
      setWhiteLabeling({ logoUrl: "store.svg", mainMenuLinks: [link], footerLinks: [link] });

      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([
        "brand.logoUrl",
        "brand.secondaryLogoUrl",
        "menus.header",
        "menus.footer",
      ]);
    });

    it.each([
      ["a store's", { logoUrl: "store.svg" }],
      [
        "an organization's",
        { logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true },
      ],
    ])(
      "names the logo for dark backgrounds for %s light logo, as the header and the footer then never show the theme's",
      (_, settings) => {
        useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
        setWhiteLabeling(settings);
        const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

        expect(darkLogoUrl.value).not.toBe("acme-white.svg");
        expect(themeFieldsSetByWhiteLabeling.value).toEqual(["brand.logoUrl", "brand.secondaryLogoUrl"]);
      },
    );

    it("does not name the logo for dark backgrounds for white-labeling's logo for dark backgrounds alone, which never shows", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
      setWhiteLabeling({ secondaryLogoUrl: "store-white.svg" });
      const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

      expect(darkLogoUrl.value).toBe("acme-white.svg");
      expect(themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });

    it("does not name the logo for dark backgrounds without a white-labeling logo", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
      setWhiteLabeling({ favicons: [{ rel: "icon", href: "store.ico" }] });
      const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

      expect(darkLogoUrl.value).toBe("acme-white.svg");
      expect(themeFieldsSetByWhiteLabeling.value).toEqual(["brand.faviconUrl"]);
    });

    it("does not name a menu white-labeling leaves empty", () => {
      setWhiteLabeling({ mainMenuLinks: [], footerLinks: [] });

      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });
  });
});
