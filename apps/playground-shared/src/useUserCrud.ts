import { ref } from 'vue'
import type { Recordable } from '@hotshoe/shared'
import { useHotshoe, useForm } from '@hotshoe/vue'
import { mockApi } from './mock'
import { userSchema, type User } from './schema'

/**
 * Everything the user pages do besides rendering: query and editor forms, create/edit/save
 * and confirmed deletes. The PC table page and the mobile list page share it unchanged.
 */
export function useUserCrud(reload: () => unknown) {
  const { feedback } = useHotshoe()
  const query = useForm({ schema: userSchema, view: 'query' })
  const editor = useForm({ schema: userSchema })
  const editing = ref(false)
  const editingId = ref<number>()

  function create() {
    editingId.value = undefined
    editor.reset({})
    editing.value = true
  }

  function edit(row: User) {
    editingId.value = row.id
    editor.reset(row)
    editing.value = true
  }

  async function save(payload: Recordable) {
    await mockApi.save(payload)
  }

  function saved() {
    feedback.message({ type: 'success', content: editingId.value ? '修改成功' : '新增成功' })
    void reload()
  }

  async function remove(rows: User[]) {
    const confirmed = await feedback.confirm({
      content:
        rows.length === 1
          ? `确定删除用户「${rows[0].name}」吗？`
          : `确定删除选中的 ${rows.length} 个用户吗？`
    })
    if (!confirmed) return false
    await mockApi.remove(rows.map((row) => row.id))
    feedback.message({ type: 'success', content: '删除成功' })
    void reload()
    return true
  }

  return { query, editor, editing, editingId, create, edit, save, saved, remove }
}
