<template>
  <nav
    ref="megaMenuElement"
    class="mega-menu"
    :class="{ 'mega-menu--stuck': stuck }"
    :aria-label="$t('shared.layout.header.mega_menu.aria_labels.main_navigation')"
  >
    <VcPopover
      arrow-enabled
      shadow
      placement="bottom-start"
      bg-color="--header-bottom-bg-color"
      class="mega-menu__popover"
      :aria-label="$t('common.buttons.all_products')"
      role="menu"
      :disabled="isClosingOnPin"
      @toggle="onToggle"
    >
      <template #default="{ triggerProps }">
        <button
          ref="triggerElement"
          type="button"
          class="mega-menu__button"
          :disabled="loading"
          tabindex="0"
          v-bind="triggerProps"
          @keydown.arrow-down="onTriggerArrowDown"
        >
          <VcLoader v-if="loading" class="mega-menu__loader" />

          <VcIcon v-else class="mega-menu__icon" name="drag-dots" />

          <span> {{ $t("common.buttons.all_products") }} </span>
        </button>
      </template>

      <template v-if="category" #content="{ close }">
        <div ref="panelElement" class="mega-menu__content">
          <Subcategories
            :item="category"
            :aria-label="$t('shared.layout.header.mega_menu.aria_labels.categories')"
            @close="close"
          />
        </div>
      </template>
    </VcPopover>

    <template v-if="visibleItems.length">
      <div class="mega-menu__divider"></div>

      <ul
        ref="navElement"
        class="mega-menu__nav"
        role="menubar"
        :aria-label="$t('shared.layout.header.mega_menu.aria_labels.navigation')"
      >
        <li v-for="(item, index) in visibleItems" :key="index" class="mega-menu__item" menu-item role="none">
          <VcLink :to="item.route ?? '#'" class="mega-menu__link" role="menuitem">
            {{ item.title }}
          </VcLink>
        </li>
      </ul>
    </template>
  </nav>
</template>

<script setup lang="ts">
import { useElementBounding, watchDebounced } from "@vueuse/core";
import { ref, computed, onMounted, useTemplateRef, nextTick, watch } from "vue";
import { useRoute } from "vue-router";
import { useNavigations } from "@/core/composables";
import { categoryToExtendedMenuLink } from "@/core/utilities";
import { useCategory } from "@/shared/catalog";
import Subcategories from "./subcategories.vue";

interface IProps {
  /** The header is pinned to the window's top edge; a design may fold the row away then. */
  stuck?: boolean;
}

const props = defineProps<IProps>();

const MENU_PADDING_RIGHT = 20;

const calculating = ref(false);
const navRef = useTemplateRef<HTMLElement>("navElement");
const menuRef = useTemplateRef<HTMLElement>("megaMenuElement");
const triggerRef = useTemplateRef<HTMLElement>("triggerElement");
const panelRef = useTemplateRef<HTMLElement>("panelElement");
const visibleItemsCount = ref(1);

const { width: menuRight } = useElementBounding(menuRef);
const { catalogMenuItems, fetchPinnedLinks, pinnedLinks: _pinnedLinks, markLinkTree } = useNavigations();
const { category: _category, fetchCategory, loading } = useCategory();
const currentRoute = useRoute();

const _categoryLinks = computed(() => (_category.value ? categoryToExtendedMenuLink(_category.value) : undefined));
const pinnedLinks = computed(() => markLinkTree({ children: _pinnedLinks.value }, currentRoute, "pinned"));
const categoryLinks = computed(() => markLinkTree(_categoryLinks.value, currentRoute, "category"));

const category = computed(() => ({
  children: pinnedLinks.value?.children?.concat(categoryLinks.value?.children ?? []),
}));

const visibleItems = computed(() => catalogMenuItems.value.slice(0, visibleItemsCount.value));

async function calculateVisibleItems() {
  calculating.value = true;

  const menuItems = (navRef?.value?.querySelectorAll("[menu-item]") as NodeListOf<HTMLElement>) || [];
  let itemsCount = 1;

  for (let i = 0; i < catalogMenuItems.value.length; i++) {
    const item = menuItems[i];

    if (!item) {
      itemsCount++;
      await nextTick();
      await calculateVisibleItems();
      return;
    }

    if (useElementBounding(item).right.value > menuRight.value - MENU_PADDING_RIGHT) {
      itemsCount--;
      break;
    }

    itemsCount++;
  }

  visibleItemsCount.value = itemsCount;
  calculating.value = false;
}

