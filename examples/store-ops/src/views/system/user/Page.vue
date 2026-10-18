<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { ElMessage, ElMessageBox, ElSwitch } from 'element-plus'
import { BizButton, BizCrudPage, BizPermission, type CrudPermissions } from '@bizkit/vue'
import { kit, request } from '@/bizkit'
import { userApi } from './api'
import { userSchema, type User } from './schema'

const permissions: CrudPermissions = {
  create: 'system:user:add',
  update: 'system:user:edit',
  remove: 'system:user:remove',
  export: 'system:user:export',
  import: 'system:user:import'
}

const page = useTemplateRef<{ reload: () => Promise<void> }>('page')

// RuoYi's list toggles an account in place, after confirming.
async function toggleStatus(row: User, enabled: boolean) {
  const action = enabled ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(`确认要${action}“${row.userName}”用户吗？`, '系统提示', {
      type: 'warning'
    })
    await request.put('/system/user/changeStatus', {
      userId: row.userId,
      status: enabled ? '0' : '1'
    })
    ElMessage.success(`${action}成功`)
  } catch {
    // Cancelled, or reported by the request layer.
  }
  await page.value?.reload()
}

async function resetPassword(row: User) {
  try {
    const { value } = await ElMessageBox.prompt(`请输入“${row.userName}”的新密码`, '重置密码', {
      inputType: 'password',
      inputPattern: /^[^<>"'|\\]{5,20}$/,
      inputErrorMessage: '用户密码长度必须介于 5 和 20 之间，且不能包含非法字符'
    })
    await request.put('/system/user/resetPwd', { userId: row.userId, password: value })
    ElMessage.success(`修改成功，新密码是：${value}`)
  } catch {
    // Cancelled, or reported by the request layer.
  }
}
</script>

<template>
  <BizCrudPage
    ref="page"
    :schema="userSchema"
    :api="userApi"
    entity="用户"
    row-key="userId"
    title-prop="userName"
    :permissions="permissions"
    :actions-width="230"
    :import-options="{ accept: '.csv', title: '导入用户', maxSize: 2 }"
  >
    <template #cell-status="{ row }">
      <ElSwitch
        :model-value="row.status === '0'"
        :disabled="row.admin || !kit.can('system:user:edit')"
        :aria-label="`${row.userName} 账号启用`"
        @change="toggleStatus(row as User, Boolean($event))"
      />
    </template>
    <template #actions="{ row }">
      <BizPermission permission="system:user:resetPwd">
        <BizButton
          v-if="!row.admin"
          variant="text"
          type="primary"
          size="small"
          @click="resetPassword(row as User)"
        >
          重置密码
        </BizButton>
      </BizPermission>
    </template>
  </BizCrudPage>
</template>
