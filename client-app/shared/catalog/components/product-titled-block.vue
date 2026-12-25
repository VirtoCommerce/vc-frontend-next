<template>
  <div class="product-titled-block">
    <div class="product-titled-block__header">
      <VcShape :icon="icon" class="product-titled-block__shape" />

      <h2 class="product-titled-block__title">{{ title }}</h2>

      <slot name="after" />
    </div>

    <slot />
  </div>
</template>

<script setup lang="ts">
interface IProps {
  icon: string;
  title: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.product-titled-block {
  @apply space-y-4;

  &__header {
    // 10 to the disc, the gap a marked widget head already keeps.
    @apply flex items-center gap-2.5;
  }

  &__shape {
    --vc-shape-bg-color: theme("colors.secondary.400");
  }

  &__title {
    // The same head a marked widget draws, because the two render the SAME section: `description`
    // picks this block when the body collapses and a VcWidget when it does not. So: the display
    // face at its own tracking and the widget title's weight. The caps came off with every other section head (Ilya, 24.09.2026).
    @apply grow break-words font-heading text-base text-neutral-950;

    font-weight: 600;
    letter-spacing: -0.02em;
  }
}
</style>
