<script setup lang="ts">
import { proFormProps } from '@hotshoe/vue'
import FormItems from './FormItems.vue'

// Mobile forms are single-column; `columns` and field spans do not apply.
const props = defineProps(proFormProps)
</script>

<template>
  <form class="hs-pro-form" @submit.prevent>
    <FormItems
      :form="props.form"
      :fields="props.form.fields"
      :readonly="props.readonly"
      :label-width="props.labelWidth"
      :label-align="props.labelPosition"
    >
      <template v-for="(_, name) in $slots" #[name]="scope">
        <slot :name="name" v-bind="scope ?? {}" />
      </template>
    </FormItems>
    <slot name="actions" />
  </form>
</template>