function focusMenuItem() {
  if (!category.value || !category.value.children?.length) {
    return;
  }

  const item = document.querySelector(".subcategories .vc-menu-item > [role='menuitem']") as HTMLElement;

  if (item) {
    item.focus();
  }
}

const isOpen = ref(false);
// VcPopover closes an open panel while it is disabled. Pinning closes it whatever a design does to the pinned row.
const isClosingOnPin = ref(false);
let hadFocusInPanel = false;

watch(
  () => props.stuck,
  (stuck) => {
    if (!stuck || !isOpen.value) {
      return;
    }

    hadFocusInPanel = panelRef.value?.contains(document.activeElement) ?? false;
    isClosingOnPin.value = true;
  },
);

function onToggle(opened: boolean) {
  isOpen.value = opened;

  if (opened || !isClosingOnPin.value) {
    return;
  }

  isClosingOnPin.value = false;

  if (hadFocusInPanel) {
    void returnFocusAfterPin();
  }
}

// Read once the row has settled: a folding design hides the trigger only at the end of its fold.
async function returnFocusAfterPin() {
  await nextTick();
  await Promise.allSettled(menuRef.value?.getAnimations().map((animation) => animation.finished) ?? []);

  const trigger = triggerRef.value;

  if (trigger && document.activeElement === document.body && getComputedStyle(trigger).visibility === "visible") {
    // preventScroll: a plain focus() scrolls the pinned header's trigger back to its place in the page.
    trigger.focus({ preventScroll: true });
  }
}

function onTriggerArrowDown(event: KeyboardEvent) {
  // With the panel open, the key's own page scroll would pin the header, which closes the panel.
  if (isOpen.value) {
    event.preventDefault();
  }

  focusMenuItem();
}

watchDebounced(
  [menuRight, () => catalogMenuItems.value],
  async () => {
    if (!menuRef.value || calculating.value) {
      return;
    }

    visibleItemsCount.value = catalogMenuItems.value.length;

    await nextTick();
    await calculateVisibleItems();
  },
  { debounce: 100, maxWait: 1000, immediate: true },
);

onMounted(() => {
  void fetchCategory({
    maxLevel: 4,
    onlyActive: true,
  });
  void fetchPinnedLinks();
});
</script>

<style lang="scss">
.mega-menu {
  // A row of the header plate, not a band of its own: the plate supplies the surface,
  // the horizontal padding and the hairline that separates the two rows.
  @apply flex items-center border-t;

  padding-inline: var(--header-row-pad-x, theme("padding.5"));

  // Height and hairline are variables, not fixed utilities: the sticky header collapses this
  // row from the outside, and a rule in the parent component cannot win here on specificity
  // alone. The hairline has to go with the height — a border does not collapse with its box,
  // and would stay as a straight line across the plate's rounded bottom corners.
  height: var(--mega-menu-height, 2.5rem);
  // An opaque palette step, not a tint of the band ink: the row sits on translucent glass, and
  // a tinted line let the page scrolling underneath modulate it — the hairline visibly breathed
  // as content passed behind the plate. neutral-200 is the step the design names, and it flips
  // with the theme, so dark gets its own dark line rather than this one washed out.
  border-color: var(--mega-menu-border-color, theme("colors.neutral.200"));
  transition: border-color var(--transition-duration, 0.2s) ease;

  &__popover {
    @apply flex items-stretch;
  }

  &__button {
    @apply flex items-center me-2.5 p-1.5 gap-2 text-sm text-[--header-bottom-link-color] font-bold whitespace-nowrap border-none rounded-[--vc-radius];

    &:hover {
      @apply text-[--header-bottom-link-hover-color];
    }

    &:disabled {
      @apply cursor-not-allowed text-neutral-400;
    }
  }

  &__icon {
    @apply text-primary size-4;
  }

  &__divider {
    @apply self-center me-4 h-5 w-px bg-secondary-200;
  }

  &__nav {
    // 16. At 24 the row ran out of width and started dropping categories on a 1512 screen,
    // which is the one width this header is drawn for.
    @apply grow flex items-center gap-4;
  }

  &__link {
    @apply text-sm font-normal text-[--header-bottom-link-color] whitespace-nowrap;

    // The design's body ratio rather than the kit's `sm` step: 14/18 sets the links a hair
    // higher than the "All products" button beside them, and the row reads misaligned.
    line-height: 1.55;

    &:hover {
      @apply text-[--header-bottom-link-hover-color];
    }
  }

  &__content {
    @apply flex min-w-0 max-h-[calc(100vh-11.5rem)] ps-2.5 py-5;
  }
}
</style>
