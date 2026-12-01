import { createGlobalState, useEventBus } from "@vueuse/core";
import { computed, shallowRef } from "vue";
import { getGetWhiteLabelingSettings } from "@/core/api/graphql/whiteLabeling/queries";
import { WHITE_LABELING_FETCHED_SETTINGS_EVENT } from "@/core/constants/modules-events";
import { useThemeSnapshot } from "@/core/theme-snapshot/useThemeSnapshot";
import { Logger, convertToExtendedMenuLink } from "@/core/utilities";
import { isDarkColor } from "@/core/utilities/color";
import { useDarkMode } from "./useDarkMode";
import { useThemeContext } from "./useThemeContext";
import type { WhiteLabelingSettingsType } from "@/core/api/graphql/types";

const whiteLabelingSettings = shallowRef<WhiteLabelingSettingsType>();
const { modulesSettings, themeContext } = useThemeContext();
const { theme } = useThemeSnapshot();

const MODULE_KEYS = {
  ID: "VirtoCommerce.WhiteLabeling",
  ENABLE_STATE: "WhiteLabeling.WhiteLabelingEnabled",
};

const moduleSettings = computed(() => modulesSettings.value?.find((module) => module.moduleId === MODULE_KEYS.ID));
const moduleEnabled = computed(
  () => moduleSettings.value?.settings?.find((item) => item.name === MODULE_KEYS.ENABLE_STATE)?.value,
);

const { emit } = useEventBus(WHITE_LABELING_FETCHED_SETTINGS_EVENT);

function setWhiteLabelingSettings(payload?: WhiteLabelingSettingsType) {
  if (moduleEnabled.value) {
    whiteLabelingSettings.value = payload;
    emit(whiteLabelingSettings.value);
  }
}

function pickBrandField(
  whiteLabelingValue: string | null | undefined,
  themeValue: string | undefined,
  fallback: string | undefined,
): string | undefined {
  if (whiteLabelingValue) {
    return whiteLabelingValue;
  }

  if (themeValue) {
    return themeValue;
  }

  return whiteLabelingValue ?? fallback;
}

/** Follows the light logo's source, so a light logo never pairs with the dark logo of another source. */
function pickDarkLogo(): string | undefined {
  const settings = whiteLabelingSettings.value;

  if (settings?.logoUrl) {
    // The secondary logo merged with an organization's logo may be the store's: nothing tells whose it is.
    return settings.isOrganizationLogoUploaded ? undefined : settings.secondaryLogoUrl || undefined;
  }

  if (theme.value?.brand.logoUrl) {
    return theme.value.brand.secondaryLogoUrl || undefined;
  }

  return themeContext.value?.settings?.logo_inverted_image;
}

function _useWhiteLabeling() {
  const { isDark } = useDarkMode();

  async function fetchWhiteLabelingSettings(): Promise<void> {
    if (!moduleEnabled.value) {
      return;
    }

    try {
      const settingsData = await getGetWhiteLabelingSettings();
      setWhiteLabelingSettings(settingsData);
    } catch (e) {
      Logger.error(`${_useWhiteLabeling.name}.${fetchWhiteLabelingSettings.name}`, e);
      throw e;
    }
  }

  const logoUrl = computed(() =>
    pickBrandField(
      whiteLabelingSettings.value?.logoUrl,
      theme.value?.brand.logoUrl,
      themeContext.value?.settings?.logo_image,
    ),
  );
  const darkLogoUrl = computed(pickDarkLogo);
  const secondaryLogoUrl = computed(
    () => whiteLabelingSettings.value?.secondaryLogoUrl ?? themeContext.value?.settings?.logo_inverted_image,
  );

  const invertedLogoUrl = computed(() => darkLogoUrl.value ?? secondaryLogoUrl.value ?? logoUrl.value);

  // In light mode the footer takes the palette's footer colour, which `_colors.scss` falls back to secondary-900 for.
  const isLightFooterDark = computed(() => {
    const preset = themeContext.value?.preset;

    return !!isDarkColor(preset?.color_footer_top_bg ?? preset?.color_secondary_900);
  });

  return {
    logoUrl,
    secondaryLogoUrl,
    darkLogoUrl,
    /**
     * The one logo for the current colour mode, for the header, which takes the page's colour: the light logo, or in
     * dark mode an inverted one — the dark logo of the light logo's source, else white-labeling's secondary logo,
     * else the store's inverted logo.
     */
    themeLogoUrl: computed(() => (isDark.value ? invertedLogoUrl.value : logoUrl.value)),
    /**
     * The footer's logo: in dark mode the header's; on a footer a palette makes dark in light mode, the dark logo of
     * the light logo's source, else the light logo itself, so an organization's or a theme's logo is never swapped
     * for the store's.
     */
    footerLogoUrl: computed(() => {
      if (isDark.value) {
        return invertedLogoUrl.value;
      }

      return isLightFooterDark.value ? darkLogoUrl.value || logoUrl.value : logoUrl.value;
    }),
    footerLinks: computed(() =>
      whiteLabelingSettings.value?.footerLinks?.map((item) => convertToExtendedMenuLink(item)),
    ),
    mainMenuLinks: computed(() =>
      whiteLabelingSettings.value?.mainMenuLinks?.map((item) => convertToExtendedMenuLink(item)),
    ),
    favIcons: computed(() => {
      const favicons = whiteLabelingSettings.value?.favicons;
      const themeFavicon = theme.value?.brand.faviconUrl;

      return !favicons?.length && themeFavicon ? [{ rel: "icon", href: themeFavicon }] : favicons;
    }),
    themePresetName: computed(() => whiteLabelingSettings.value?.themePresetName),
    fetchWhiteLabelingSettings,
    setWhiteLabelingSettings,
    whiteLabelingLogoUrl: computed(() => whiteLabelingSettings.value?.logoUrl),
    isOrganizationLogoUploaded: computed(() => whiteLabelingSettings.value?.isOrganizationLogoUploaded),
    themeFieldsSetByWhiteLabeling: computed(() => {
      const settings = whiteLabelingSettings.value;
      const fields: [string, unknown][] = [
        ["brand.logoUrl", settings?.logoUrl],
        // The dark logo follows the light logo's source, so white-labeling's light logo is what overrides this field.
        ["brand.secondaryLogoUrl", settings?.logoUrl],
        ["brand.faviconUrl", settings?.favicons?.length],
        ["palette", settings?.themePresetName],
        // The main menu replaces only the header's category menu; the icons menu stays the theme's.
        ["menus.header", settings?.mainMenuLinks?.length],
        ["menus.footer", settings?.footerLinks?.length],
      ];
      return fields.filter(([, value]) => !!value).map(([field]) => field);
    }),
  };
}

export const useWhiteLabeling = createGlobalState(_useWhiteLabeling);
