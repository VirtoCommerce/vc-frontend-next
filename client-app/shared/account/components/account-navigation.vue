<template>
  <div class="account-navigation">
    <VcWidget v-for="section in sections" :key="section.id" :title="section.title" size="sm">
      <template #default-container>
        <div class="account-navigation__container">
          <ExtensionPoint
            v-for="link in section.children"
            :key="link.id"
            :item="link"
            category="accountMenu"
            :name="link.id"
          >
            <LinkDefault :item="link" />
          </ExtensionPoint>
        </div>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { useAccountMenuSections } from "@/shared/account/composables/useAccountMenuSections";
import LinkDefault from "./account-navigation-link-components/link-default.vue";

const { sections } = useAccountMenuSections();
</script>

<style lang="scss">
.account-navigation {
  // A nav hover is a neutral tint, so the secondary fill is left to say "you are here" and
  // nothing else. Dark brightens instead: see dark/shared/account/account-navigation.
  --vc-menu-item-hover-bg-color: theme("colors.neutral.100");

  // The catalog's facet card: a 16 corner, and rows that spend the last 10 of its 20 inset themselves,
  // so the current item's plate reaches within 10 of the card's edge while its label still sits on the
  // heading's vertical.
  --vc-widget-radius: 1rem;
  --vc-widget-shadow: var(--plate-shadow, theme("boxShadow.md"));
  --vc-menu-item-padding-x: 0.625rem;

  @apply space-y-5;

  &__container {
    @apply p-2.5;
  }
}
</style>
