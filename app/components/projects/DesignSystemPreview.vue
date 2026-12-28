<template>
  <div
    class="design-system-preview relative size-full overflow-hidden text-(--text-primary)"
    aria-hidden="true"
  >
    <div
      class="specimen-guides absolute top-[25%] bottom-[26%] left-[8.5%] w-[46%]"
    />
    <span
      class="specimen-lettering absolute top-[26%] left-[8%] font-display font-semibold"
      >Aa</span
    >
    <div class="absolute top-[23%] right-[9%] h-[53%] w-[31%]">
      <span
        class="specimen-blue absolute top-[8%] left-0 block h-[66%] w-[72%]"
      />
      <span
        class="absolute right-0 bottom-0 block h-[53%] w-[51%] rounded-br-[28%] bg-(--color-mint-300)"
      />
      <span
        class="absolute top-0 right-0 block aspect-square w-[29%] rounded-full bg-(--color-amber-200)"
      />
    </div>
    <span
      class="specimen-name absolute bottom-[10.5%] left-[9%] font-mono text-(--text-secondary)"
      >AYINGOTT</span
    >
  </div>
</template>

<style scoped>
.design-system-preview {
  --specimen-blue: var(--color-sky-400);
  --specimen-guide: color-mix(in srgb, var(--text-primary) 13%, transparent);
  container-type: inline-size;
}
:global(.dark .design-system-preview) {
  --specimen-blue: var(--color-sky-300);
}
.specimen-guides {
  border-block: 1px solid var(--specimen-guide);
}
.specimen-guides::before {
  position: absolute;
  inset: -8% auto -8% 2%;
  border-left: 1px solid var(--specimen-guide);
  content: "";
}
.specimen-lettering {
  font-size: 36cqw;
  line-height: 0.85;
  letter-spacing: -0.075em;
}
.specimen-blue {
  background: var(--specimen-blue);
}
.specimen-name {
  font-size: 3.35cqw;
  line-height: 1;
  letter-spacing: 0.14em;
}
</style>
