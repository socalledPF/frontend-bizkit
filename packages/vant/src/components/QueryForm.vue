<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'vant'
import { queryFormEmits, queryFormProps, useHotshoe, useQueryLayout } from '@hotshoe/vue'
import FormItems from './FormItems.vue'

const props = defineProps(queryFormProps)
const emit = defineEmits(queryFormEmits)
const { t } = useHotshoe()
const root = ref<HTMLElement>()
// Fields stack in one column, but collapsing follows the same responsive rules as on PC.
const { visible, collapsible, expanded, hiddenCount, toggle } = useQueryLayout(
  root,
  () => props.form.fields,
  {
    columns: () => props.columns,
    collapsedRows: () => props.collapsedRows
  }
)

function search() {
  emit('search', props.form.getPayload({ omitEmpty: true }))
}

function reset() {
  props.form.reset()
  emit('reset', props.form.getPayload({ omitEmpty: true }))
}
</script>

<template>
  <div ref="root" class="hs-query-form">
    <form @submit.prevent="search">
      <FormItems
        :form="props.form"
        :fields="visible"
        :label-width="props.labelWidth"
        :field-props="{ clearable: true }"
      >
        <template v-for="(_, name) in $slots" #[name]="scope">
          <slot :name="name" v-bind="scope ?? {}" />
        </template>
      </FormItems>
      <div class="hs-mobile-actions">
        <!-- A phone shows one field at a time, so the toggle says how many more there are. -->
        <button
          v-if="collapsible"
          type="button"
          class="hs-query-toggle"
          :aria-expanded="expanded"
          @click="toggle"
        >
          {{ expanded ? t('common.collapse') : t('query.more') }}
          <span v-if="hiddenCount" class="hs-query-toggle__count">{{ hiddenCount }}</span>
          <svg class="hs-query-toggle__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <Button size="small" native-type="button" @click="reset">{{ t('common.reset') }}</Button>
        <Button
          type="primary"
          size="small"
          native-type="submit"
          :loading="props.loading"
          :loading-text="t('common.search')"
        >
          {{ t('common.search') }}
        </Button>
      </div>
    </form>
  </div>
</template>
