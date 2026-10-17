<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'vant'
import { queryFormEmits, queryFormProps, useBizKit, useQueryLayout } from '@bizkit/vue'
import FormItems from './FormItems.vue'

const props = defineProps(queryFormProps)
const emit = defineEmits(queryFormEmits)
const { t } = useBizKit()
const root = ref<HTMLElement>()
// Fields stack in one column, but collapsing follows the same responsive rules as on PC.
const { visible, collapsible, expanded, toggle } = useQueryLayout(root, () => props.form.fields, {
  columns: () => props.columns,
  collapsedRows: () => props.collapsedRows
})

function search() {
  emit('search', props.form.getPayload({ omitEmpty: true }))
}

function reset() {
  props.form.reset()
  emit('reset', props.form.getPayload({ omitEmpty: true }))
}
</script>

<template>
  <div ref="root" class="bk-query-form">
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
      <div class="bk-mobile-actions">
        <Button v-if="collapsible" size="small" native-type="button" @click="toggle">
          {{ t(expanded ? 'common.collapse' : 'common.expand') }}
        </Button>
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
